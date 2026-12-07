package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.kyungmin.goodsboys.commerce.service.AiplusChatClient;
import org.mockito.ArgumentCaptor;
import org.mockito.ArgumentMatchers;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.ResultActions;

import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Flow;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@TestPropertySource(properties = {
        "aiplus.base-url=https://ai.tigrison.com/gateway/api-legacy/",
        "aiplus.api-key=chat-test-key",
        "aiplus.chat-model=gpt-6-luna"
})
class ChatbotTest extends AbstractIntegrationTest {

    @Autowired private AiplusChatClient aiplusChatClient;

    private final HttpClient httpClient = mock(HttpClient.class);
    private HttpClient originalClient;

    @BeforeEach
    void replaceProviderConnection() {
        originalClient = (HttpClient) ReflectionTestUtils.getField(aiplusChatClient, "httpClient");
        ReflectionTestUtils.setField(aiplusChatClient, "httpClient", httpClient);
    }

    @AfterEach
    void restoreProviderConnection() {
        ReflectionTestUtils.setField(aiplusChatClient, "httpClient", originalClient);
        ReflectionTestUtils.setField(aiplusChatClient, "apiKey", "chat-test-key");
    }

    @Test
    void returnsProviderAnswerAndExistingNavigationToAnonymousVisitor() throws Exception {
        respond(200, """
                {"choices":[{"message":{"content":"장바구니에서 담은 상품을 볼 수 있어요."},"finish_reason":"stop"}]}
                """);

        ask("  장바구니는 어디 있어요?  ")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.message").value("장바구니에서 담은 상품을 볼 수 있어요."))
                .andExpect(jsonPath("$.data.actions[0].path").value("/cart"))
                .andExpect(jsonPath("$.data.suggestions[0]").isString());

        var captor = ArgumentCaptor.forClass(HttpRequest.class);
        verify(httpClient).send(captor.capture(), ArgumentMatchers.<HttpResponse.BodyHandler<String>>any());
        var request = captor.getValue();
        assertThat(request.method()).isEqualTo("POST");
        assertThat(request.uri().toString())
                .isEqualTo("https://ai.tigrison.com/gateway/api-legacy/ai/chatgpt/completions");
        assertThat(request.headers().firstValue("x-api-key")).contains("chat-test-key");
        assertThat(originalClient.followRedirects()).isEqualTo(HttpClient.Redirect.NEVER);
        var payload = objectMapper.readTree(requestBody(request));
        assertThat(payload.path("model").asText()).isEqualTo("gpt-6-luna");
        assertThat(payload.path("messages").path(0).path("role").asText()).isEqualTo("system");
        assertThat(payload.path("messages").path(0).path("content").asText()).contains("모의 결제");
        assertThat(payload.path("messages").path(1).path("role").asText()).isEqualTo("user");
        assertThat(payload.path("messages").path(1).path("content").asText())
                .isEqualTo("장바구니는 어디 있어요?");
        assertThat(payload.path("stream").asBoolean(true)).isFalse();
    }

    @ParameterizedTest
    @CsvSource(value = {"401|{}", "429|{}", "200|{}", "200|invalid-json"}, delimiter = '|')
    void returnsKeywordGuidanceWhenProviderFails(int statusCode, String body) throws Exception {
        respond(statusCode, body);

        ask("장바구니")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.message").value(org.hamcrest.Matchers.startsWith("장바구니에서는")))
                .andExpect(jsonPath("$.data.actions[0].path").value("/cart"));
    }

    @Test
    void skipsProviderWhenKeyIsMissingOrQuestionIsInvalid() throws Exception {
        ask(" ").andExpect(status().isBadRequest());
        ReflectionTestUtils.setField(aiplusChatClient, "apiKey", "");

        ask("장바구니")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.actions[0].path").value("/cart"));
        verifyNoInteractions(httpClient);
    }

    private ResultActions ask(String message) throws Exception {
        return mockMvc.perform(post("/chatbot/ask").contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("message", message))));
    }

    private void respond(int status, String body) throws Exception {
        @SuppressWarnings("unchecked")
        HttpResponse<String> response = mock(HttpResponse.class);
        when(response.statusCode()).thenReturn(status);
        when(response.body()).thenReturn(body);
        when(httpClient.send(any(HttpRequest.class), ArgumentMatchers.<HttpResponse.BodyHandler<String>>any()))
                .thenReturn(response);
    }

    private String requestBody(HttpRequest request) throws Exception {
        var body = HttpResponse.BodySubscribers.ofString(StandardCharsets.UTF_8);
        request.bodyPublisher().orElseThrow().subscribe(new Flow.Subscriber<ByteBuffer>() {
            @Override public void onSubscribe(Flow.Subscription subscription) {
                body.onSubscribe(subscription);
            }

            @Override public void onNext(ByteBuffer item) {
                body.onNext(List.of(item));
            }

            @Override public void onError(Throwable error) {
                body.onError(error);
            }

            @Override public void onComplete() {
                body.onComplete();
            }
        });
        return body.getBody().toCompletableFuture().get(5, TimeUnit.SECONDS);
    }
}
