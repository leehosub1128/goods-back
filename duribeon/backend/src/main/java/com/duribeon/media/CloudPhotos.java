package com.duribeon.media;

import static org.springframework.http.HttpStatus.BAD_GATEWAY;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

@Component
public class CloudPhotos {
  final String cloud, key, secret;
  final ObjectMapper json;
  final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();

  CloudPhotos(
      ObjectMapper json,
      @Value("${CLOUDINARY_CLOUD_NAME:}") String cloud,
      @Value("${CLOUDINARY_API_KEY:}") String key,
      @Value("${CLOUDINARY_API_SECRET:}") String secret) {
    this.json = json;
    this.cloud = cloud;
    this.key = key;
    this.secret = secret;
    if (!(cloud.isBlank() && key.isBlank() && secret.isBlank())
        && (!cloud.matches("[a-zA-Z0-9_-]+") || key.isBlank() || secret.isBlank()))
      throw new IllegalStateException("Cloudinary 환경 변수를 확인하세요.");
  }

  boolean enabled() {
    return !cloud.isBlank();
  }

  static String enc(String s) {
    return URLEncoder.encode(s, StandardCharsets.UTF_8);
  }

  static String query(Map<String, String> fields) {
    return fields.entrySet().stream()
        .map(e -> enc(e.getKey()) + "=" + enc(e.getValue()))
        .collect(Collectors.joining("&"));
  }

  Map<String, String> signed(Map<String, String> params) {
    var m = new TreeMap<>(params);
    m.put("timestamp", Long.toString(Instant.now().getEpochSecond()));
    String canonical =
        m.entrySet().stream()
            .map(e -> e.getKey() + "=" + e.getValue())
            .collect(Collectors.joining("&"));
    try {
      m.put(
          "signature",
          HexFormat.of()
              .formatHex(
                  MessageDigest.getInstance("SHA-256")
                      .digest((canonical + secret).getBytes(StandardCharsets.UTF_8))));
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
    m.put("api_key", key);
    return m;
  }

  URI endpoint(String method) {
    return URI.create("https://api.cloudinary.com/v1_1/" + cloud + "/image/" + method);
  }

  byte[] send(HttpRequest request) {
    try {
      var res = http.send(request, HttpResponse.BodyHandlers.ofByteArray());
      if (res.statusCode() / 100 == 2) return res.body();
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    } catch (java.io.IOException ignored) {
    }
    throw new ResponseStatusException(BAD_GATEWAY, "사진 저장소에 연결하지 못했습니다.");
  }

  byte[] post(String path, Map<String, String> values) {
    return send(
        HttpRequest.newBuilder(endpoint(path))
            .timeout(Duration.ofSeconds(20))
            .header("Content-Type", "application/x-www-form-urlencoded")
            .POST(HttpRequest.BodyPublishers.ofString(query(values)))
            .build());
  }

  void upload(String id, byte[] photo) {
    var fields = signed(Map.of("public_id", id, "type", "authenticated", "overwrite", "false"));
    fields.put("file", "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(photo));
    if (!id.equals(json.readTree(post("upload", fields)).path("public_id").asString("")))
      throw new ResponseStatusException(BAD_GATEWAY);
  }

  public byte[] read(String id) {
    var fields =
        signed(
            Map.of(
                "public_id",
                id,
                "format",
                "jpg",
                "type",
                "authenticated",
                "expires_at",
                Long.toString(Instant.now().plusSeconds(60).getEpochSecond())));
    return send(
        HttpRequest.newBuilder(URI.create(endpoint("download") + "?" + query(fields)))
            .timeout(Duration.ofSeconds(20))
            .GET()
            .build());
  }

  void remove(String id) {
    String result =
        json.readTree(
                post(
                    "destroy",
                    signed(Map.of("public_id", id, "type", "authenticated", "invalidate", "true"))))
            .path("result")
            .asString("");
    if (!Set.of("ok", "not found").contains(result)) throw new ResponseStatusException(BAD_GATEWAY);
  }
}
