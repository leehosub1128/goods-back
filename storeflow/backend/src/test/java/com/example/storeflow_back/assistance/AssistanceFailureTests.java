package com.example.storeflow_back.assistance;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static com.example.storeflow_back.assistance.AssistanceModel.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AssistanceFailureTests {
    @Test void classifiesProviderFailuresWithoutExposingBodiesAndCanRecover() throws Exception {
        var status = new AtomicInteger();
        var body = new AtomicReference<>("");
        var calls = new AtomicInteger();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/ai/chatgpt/completions", exchange -> {
            calls.incrementAndGet();
            exchange.getRequestBody().readAllBytes();
            byte[] bytes = body.get().getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(status.get(), bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
        try {
            var model = new AssistanceModel(true, "test-key", "gpt-6-astra", "aiplus",
                    "http://127.0.0.1:" + server.getAddress().getPort());
            record Scenario(int status, String body, Failure failure) {}
            var scenarios = new Scenario[]{
                    new Scenario(401, "secret-provider-error", Failure.AUTHENTICATION),
                    new Scenario(403, "secret-provider-error", Failure.AUTHENTICATION),
                    new Scenario(402, "secret-provider-error", Failure.USAGE_LIMIT),
                    new Scenario(429, "{\"code\":\"CREDIT_2001\",\"message\":\"secret-provider-error\"}", Failure.USAGE_LIMIT),
                    new Scenario(429, "secret-provider-error", Failure.RATE_LIMIT),
                    new Scenario(429, "null", Failure.RATE_LIMIT),
                    new Scenario(408, "secret-provider-error", Failure.TIMEOUT),
                    new Scenario(504, "secret-provider-error", Failure.TIMEOUT),
                    new Scenario(503, "secret-provider-error", Failure.UNAVAILABLE),
                    new Scenario(200, "secret-provider-error", Failure.INVALID_RESPONSE),
                    new Scenario(200, "x".repeat(200_001), Failure.INVALID_RESPONSE)
            };
            for (int i = 0; i < scenarios.length; i++) {
                var scenario = scenarios[i];
                status.set(scenario.status()); body.set(scenario.body());
                var result = model.generate((long) i, "test", Map.of(), Map.of());
                assertThat(result.failure()).as("HTTP %s", scenario.status()).isEqualTo(scenario.failure());
                assertThat(result.content()).isEmpty();
                assertThat(result.fallbackMessage()).contains("수동으로 계속").doesNotContain("secret-provider-error", "test-key");
            }
            status.set(200);
            body.set("{\"model\":\"gpt-6-astra\",\"choices\":[{\"finish_reason\":\"stop\",\"message\":{\"content\":\"{}\"}}]}");
            assertThat(model.generate(99L, "test", Map.of(), Map.of()).content()).isPresent();
            assertThat(calls.get()).as("Failures must not be automatically retried").isEqualTo(scenarios.length + 1);
        } finally { server.stop(0); }
    }

    @Test void distinguishesTimeoutFromNetworkFailureAndReleasesSlots() throws Exception {
        var http = mock(HttpClient.class);
        when(http.send(any(HttpRequest.class), org.mockito.ArgumentMatchers.<HttpResponse.BodyHandler<String>>any()))
                .thenThrow(new HttpTimeoutException("private timeout details"))
                .thenThrow(new IOException("private network details"))
                .thenThrow(new HttpTimeoutException("private timeout details"));
        var model = new AssistanceModel(true, "test-key", "gpt-6-astra", "aiplus", "https://school.example", http);
        assertThat(model.generate(1L, "test", Map.of(), Map.of()).failure()).isEqualTo(Failure.TIMEOUT);
        assertThat(model.generate(1L, "test", Map.of(), Map.of()).failure()).isEqualTo(Failure.UNAVAILABLE);
        assertThat(model.generate(1L, "test", Map.of(), Map.of()).failure()).isEqualTo(Failure.TIMEOUT);
        verify(http, times(3)).send(any(HttpRequest.class), org.mockito.ArgumentMatchers.<HttpResponse.BodyHandler<String>>any());
    }

    @Test void disabledAndLocallyRateLimitedRequestsDoNotReachProvider() throws Exception {
        var http = mock(HttpClient.class);
        var disabled = new AssistanceModel(false, "test-key", "gpt-6-astra", "aiplus", "https://school.example", http);
        assertThat(disabled.generate(1L, "test", Map.of(), Map.of()).failure()).isEqualTo(Failure.NOT_CONFIGURED);
        verifyNoInteractions(http);
        when(http.send(any(HttpRequest.class), org.mockito.ArgumentMatchers.<HttpResponse.BodyHandler<String>>any()))
                .thenThrow(new IOException("unreachable"));
        var enabled = new AssistanceModel(true, "test-key", "gpt-6-astra", "aiplus", "https://school.example", http);
        for (int i = 0; i < 10; i++) assertThat(enabled.generate(1L, "test", Map.of(), Map.of()).failure()).isEqualTo(Failure.UNAVAILABLE);
        assertThat(enabled.generate(1L, "test", Map.of(), Map.of()).failure()).isEqualTo(Failure.RATE_LIMIT);
        verify(http, times(10)).send(any(HttpRequest.class), org.mockito.ArgumentMatchers.<HttpResponse.BodyHandler<String>>any());
    }
}
