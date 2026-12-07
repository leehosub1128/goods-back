package com.example.storeflow_back.controller;

import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.common.ApiResponse;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import com.example.storeflow_back.service.MemberService;
import com.example.storeflow_back.config.jwt.JwtTokenProvider;
import tools.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequiredArgsConstructor
@Slf4j
public class SocialLoginController {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Map<String, Instant> STATES = new ConcurrentHashMap<>();
    private final MemberService members;
    private final JwtTokenProvider tokens;
    private final RestClient http = oauthClient();

    private static RestClient oauthClient() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5_000);
        factory.setReadTimeout(15_000);
        return RestClient.builder().requestFactory(factory).build();
    }

    @Value("${app.frontend-url:http://localhost:8081}") private String frontendUrl;
    @Value("${app.oauth.callback-base-url:http://localhost:8080}") private String callbackBaseUrl = "http://localhost:8080";
    @Value("${app.oauth.google-client-id:}") private String googleId;
    @Value("${app.oauth.google-client-secret:}") private String googleSecret;
    @Value("${app.oauth.kakao-client-id:}") private String kakaoId;
    @Value("${app.oauth.kakao-client-secret:}") private String kakaoSecret;

    @GetMapping("/auth/oauth2/{provider}")
    public void start(@PathVariable String provider, HttpServletRequest request, HttpServletResponse response) throws java.io.IOException {
        String clientId = clientId(provider);
        if (clientId.isBlank()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "소셜 로그인이 아직 설정되지 않았습니다.");
        byte[] bytes = new byte[32]; RANDOM.nextBytes(bytes);
        String state = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        if (STATES.size() > 1000) STATES.entrySet().removeIf(entry -> entry.getValue().isBefore(Instant.now()));
        STATES.put(state, Instant.now().plusSeconds(600));
        response.addHeader("Set-Cookie", stateCookie(state, 600, request.isSecure()));
        String callback = callback(provider);
        String auth = provider.equals("google") ? "https://accounts.google.com/o/oauth2/v2/auth" : "https://kauth.kakao.com/oauth/authorize";
        String scope = provider.equals("google") ? "openid%20email%20profile" : "profile_nickname%20account_email";
        response.sendRedirect(auth + "?response_type=code&client_id=" + enc(clientId) + "&redirect_uri=" + enc(callback) + "&state=" + enc(state) + "&scope=" + scope
                + (provider.equals("google") ? "&prompt=select_account" : ""));
    }

    @GetMapping({"/auth/oauth2/code/{provider}", "/api/login/oauth2/code/{provider}"})
    public void callback(@PathVariable String provider, @RequestParam(required = false) String code,
                         @RequestParam(required = false) String state, @RequestParam(name = "error", required = false) String oauthError,
                         @CookieValue(value = "storeflow_oauth_state", required = false) String stateCookie,
                         HttpServletRequest request, HttpServletResponse response) throws java.io.IOException {
        try {
            if (state == null || !state.equals(stateCookie)) throw new IllegalArgumentException("로그인 요청을 확인할 수 없습니다.");
            Instant expires = STATES.remove(state);
            if (expires == null || expires.isBefore(Instant.now())) throw new IllegalArgumentException("로그인 요청이 만료되었습니다. 다시 시도해 주세요.");
            response.addHeader("Set-Cookie", stateCookie("", 0, request.isSecure()));
            if (oauthError != null || code == null || code.isBlank()) throw new IllegalArgumentException("소셜 로그인이 취소되었습니다.");
            String accessToken = authenticate(provider, code, callback(provider));
            response.sendRedirect(frontendUrl + "/#accessToken=" + enc(accessToken));
        } catch (Exception error) {
            // Provider response bodies and exception messages may contain credentials.
            log.warn("Social login failed: provider={}, type={}", provider, error.getClass().getSimpleName());
            String message = error instanceof IllegalArgumentException && error.getMessage() != null
                    ? error.getMessage() : "소셜 로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.";
            response.addHeader("Set-Cookie", stateCookie("", 0, request.isSecure()));
            response.sendRedirect(frontendUrl + "/#oauthError=" + enc(message));
        }
    }

    private String authenticate(String provider, String code, String redirectUri) {
            String clientId = clientId(provider), secret = clientSecret(provider);
            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("grant_type", "authorization_code"); form.add("client_id", clientId);
            form.add("redirect_uri", redirectUri); form.add("code", code);
            if (!secret.isBlank()) form.add("client_secret", secret);
            JsonNode token = http.post().uri(provider.equals("google") ? "https://oauth2.googleapis.com/token" : "https://kauth.kakao.com/oauth/token")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form).retrieve().body(JsonNode.class);
            if (token == null || token.path("access_token").asText().isBlank()) throw new IllegalArgumentException("소셜 인증에 실패했습니다.");
            JsonNode profile = http.get().uri(provider.equals("google") ? "https://www.googleapis.com/oauth2/v3/userinfo" : "https://kapi.kakao.com/v2/user/me")
                    .header("Authorization", "Bearer " + token.path("access_token").asText()).retrieve().body(JsonNode.class);
            String email = provider.equals("google") ? profile.path("email").asText("") : profile.path("kakao_account").path("email").asText("");
            boolean verified = provider.equals("google") ? profile.path("email_verified").asBoolean(false) :
                    profile.path("kakao_account").path("is_email_valid").asBoolean(false) && profile.path("kakao_account").path("is_email_verified").asBoolean(false);
            if (email.isBlank() || !verified) throw new IllegalArgumentException("인증된 이메일을 제공하는 계정만 사용할 수 있습니다.");
            String name = provider.equals("google") ? profile.path("name").asText("")
                    : profile.path("kakao_account").path("profile").path("nickname").asText("");
            Member member = members.findOrCreateSocialMember(email, name);
            String accessToken = tokens.createAccessToken(member.getMemberId());
            return accessToken;
    }

    public record WebStartRequest(String redirectUri) {}
    public record WebAuthorization(String authorizationUrl, String state) {}
    public record WebExchangeRequest(String state, String code) {}
    public record WebSession(String accessToken) {}
    private record WebAttempt(String provider, String redirectUri, Instant expires) {}
    private static final Map<String, WebAttempt> WEB_STATES = new ConcurrentHashMap<>();

    @PostMapping("/auth/oauth2/{provider}/web")
    public ApiResponse<WebAuthorization> startWeb(
            @PathVariable String provider, @RequestBody WebStartRequest input) {
        String client = clientId(provider);
        if (client.isBlank()) throw new IllegalArgumentException("소셜 로그인이 아직 설정되지 않았습니다.");
        String redirect = input.redirectUri();
        var allowed = java.util.List.of(frontendUrl.replaceAll("/+$", "") + "/oauth/callback",
                "http://localhost:8081/oauth/callback", "http://127.0.0.1:8081/oauth/callback");
        if (redirect == null || !allowed.contains(redirect)) throw new IllegalArgumentException("허용되지 않은 로그인 주소입니다.");
        WEB_STATES.entrySet().removeIf(entry -> entry.getValue().expires().isBefore(Instant.now()));
        if (WEB_STATES.size() >= 1000) throw new IllegalArgumentException("로그인 요청이 많습니다. 잠시 후 다시 시도해 주세요.");
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String state = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        WEB_STATES.put(state, new WebAttempt(provider, redirect, Instant.now().plusSeconds(600)));
        String auth = provider.equals("google") ? "https://accounts.google.com/o/oauth2/v2/auth" : "https://kauth.kakao.com/oauth/authorize";
        String scope = provider.equals("google") ? "openid email profile" : "profile_nickname account_email";
        String url = auth + "?response_type=code&client_id=" + enc(client) + "&redirect_uri=" + enc(redirect)
                + "&state=" + enc(state) + "&scope=" + enc(scope)
                + (provider.equals("google") ? "&prompt=select_account" : "");
        return ApiResponse.success(new WebAuthorization(url, state));
    }

    @PostMapping("/auth/oauth2/{provider}/exchange")
    public ApiResponse<WebSession> exchangeWeb(
            @PathVariable String provider, @RequestBody WebExchangeRequest input) {
        clientId(provider);
        if (input.state() == null || input.code() == null || input.code().isBlank())
            throw new IllegalArgumentException("로그인 요청을 확인할 수 없습니다.");
        WebAttempt attempt = WEB_STATES.remove(input.state());
        if (attempt == null || !attempt.provider().equals(provider) || attempt.expires().isBefore(Instant.now()))
            throw new IllegalArgumentException("로그인 요청이 만료되었습니다. 다시 시도해 주세요.");
        try {
            return ApiResponse.success(
                    new WebSession(authenticate(provider, input.code(), attempt.redirectUri())));
        } catch (Exception error) {
            log.warn("Web social login failed: provider={}, type={}", provider, error.getClass().getSimpleName());
            throw new IllegalArgumentException("소셜 인증을 완료하지 못했습니다. 다시 로그인해 주세요.");
        }
    }

    private String clientId(String provider) {
        return switch (provider) { case "google" -> googleId; case "kakao" -> kakaoId; default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND); };
    }
    private String clientSecret(String provider) { return provider.equals("google") ? googleSecret : kakaoSecret; }
    private String callback(String provider) { return callbackBaseUrl.replaceAll("/+$", "") + "/api/login/oauth2/code/" + provider; }
    private static String stateCookie(String value, int maxAge, boolean secure) {
        return "storeflow_oauth_state=" + value + "; Path=/; Max-Age=" + maxAge + "; HttpOnly; SameSite=Lax" + (secure ? "; Secure" : "");
    }
    private static String enc(String value) { return URLEncoder.encode(value, StandardCharsets.UTF_8); }
}
