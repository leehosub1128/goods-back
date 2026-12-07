package com.example.storeflow_back.assistance;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import static org.assertj.core.api.Assertions.*;

class SchoolAiModelTests {
    private final ObjectMapper json = new ObjectMapper();
    private AssistanceModel model(String url) { return new AssistanceModel(true, "test-key", "gpt-6-astra", "aiplus", url); }
    private String answer(String model, String finish, String content) throws Exception {
        return json.writeValueAsString(Map.of("model", model, "choices", new Object[]{Map.of(
                "finish_reason", finish, "message", Map.of("content", content))}));
    }

    @Test void requiresExplicitSchoolHost() {
        assertThat(model("").available()).isFalse();
        assertThat(new AssistanceModel(true, "", "gpt-6-astra", "aiplus", "https://school.example").available()).isFalse();
    }

    @Test void parsesOnlyCompleteAstraJsonObjects() throws Exception {
        var ai = model("https://school.example");
        assertThat(ai.parse(answer("gpt-6-astra", "stop", "{\"title\":\"점검\"}")).orElseThrow().path("title").asText()).isEqualTo("점검");
        assertThat(ai.parse(answer("gpt-6-sol", "stop", "{}"))).isEmpty();
        assertThat(ai.parse(answer("gpt-6-astra", "length", "{}"))).isEmpty();
        assertThat(ai.parse(answer("gpt-6-astra", "stop", "```json\n{}\n```"))).isEmpty();
        assertThat(ai.parse(answer("gpt-6-astra", "stop", "[]"))).isEmpty();
        assertThat(ai.parse("{\"code\":\"AUTH_1001\"}")).isEmpty();
    }

    @Test void sendsSchoolProtocolAndFallsBackOnCreditLimit() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var requestBody = new AtomicReference<String>();
        var apiKey = new AtomicReference<String>();
        var authorization = new AtomicReference<String>();
        String success = answer("gpt-6-astra", "stop", "{\"title\":\"점검\"}");
        server.createContext("/gateway/api-legacy/ai/chatgpt/completions", exchange -> {
            requestBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            apiKey.set(exchange.getRequestHeaders().getFirst("x-api-key"));
            authorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            byte[] bytes = success.getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
        try {
            var ai = model("http://127.0.0.1:" + server.getAddress().getPort() + "/gateway/api-legacy/");
            var schema = AssistanceModel.object(Map.of("title", AssistanceModel.text()));
            assertThat(ai.generate(1L, "제목 작성", Map.of("report", "누수"), schema).content()).isPresent();
            var body = json.readTree(requestBody.get());
            assertThat(apiKey.get()).isEqualTo("test-key");
            assertThat(authorization.get()).isNull();
            assertThat(body.path("model").asText()).isEqualTo("gpt-6-astra");
            assertThat(body.path("messages").get(0).path("content").asText()).contains("JSON Schema", "title");
            assertThat(body.path("messages").get(1).path("content").asText()).contains("누수");
            assertThat(body.path("stream").asBoolean()).isFalse();
            assertThat(body.has("max_completion_tokens")).isTrue();
            assertThat(body.has("input")).isFalse();
            server.removeContext("/gateway/api-legacy/ai/chatgpt/completions");
            server.createContext("/gateway/api-legacy/ai/chatgpt/completions", exchange -> {
                exchange.sendResponseHeaders(429, -1); exchange.close();
            });
            assertThat(ai.generate(1L, "제목 작성", Map.of(), schema).failure()).isEqualTo(AssistanceModel.Failure.RATE_LIMIT);
        } finally { server.stop(0); }
    }
}
