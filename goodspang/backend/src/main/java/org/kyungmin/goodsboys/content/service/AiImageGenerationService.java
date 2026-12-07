package org.kyungmin.goodsboys.content.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.kyungmin.goodsboys.common.file.DesignImageStorageService;
import org.kyungmin.goodsboys.content.dto.AiImageGenerationDto;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiImageGenerationService {

    private static final String IMAGE_PATH = "/ai/google/images/generate";
    private static final int MAX_IMAGE_BYTES = 5 * 1024 * 1024;
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Set<String> MODELS = Set.of(
            "gemini-3.1-flash-image", "gemini-3.1-flash-lite-image", "gemini-3-pro-image");
    private static final List<String> ASPECT_RATIOS = List.of(
            "1:1", "3:2", "2:3", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9");
    private static final String GOODS_PROMPT_RULES = "single centered subject, one character only, isolated sticker design, clean bold outline, white background, no collage, no extra objects, no text, no letters, no watermark, high quality merchandise design";

    private final DesignImageStorageService designImageStorageService;
    private final AiImageGenerationQuota quota;

    @Value("${aiplus.base-url}")
    private String baseUrl;
    @Value("${aiplus.api-key}")
    private String apiKey;
    @Value("${aiplus.image-model}")
    private String imageModel;
    @Value("${aiplus.timeout-seconds}")
    private int timeoutSeconds;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(15))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();

    public AiImageGenerationDto.GenerateImageResponse generateImage(
            AiImageGenerationDto.GenerateImageRequest request, Long memberId
    ) {
        if (memberId == null || memberId <= 0) {
            throw new CustomException(ErrorCode.UNAUTHENTICATED);
        }
        URI providerUri = providerUri();
        String finalPrompt = request.prompt().trim()
                + (StringUtils.hasText(request.style()) && !"none".equalsIgnoreCase(request.style().trim())
                ? ", " + request.style().trim() : "")
                + ", " + GOODS_PROMPT_RULES;
        String requestId = UUID.randomUUID().toString();
        try (var permit = quota.acquire(memberId)) {
            String payload = JSON.writeValueAsString(Map.of(
                    "model", imageModel,
                    "prompt", finalPrompt,
                    "aspect_ratio", aspectRatio(request.width(), request.height()),
                    "image_size", "1K"));
            HttpRequest httpRequest = HttpRequest.newBuilder(providerUri)
                    .timeout(Duration.ofSeconds(timeoutSeconds))
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .header("x-api-key", apiKey.trim())
                    .header("x-request-id", requestId)
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();
            // Generation is billed; retries must be an explicit user action.
            HttpResponse<byte[]> response = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofByteArray());
            int status = response.statusCode();
            if (status < 200 || status >= 300) {
                log.warn("AI+ image generation failed. status={}, requestId={}", status, requestId);
                throw new CustomException(switch (status) {
                    case 401, 402, 403 -> ErrorCode.AI_PROVIDER_UNAVAILABLE;
                    case 422 -> ErrorCode.AI_IMAGE_REJECTED;
                    case 429 -> ErrorCode.AI_RATE_LIMITED;
                    default -> ErrorCode.AI_GENERATION_FAILED;
                });
            }
            if (response.body().length > 8 * 1024 * 1024) {
                throw new CustomException(ErrorCode.AI_GENERATION_FAILED);
            }
            JsonNode data = JSON.readTree(response.body());
            if (data == null || data.hasNonNull("error")) {
                throw new CustomException(ErrorCode.AI_GENERATION_FAILED);
            }
            JsonNode image = data.path("images").path(0);
            String mimeType = image.path("mime_type").asText("").toLowerCase(Locale.ROOT);
            String encodedImage = image.path("data").asText("");
            if (encodedImage.isBlank() || encodedImage.length() > 4 * ((MAX_IMAGE_BYTES + 2) / 3)) {
                throw new CustomException(ErrorCode.AI_GENERATION_FAILED);
            }
            byte[] imageBytes = Base64.getDecoder().decode(encodedImage);
            if (imageBytes.length == 0 || imageBytes.length > MAX_IMAGE_BYTES) {
                throw new CustomException(ErrorCode.AI_GENERATION_FAILED);
            }
            int[] dimensions = imageDimensions(imageBytes, mimeType);
            String imageUrl = designImageStorageService.storeGeneratedImage(imageBytes, mimeType);
            return AiImageGenerationDto.GenerateImageResponse.builder()
                    .prompt(finalPrompt).imageUrl(imageUrl).mimeType(mimeType)
                    .width(dimensions[0]).height(dimensions[1])
                    .provider("Tigris AI+").providerUrl(providerUri.toString()).build();
        } catch (HttpTimeoutException exception) {
            throw new CustomException(ErrorCode.AI_GENERATION_TIMEOUT);
        } catch (IOException | IllegalArgumentException exception) {
            log.warn("AI+ connection or image response failed. requestId={}", requestId);
            throw new CustomException(ErrorCode.AI_GENERATION_FAILED);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new CustomException(ErrorCode.AI_GENERATION_FAILED);
        }
    }

    private URI providerUri() {
        if (!StringUtils.hasText(apiKey) || !MODELS.contains(imageModel) || timeoutSeconds <= 0) {
            throw new CustomException(ErrorCode.AI_NOT_CONFIGURED);
        }
        try {
            URI base = URI.create(baseUrl.trim());
            if (!"https".equalsIgnoreCase(base.getScheme()) || base.getHost() == null
                    || base.getUserInfo() != null || base.getQuery() != null || base.getFragment() != null) {
                throw new IllegalArgumentException();
            }
            return URI.create(base.toString().replaceAll("/+$", "") + IMAGE_PATH);
        } catch (IllegalArgumentException | NullPointerException exception) {
            throw new CustomException(ErrorCode.AI_NOT_CONFIGURED);
        }
    }

    private String aspectRatio(Integer width, Integer height) {
        double ratio = (width == null ? 1024.0 : width) / (height == null ? 1024.0 : height);
        return ASPECT_RATIOS.stream().min(Comparator.comparingDouble(value -> {
            String[] parts = value.split(":");
            return Math.abs(Double.parseDouble(parts[0]) / Double.parseDouble(parts[1]) - ratio);
        })).orElse("1:1");
    }

    private int[] imageDimensions(byte[] bytes, String mimeType) throws IOException {
        try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new CustomException(ErrorCode.AI_GENERATION_FAILED);
            var reader = readers.next();
            try {
                reader.setInput(input);
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!mimeType.equals("image/" + format)) {
                    throw new CustomException(ErrorCode.AI_GENERATION_FAILED);
                }
                return new int[]{reader.getWidth(0), reader.getHeight(0)};
            } finally {
                reader.dispose();
            }
        }
    }
}
