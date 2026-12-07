package org.kyungmin.goodsboys.content.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.kyungmin.goodsboys.common.file.DesignImageStorageService;
import org.kyungmin.goodsboys.content.dto.AiImageGenerationDto.GenerateImageRequest;
import org.springframework.test.util.ReflectionTestUtils;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AiImageGenerationServiceTest {
    private final DesignImageStorageService storage = mock(DesignImageStorageService.class);
    private final HttpClient client = mock(HttpClient.class);
    private final AiImageGenerationQuota quota = new AiImageGenerationQuota(1, 1, 1, Clock.systemUTC());
    private final AiImageGenerationService service = new AiImageGenerationService(storage, quota);
    private final GenerateImageRequest request = new GenerateImageRequest("cat", 1024, 1024, null, null);

    @BeforeEach void setup() {
        ReflectionTestUtils.setField(service, "httpClient", client);
        ReflectionTestUtils.setField(service, "baseUrl", "https://provider.example");
        ReflectionTestUtils.setField(service, "apiKey", "test-key");
        ReflectionTestUtils.setField(service, "imageModel", "gemini-3.1-flash-image");
        ReflectionTestUtils.setField(service, "timeoutSeconds", 30);
    }

    @ParameterizedTest
    @ValueSource(strings = {"provider", "timeout", "io", "interrupt", "malformed", "storage", "unchecked", "success"})
    void releasesSlotsOnEveryExitButRetainsAttempt(String outcome) throws Exception {
        switch (outcome) {
            case "timeout" -> when(send()).thenThrow(new HttpTimeoutException("timeout"));
            case "io" -> when(send()).thenThrow(new IOException("connection failed"));
            case "interrupt" -> when(send()).thenThrow(new InterruptedException());
            case "unchecked" -> when(send()).thenThrow(new IllegalStateException("unexpected"));
            default -> {
                @SuppressWarnings("unchecked")
                HttpResponse<byte[]> response = mock(HttpResponse.class);
                when(send()).thenReturn(response);
                when(response.statusCode()).thenReturn(outcome.equals("provider") ? 503 : 200);
                when(response.body()).thenReturn(outcome.equals("malformed") ? "{}".getBytes(StandardCharsets.UTF_8) : imageResponse());
                when(storage.storeGeneratedImage(any(), eq("image/png"))).thenAnswer(invocation -> {
                    assertEquals(ErrorCode.AI_RATE_LIMITED,
                            assertThrows(CustomException.class, () -> quota.acquire(2L)).getErrorCode());
                    if (outcome.equals("storage")) throw new IllegalStateException("disk full");
                    return "/uploads/test.png";
                });
            }
        }
        try {
            if (outcome.equals("success")) {
                assertEquals("/uploads/test.png", service.generateImage(request, 1L).imageUrl());
            } else if (outcome.equals("unchecked") || outcome.equals("storage")) {
                assertThrows(IllegalStateException.class, () -> service.generateImage(request, 1L));
            } else {
                var failure = assertThrows(CustomException.class, () -> service.generateImage(request, 1L));
                assertEquals(outcome.equals("timeout") ? ErrorCode.AI_GENERATION_TIMEOUT : ErrorCode.AI_GENERATION_FAILED,
                        failure.getErrorCode());
            }
            assertEquals(outcome.equals("interrupt"), Thread.currentThread().isInterrupted());
        } finally {
            Thread.interrupted();
        }
        assertEquals(ErrorCode.AI_RATE_LIMITED,
                assertThrows(CustomException.class, () -> service.generateImage(request, 1L)).getErrorCode());
        quota.acquire(2L).close();
        verify(client, times(1)).send(any(HttpRequest.class), org.mockito.ArgumentMatchers.<HttpResponse.BodyHandler<byte[]>>any());
    }

    @Test void missingIdentityOrProviderConfigurationDoesNotReserveQuota() {
        assertEquals(ErrorCode.UNAUTHENTICATED,
                assertThrows(CustomException.class, () -> service.generateImage(request, null)).getErrorCode());
        ReflectionTestUtils.setField(service, "apiKey", "");
        assertEquals(ErrorCode.AI_NOT_CONFIGURED,
                assertThrows(CustomException.class, () -> service.generateImage(request, 1L)).getErrorCode());
        quota.acquire(1L).close();
        verifyNoInteractions(client, storage);
    }

    @Test void concurrencyRejectionNeverCallsProvider() {
        try (var permit = quota.acquire(2L)) {
            assertEquals(ErrorCode.AI_RATE_LIMITED,
                    assertThrows(CustomException.class, () -> service.generateImage(request, 1L)).getErrorCode());
        }
        quota.acquire(1L).close();
        verifyNoInteractions(client, storage);
    }

    private HttpResponse<byte[]> send() throws IOException, InterruptedException {
        return client.send(any(HttpRequest.class), org.mockito.ArgumentMatchers.<HttpResponse.BodyHandler<byte[]>>any());
    }

    private byte[] imageResponse() throws IOException {
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB), "png", bytes);
        return ("{\"images\":[{\"mime_type\":\"image/png\",\"data\":\""
                + Base64.getEncoder().encodeToString(bytes.toByteArray()) + "\"}]}").getBytes(StandardCharsets.UTF_8);
    }
}
