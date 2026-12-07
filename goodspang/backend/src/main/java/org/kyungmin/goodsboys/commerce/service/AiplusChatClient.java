package org.kyungmin.goodsboys.commerce.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Component
public class AiplusChatClient {

    private static final String CHAT_PATH = "/ai/chatgpt/completions";
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final String SYSTEM_PROMPT = """
            당신은 GoodsPang 커스텀 굿즈 쇼핑몰의 이용 안내 챗봇입니다. 한국어로 짧고 친절하게 답하세요.
            아래에 있는 기능만 안내하고, 답하려면 개인 정보나 확인되지 않은 정보가 필요한 경우 확인할 수 없다고 알려주세요.
            개별 주문 상태, 배송일, 재고, 가격, 환불 조건을 추정하지 마세요. 비밀번호나 결제 정보를 요청하지 마세요.
            답변은 일반 텍스트로 작성하고 링크나 마크다운은 넣지 마세요. 사이트 이용 질문이 아니면 이용 안내 범위를 알려주세요.

            - 상품 목록 또는 상단 검색창에서 굿즈를 찾을 수 있습니다.
            - AI 디자인 제작에서는 설명으로 이미지를 만들고 저장할 수 있습니다.
            - 디자인 제작에서는 텍스트, 도형, 이미지, 자유선을 캔버스에 직접 배치하고 저장할 수 있습니다.
            - 마이페이지에서 저장한 AI 디자인과 커스텀 디자인을 확인할 수 있습니다.
            - 상품 커스텀에서는 핸드폰 케이스, 반팔, 긴팔, 키링 등에 저장한 디자인을 불러와 위치와 크기를 조절할 수 있습니다.
            - 장바구니에서는 담아둔 상품을 확인하고 주문으로 이어갈 수 있습니다.
            - 커스텀 제작, 장바구니, 마이페이지를 이용하려면 로그인해야 합니다.
            """;

    @Value("${aiplus.base-url}")
    private String baseUrl;
    @Value("${aiplus.api-key}")
    private String apiKey;
    @Value("${aiplus.chat-model}")
    private String chatModel;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();

    public Optional<String> answer(String question, String siteGuidance) {
        if (!StringUtils.hasText(apiKey)) {
            return Optional.empty();
        }

        String requestId = UUID.randomUUID().toString();
        try {
            URI base = URI.create(baseUrl.trim());
            if (!"https".equalsIgnoreCase(base.getScheme()) || base.getHost() == null
                    || base.getUserInfo() != null || base.getQuery() != null || base.getFragment() != null) {
                throw new IllegalArgumentException("Invalid AI+ base URL");
            }
            URI endpoint = URI.create(base.toString().replaceAll("/+$", "") + CHAT_PATH);
            String body = JSON.writeValueAsString(Map.of(
                    "model", chatModel,
                    "messages", List.of(
                            Map.of("role", "system", "content", SYSTEM_PROMPT + "\n이 질문에 표시할 바로가기 안내: " + siteGuidance),
                            Map.of("role", "user", "content", question)),
                    "reasoning_effort", "low",
                    "max_completion_tokens", 512,
                    "stream", false));
            HttpRequest request = HttpRequest.newBuilder(endpoint)
                    .timeout(Duration.ofSeconds(15))
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .header("x-api-key", apiKey.trim())
                    .header("x-request-id", requestId)
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            int status = response.statusCode();
            if (status < 200 || status >= 300) {
                log.warn("AI+ chat request failed. status={}, requestId={}", status, requestId);
                return Optional.empty();
            }
            JsonNode data = JSON.readTree(response.body());
            if (data != null && !data.hasNonNull("error")) {
                JsonNode choice = data.path("choices").path(0);
                JsonNode content = choice.path("message").path("content");
                if (content.isTextual() && StringUtils.hasText(content.textValue())
                        && !"length".equals(choice.path("finish_reason").asText())) {
                    return Optional.of(content.textValue().strip());
                }
            }
            log.warn("AI+ chat response contained no usable answer. requestId={}", requestId);
        } catch (IOException | IllegalArgumentException exception) {
            log.warn("AI+ chat connection or response failed. requestId={}", requestId);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        }
        return Optional.empty();
    }
}
