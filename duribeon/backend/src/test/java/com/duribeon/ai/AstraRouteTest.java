package com.duribeon.ai;

import static org.junit.jupiter.api.Assertions.*;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.json.JsonMapper;

class AstraRouteTest {
  private final JsonMapper json = JsonMapper.builder().build();
  private final AstraRouteRanker astra = new AstraRouteRanker(json, "", "");
  private final List<AstraRouteRanker.RouteCandidate> candidates =
      List.of(
          new AstraRouteRanker.RouteCandidate(7, "공원", List.of("녹지")),
          new AstraRouteRanker.RouteCandidate(12, "벽화길", List.of("벽화")));

  private String completion(String model, String finish, String content) {
    var message = Map.of("role", "assistant", "content", content);
    var choice =
        finish == null
            ? Map.of("message", message)
            : Map.of("message", message, "finish_reason", finish);
    return json.writeValueAsString(Map.of("model", model, "choices", List.of(choice)));
  }

  @Test
  void keepsTheConfiguredGatewayPrefixAndAppendsTheChatEndpoint() {
    String suffix = "/ai/chatgpt/completions";
    assertNull(AstraRouteRanker.chatEndpoint(" "));
    assertEquals(
        URI.create("https://school.example:8443/team/api" + suffix),
        AstraRouteRanker.chatEndpoint(" https://school.example:8443/team/api/ "));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "http://school.example",
        "https://sample@gateway.invalid",
        "https://school.example/api?x=1",
        "https://school.example/api#key",
        "invalid address"
      })
  void invalidGatewayDisablesOnlyAiRanking(String gateway) {
    assertNull(AstraRouteRanker.chatEndpoint(gateway));
    assertTrue(
        new AstraRouteRanker(json, "fixture", gateway)
            .rankRouteCandidates(Map.of("벽화", 3), candidates)
            .isEmpty());
  }

  @Test
  void acceptsOnlyExactRequestedModelAndCompletedChoice() {
    String ids = "{\"spotIds\":[12,7]}";
    assertEquals(
        List.of(12L, 7L),
        astra.readResponse(
            completion("gpt-6-astra", null, "```json\n" + ids + "\n```"), candidates));
    assertTrue(astra.readResponse(completion("other-model", "stop", ids), candidates).isEmpty());
    assertTrue(astra.readResponse(completion("gpt-6-astra", "length", ids), candidates).isEmpty());
    assertTrue(astra.readResponse("{}", candidates).isEmpty());
  }

  @Test
  void logsOnlyStructuredSchoolAuthCodes() {
    assertEquals("AUTH_1001", astra.authCode("{\"code\":\"AUTH_1001\"}"));
    assertEquals("AUTH_1001", astra.authCode("{\"error\":{\"code\":\"AUTH_1001\"}}"));
    assertEquals("UNSPECIFIED", astra.authCode("{\"errorCode\":\"AUTH_1001 private message\"}"));
    assertEquals("UNSPECIFIED", astra.authCode("{\"message\":\"AUTH_1001\"}"));
    assertEquals("UNSPECIFIED", astra.authCode("private response"));
  }

  @Test
  void postsOnlyCountsAndCatalogDataToTheChatEndpoint() throws Exception {
    var captured = new AtomicReference<String>();
    var apiKey = new AtomicReference<String>();
    var requestId = new AtomicReference<String>();
    var verb = new AtomicReference<String>();
    String path = "/gateway/api-legacy/ai/chatgpt/completions";
    var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext(
        path,
        exchange -> {
          try (exchange) {
            captured.set(
                new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            apiKey.set(exchange.getRequestHeaders().getFirst("x-api-key"));
            requestId.set(exchange.getRequestHeaders().getFirst("x-request-id"));
            verb.set(exchange.getRequestMethod());
            var reply =
                completion("gpt-6-astra", "stop", "{\"spotIds\":[12,7]}")
                    .getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, reply.length);
            exchange.getResponseBody().write(reply);
          }
        });
    server.start();
    try {
      var uri = URI.create("http://127.0.0.1:" + server.getAddress().getPort() + path);
      var ranker = new AstraRouteRanker(json, " local-test ", uri);
      var counts = Map.of("벽화", 3);
      assertEquals(List.of(12L, 7L), ranker.rankRouteCandidates(counts, candidates));
      assertEquals("POST", verb.get());
      assertEquals("local-test", apiKey.get());
      assertDoesNotThrow(() -> java.util.UUID.fromString(requestId.get()));
      var request = json.readTree(captured.get());
      assertEquals("gpt-6-astra", request.path("model").asString());
      assertEquals("low", request.path("reasoning_effort").asString());
      assertTrue(request.path("max_completion_tokens").asInt() > 0);
      assertEquals("system", request.at("/messages/0/role").asString());
      assertEquals("user", request.at("/messages/1/role").asString());
      var data = json.readTree(request.at("/messages/1/content").asString());
      var expected =
          json.writeValueAsString(Map.of("interestCounts", counts, "candidates", candidates));
      assertEquals(json.readTree(expected), data);
    } finally {
      server.stop(0);
    }
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "{\"spotIds\":[7,91]}",
        "{\"spotIds\":[7,7]}",
        "{\"spotIds\":[12]}",
        "{\"spotIds\":[7.5,12]}",
        "{\"spotIds\":[\"7\",12]}",
        "{}",
        "invalid",
        ""
      })
  void fallsBackOnIncompleteInventedOrMalformedRankings(String reply) {
    assertTrue(astra.validateRanking(reply, candidates).isEmpty());
  }

  @Test
  void fallsBackWithoutModelCredentials() {
    assertTrue(astra.rankRouteCandidates(Map.of("녹지", 2), candidates).isEmpty());
  }
}
