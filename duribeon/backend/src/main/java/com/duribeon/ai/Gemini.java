package com.duribeon.ai;

import com.duribeon.common.Categories;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Component
public class Gemini {
  final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
  private final ObjectMapper json;
  final String key, model;

  Gemini(
      ObjectMapper json,
      @Value("${GEMINI_API_KEY:}") String key,
      @Value("${GEMINI_MODEL:}") String model) {
    this.json = json;
    this.key = key;
    this.model = model;
  }

  public record Suggestion(String category, String description) {}

  private Optional<String> generate(List<?> parts) {
    if (key.isBlank() || !model.matches("[A-Za-z0-9.-]+")) return Optional.empty();
    try {
      var payload =
          Map.of(
              "contents",
              List.of(Map.of("parts", parts)),
              "generationConfig",
              Map.of("responseMimeType", "application/json", "maxOutputTokens", 512));
      var request =
          HttpRequest.newBuilder(
                  URI.create(
                      "https://generativelanguage.googleapis.com/v1beta/models/"
                          + model
                          + ":generateContent"))
              .timeout(Duration.ofSeconds(15))
              .header("x-goog-api-key", key)
              .header("Content-Type", "application/json")
              .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(payload)))
              .build();
      var res = http.send(request, HttpResponse.BodyHandlers.ofString());
      if (res.statusCode() == 200)
        return Optional.ofNullable(
            json.readTree(res.body()).at("/candidates/0/content/parts/0/text").asString(null));
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    } catch (Exception ignored) {
    }
    return Optional.empty();
  }

  public Optional<Suggestion> analyze(byte[] image) {
    var text =
        Map.of(
            "text",
            "사진에 보이는 환경만 관찰해 JSON {category,description} 반환. category는 STREET, BUILDING, ART,"
                + " GREENERY, FACILITY 중 하나이며 불확실하면 UNKNOWN. description은 한국어 한 문장. 인물, 장소 이름, 역사,"
                + " 촬영자 경험을 추측하지 마세요.");
    var data =
        Map.of(
            "inline_data",
            Map.of("mime_type", "image/jpeg", "data", Base64.getEncoder().encodeToString(image)));
    return generate(List.of(text, data))
        .flatMap(
            s -> {
              try {
                var v = json.readValue(s, Suggestion.class);
                if (!Categories.TYPES.contains(v.category())
                    || v.description() == null
                    || v.description().isBlank()
                    || v.description().length() > 300) return Optional.empty();
                return Optional.of(v);
              } catch (Exception e) {
                return Optional.empty();
              }
            });
  }

  public Optional<String> shortText(String prompt, String field, int maxLength) {
    return generate(List.of(Map.of("text", prompt)))
        .flatMap(
            s -> {
              try {
                String value = json.readTree(s).path(field).asString("");
                return value.isBlank() || value.length() > maxLength
                    ? Optional.empty()
                    : Optional.of(value);
              } catch (Exception invalid) {
                return Optional.empty();
              }
            });
  }
}
