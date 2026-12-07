package com.example.storeflow_back;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:h2:mem:social-login-http;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.jpa.show-sql=false",
        "app.oauth.google-client-id=test-google-client",
        "app.oauth.kakao-client-id="
})
class SocialLoginHttpTests {
    @org.springframework.beans.factory.annotation.Autowired
    private com.example.storeflow_back.service.MemberService members;
    @org.springframework.beans.factory.annotation.Autowired
    private com.example.storeflow_back.config.jwt.JwtTokenProvider tokens;

    @Test
    void newSocialMemberSelectsRoleThroughAuthenticatedEndpointAndKeepsIt() throws Exception {
        var member = members.findOrCreateSocialMember("role-test@example.com", "소셜 사용자");
        String token = tokens.createAccessToken(member.getMemberId());
        var uri = URI.create("http://localhost:" + port + "/member/me/role");
        var anonymous = http.send(HttpRequest.newBuilder(uri)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"role\":\"OWNER\"}")).build(), HttpResponse.BodyHandlers.ofString());
        assertThat(anonymous.statusCode()).isEqualTo(401);
        var chosen = http.send(HttpRequest.newBuilder(uri)
                .header("Authorization", "Bearer " + token).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"role\":\"OWNER\"}")).build(), HttpResponse.BodyHandlers.ofString());
        assertThat(chosen.statusCode()).isEqualTo(200);
        assertThat(chosen.body()).contains("\"role\":\"OWNER\"", "\"roleSelectionRequired\":false");
        var restored = http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/member/me"))
                .header("Authorization", "Bearer " + token).GET().build(), HttpResponse.BodyHandlers.ofString());
        assertThat(restored.body()).contains("\"role\":\"OWNER\"", "\"roleSelectionRequired\":false");
        var change = http.send(HttpRequest.newBuilder(uri)
                .header("Authorization", "Bearer " + token).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"role\":\"STAFF\"}")).build(), HttpResponse.BodyHandlers.ofString());
        assertThat(change.statusCode()).isEqualTo(400);
    }
    @LocalServerPort private int port;
    private final HttpClient http = HttpClient.newHttpClient();

    private HttpResponse<String> get(String path) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).GET().build(),
                HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void anonymousLoginStartsAtGoogleAndSetsStateCookie() throws Exception {
        var response = get("/auth/oauth2/google");
        assertThat(response.statusCode()).isEqualTo(302);
        String location = response.headers().firstValue("location").orElseThrow();
        assertThat(URI.create(location).getHost()).isEqualTo("accounts.google.com");
        assertThat(location).contains("client_id=test-google-client", "redirect_uri=http%3A%2F%2Flocalhost%3A8080%2Fapi%2Flogin%2Foauth2%2Fcode%2Fgoogle");
        assertThat(response.headers().firstValue("set-cookie").orElseThrow())
                .contains("storeflow_oauth_state=", "HttpOnly", "SameSite=Lax");
    }

    @Test
    void missingConfigurationIsReportedAsServiceUnavailableRatherThanUnauthorized() throws Exception {
        var response = get("/auth/oauth2/kakao");
        assertThat(response.statusCode()).isEqualTo(503);
        assertThat(response.body()).contains("소셜 로그인이 아직 설정되지 않았습니다.");
    }

    @Test
    void unknownProviderReturnsNotFoundAndMemberDataStillRequiresLogin() throws Exception {
        assertThat(get("/auth/oauth2/unknown").statusCode()).isEqualTo(404);
        assertThat(get("/member/me").statusCode()).isEqualTo(401);
    }

    @Test
    void callbackWithoutStateReturnsToFrontendInsteadOfAuthenticationError() throws Exception {
        var response = get("/api/login/oauth2/code/google");
        assertThat(response.statusCode()).isEqualTo(302);
        assertThat(response.headers().firstValue("location").orElseThrow()).contains("#oauthError=");
    }
}
