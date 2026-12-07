package com.duribeon.service;

import static org.springframework.http.HttpStatus.*;

import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.*;

@Component
public class SocialProvider {
  private final Environment env;
  private final ObjectMapper json;
  private final HttpClient http =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();

  public SocialProvider(Environment env, ObjectMapper json) {
    this.env = env;
    this.json = json;
  }

  public String base() {
    return env.getProperty("OAUTH_BASE_URL", "http://localhost:8080");
  }

  private String callback(String p) {
    return base() + "/auth/oauth/" + p + "/callback";
  }

  private boolean google(String p) {
    if (!Set.of("google", "kakao").contains(p)) throw new ResponseStatusException(NOT_FOUND);
    return p.equals("google");
  }

  private String id(String p) {
    String id = env.getProperty(google(p) ? "GOOGLE_CLIENT_ID" : "KAKAO_REST_API_KEY", "");
    if (id.isBlank() || (google(p) && secret(p).isBlank()))
      throw new ResponseStatusException(SERVICE_UNAVAILABLE, "소셜 로그인 설정을 확인해 주세요.");
    return id;
  }

  private String secret(String p) {
    return env.getProperty(google(p) ? "GOOGLE_CLIENT_SECRET" : "KAKAO_CLIENT_SECRET", "");
  }

  public String authorization(String p, String state) {
    var params =
        new LinkedHashMap<>(
            Map.of(
                "client_id",
                id(p),
                "redirect_uri",
                callback(p),
                "response_type",
                "code",
                "state",
                state));
    if (google(p)) params.put("scope", "openid");
    return (google(p)
            ? "https://accounts.google.com/o/oauth2/v2/auth"
            : "https://kauth.kakao.com/oauth/authorize")
        + "?"
        + form(params);
  }

  private String form(Map<String, String> values) {
    return values.entrySet().stream()
        .map(e -> e.getKey() + "=" + URLEncoder.encode(e.getValue(), StandardCharsets.UTF_8))
        .collect(Collectors.joining("&"));
  }

  public String subject(String p, String code) {
    boolean g = google(p);
    var params =
        new LinkedHashMap<>(
            Map.of(
                "grant_type",
                "authorization_code",
                "client_id",
                id(p),
                "redirect_uri",
                callback(p),
                "code",
                code));
    if (!secret(p).isBlank()) params.put("client_secret", secret(p));
    var tokenRequest =
        HttpRequest.newBuilder(
                URI.create(
                    g
                        ? "https://oauth2.googleapis.com/token"
                        : "https://kauth.kakao.com/oauth/token"))
            .header("Content-Type", "application/x-www-form-urlencoded")
            .POST(HttpRequest.BodyPublishers.ofString(form(params)));
    String access = send(tokenRequest).path("access_token").asString("");
    if (access.isBlank()) throw upstream();
    var profile =
        send(
            HttpRequest.newBuilder(
                    URI.create(
                        g
                            ? "https://openidconnect.googleapis.com/v1/userinfo"
                            : "https://kapi.kakao.com/v2/user/me"))
                .header("Authorization", "Bearer " + access)
                .GET());
    var id = profile.path(g ? "sub" : "id");
    String sub =
        g
            ? id.asString("")
            : (id.isIntegralNumber() && id.asLong() > 0 ? Long.toString(id.asLong()) : "");
    if (sub.isBlank() || sub.length() > 255) throw upstream();
    return sub;
  }

  private JsonNode send(HttpRequest.Builder req) {
    try {
      var response =
          http.send(
              req.timeout(Duration.ofSeconds(7)).build(), HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() != 200) throw upstream();
      return json.readTree(response.body());
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw upstream();
    } catch (java.io.IOException | tools.jackson.core.JacksonException e) {
      throw upstream();
    }
  }

  private ResponseStatusException upstream() {
    return new ResponseStatusException(BAD_GATEWAY, "소셜 인증을 완료하지 못했습니다.");
  }
}
