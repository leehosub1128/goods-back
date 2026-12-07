package com.duribeon.service;

import com.duribeon.common.Geo;
import com.duribeon.dto.CatalogPlace;
import com.duribeon.dto.PublicPlace;
import com.duribeon.repository.PlaceCatalogRepository;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.regex.Pattern;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class PlaceCatalogService implements ApplicationRunner {
  private final PlaceCatalogRepository catalog;
  private final ObjectMapper json;
  private final String key;
  private final boolean importEnabled;
  private final HttpClient http =
      HttpClient.newBuilder()
          .version(HttpClient.Version.HTTP_1_1)
          .connectTimeout(Duration.ofSeconds(10))
          .build();
  private volatile boolean seeded;
  private final Map<String, PublicPlace.Detail> details = new ConcurrentHashMap<>();
  private final Map<String, CompletableFuture<Instant>> routeAreas = new HashMap<>();
  private Instant nextSync = Instant.MIN;
  private volatile Map<String, Object> status = Map.of("state", "SNAPSHOT");

  PlaceCatalogService(
      PlaceCatalogRepository catalog,
      ObjectMapper json,
      @Value("${DATA_GO_KR_SERVICE_KEY:}") String key,
      @Value("${duribeon.catalog.import-enabled:true}") boolean importEnabled) {
    this.catalog = catalog;
    this.json = json;
    this.key = key.strip();
    this.importEnabled = importEnabled;
  }

  @Override
  public void run(ApplicationArguments args) throws IOException {
    if (!importEnabled) {
      status = Map.of("state", "IMPORT_DISABLED");
      return;
    }
    var rows = new ArrayList<CatalogPlace>();
    for (String file : List.of("ansan-parks.json", "ansan-tour.json")) {
      try (var stream = new ClassPathResource("catalog/" + file).getInputStream()) {
        rows.addAll(Arrays.asList(json.readValue(stream, CatalogPlace[].class)));
      }
    }
    catalog.importPlaces(rows, true);
    seeded = true;
  }

  public Map<String, Object> status() {
    return status;
  }

  @Scheduled(initialDelayString = "PT30S", fixedDelayString = "PT5M")
  public void syncTourism() {
    if (!seeded || key.isEmpty() || Instant.now().isBefore(nextSync)) return;
    try {
      var places = new LinkedHashMap<String, CatalogPlace>();
      for (int district : List.of(270, 271, 273))
        for (int type : List.of(12, 14)) fetchArea(district, type, places);
      if (places.isEmpty()) throw new CatalogResponseException("EMPTY_REGION");
      var valid = places.values().stream().filter(CatalogPlace::hasLocalCoordinates).toList();
      if (valid.isEmpty()) throw new CatalogResponseException("INVALID_COORDINATES");
      catalog.importPlaces(valid, false);
      details.clear();
      nextSync = Instant.now().plus(Duration.ofHours(24));
      status =
          Map.of(
              "state",
              "SYNCED",
              "read",
              places.size(),
              "applied",
              valid.size(),
              "at",
              Instant.now().toString());
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    } catch (Exception e) {
      // Only expose codes generated below or an exception type. Never expose a URL or response
      // body.
      String reason =
          e instanceof CatalogResponseException ? e.getMessage() : e.getClass().getSimpleName();
      status = Map.of("state", "FAILED", "at", Instant.now().toString(), "reason", reason);
      // HTTP exception messages may contain the serviceKey query parameter.
      LoggerFactory.getLogger(getClass())
          .warn("TourAPI refresh failed ({}); retaining saved places", reason);
    }
  }

  private static class CatalogResponseException extends IOException {
    CatalogResponseException(String code) {
      super(code);
    }
  }

  private JsonNode tourBody(String operation, String query)
      throws IOException, InterruptedException {
    return tourBody(operation, query, Duration.ofSeconds(15));
  }

  JsonNode tourBody(String operation, String query, Duration timeout)
      throws IOException, InterruptedException {
    String url =
        "https://apis.data.go.kr/B551011/KorService2/"
            + operation
            + "?MobileOS=ETC&MobileApp=Duribeon&_type=json&"
            + query
            + "&serviceKey="
            + URLEncoder.encode(key, StandardCharsets.UTF_8);
    var req = HttpRequest.newBuilder(URI.create(url)).timeout(timeout).GET().build();
    var res = http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    if (res.statusCode() != 200) throw new CatalogResponseException("HTTP_" + res.statusCode());
    String payload = res.body().stripLeading();
    if (!payload.startsWith("{")) throw new CatalogResponseException("NON_JSON_RESPONSE");
    JsonNode response = json.readTree(payload).path("response");
    String code = response.path("header").path("resultCode").asString("");
    if (!"0000".equals(code))
      throw new CatalogResponseException(
          code.matches("[0-9]{1,4}") ? "TOUR_" + code : "UNEXPECTED_HEADER");
    return response.path("body");
  }

  public void ensureRouteArea(double latitude, double longitude) {
    if (!importEnabled || key.isEmpty() || !CatalogPlace.inKorea(latitude, longitude)) return;
    double lat = Math.round(latitude * 100) / 100.0;
    double lng = Math.round(longitude * 100) / 100.0;
    String cell = lat + "," + lng;
    var load = new CompletableFuture<Instant>();
    CompletableFuture<Instant> existing;
    synchronized (routeAreas) {
      var now = Instant.now();
      routeAreas.values().removeIf(f -> f.getNow(Instant.MAX).isBefore(now));
      existing = routeAreas.get(cell);
      if (existing == null) {
        if (routeAreas.size() >= 128
            || routeAreas.values().stream().filter(f -> !f.isDone()).count() >= 4) return;
        routeAreas.put(cell, load);
      }
    }
    if (existing != null) {
      try {
        existing.get(6, TimeUnit.SECONDS);
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
      } catch (TimeoutException | ExecutionException ignored) {
        // The active request continues importing; the caller can use the saved catalog now.
      }
      return;
    }

    Duration ttl = Duration.ofMinutes(2);
    try {
      var places = new LinkedHashMap<String, CatalogPlace>();
      boolean complete = true;
      for (int type : List.of(12, 14)) {
        try {
          var body =
              tourBody(
                  "locationBasedList2",
                  "arrange=E&numOfRows=30&pageNo=1&radius=5000&mapX="
                      + lng
                      + "&mapY="
                      + lat
                      + "&contentTypeId="
                      + type,
                  Duration.ofMillis(2500));
          if (body.path("totalCount").asInt(-1) == 0) continue;
          var items = body.path("items").path("item");
          if (!items.isArray() || items.isEmpty()) {
            complete = false;
            continue;
          }
          for (var item : items) {
            if (item.path("contenttypeid").asInt(-1) != type) continue;
            var row = tourPlace(item, type, 0);
            if (row != null && Geo.meters(lat, lng, row.latitude(), row.longitude()) <= 5200)
              places.put(row.externalId(), row);
          }
        } catch (IOException | tools.jackson.core.JacksonException failure) {
          complete = false;
        }
      }
      if (!places.isEmpty()) catalog.importPlaces(List.copyOf(places.values()), false);
      if (complete) ttl = Duration.ofHours(6);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    } finally {
      load.complete(Instant.now().plus(ttl));
    }
  }

  private static CatalogPlace tourPlace(JsonNode item, int type, long zoneId) {
    String id = item.path("contentid").asString("").strip();
    String name = plain(item, "title");
    String address = (plain(item, "addr1") + " " + plain(item, "addr2")).strip();
    String updated = item.path("modifiedtime").asString("");
    if (id.isEmpty()
        || id.length() > 50
        || name.isEmpty()
        || name.length() > 100
        || address.length() > 490
        || updated.length() > 20) return null;
    return new CatalogPlace(
        "TOUR",
        id,
        zoneId,
        name,
        address,
        item.path("mapy").asDouble(0),
        item.path("mapx").asDouble(0),
        type == 12 ? "관광지" : "문화시설",
        "",
        updated,
        image(item, "firstimage"),
        image(item, "firstimage2"));
  }

  private static String plain(JsonNode item, String field) {
    String raw = item.path(field).asString("");
    return HtmlUtils.htmlUnescape(raw.replaceAll("(?i)<br\\s*/?>", "\n").replaceAll("<[^>]+>", ""))
        .strip();
  }

  private static final Pattern WEB_LINK = Pattern.compile("(?i)https?://[^\\s<>\\\"']+");

  private static String image(JsonNode row, String field) {
    if (!"Type1".equals(row.path("cpyrhtDivCd").asString(""))) return null;
    try {
      var uri = URI.create(row.path(field).asString(""));
      if ("tong.visitkorea.or.kr".equalsIgnoreCase(uri.getHost())
          && ("https".equals(uri.getScheme()) || "http".equals(uri.getScheme()))) {
        return "https://tong.visitkorea.or.kr"
            + uri.getRawPath()
            + (uri.getRawQuery() == null ? "" : "?" + uri.getRawQuery());
      }
    } catch (IllegalArgumentException ignored) {
    }
    return null;
  }

  public PublicPlace.Detail detail(PublicPlace place) {
    boolean tour = !place.type().equals("PARK");
    String source = tour ? "한국관광공사 TourAPI" : "안산시 · 전국도시공원정보표준데이터";
    String cover = place.image() != null ? place.image() : place.thumbnail();
    var fallback = new PublicPlace.Detail(place, null, null, null, null, null,
        cover == null ? List.of() : List.of(cover),
        cover == null ? source : source + " · 사진 공공누리 제1유형");
    if (!tour || key.isEmpty() || !"SYNCED".equals(status.get("state"))) return fallback;
    var cached = details.get(place.contentId());
    if (cached != null) return cached;
    String query = "contentId=" + URLEncoder.encode(place.contentId(), StandardCharsets.UTF_8);
    try {
      var common = tourBody("detailCommon2", query).path("items").path("item").path(0);
      if (!place.contentId().equals(common.path("contentid").asString(""))) return fallback;
      var intro =
          tourBody("detailIntro2", query + "&contentTypeId=" + place.type())
              .path("items")
              .path("item")
              .path(0);
      var imgs =
          tourBody("detailImage2", query + "&imageYN=Y&numOfRows=10").path("items").path("item");
      var links = new LinkedHashSet<String>();
      links.add(image(common, "firstimage"));
      links.add(cover);
      for (var row : imgs) links.add(image(row, "originimgurl"));
      links.remove(null);
      var home = WEB_LINK.matcher(HtmlUtils.htmlUnescape(common.path("homepage").asString("")));
      String tel = plain(common, "tel");
      boolean culture = place.type().equals("14");
      var result =
          new PublicPlace.Detail(
              place,
              plain(common, "overview"),
              tel.isBlank() ? plain(intro, culture ? "infocenterculture" : "infocenter") : tel,
              home.find() ? home.group() : null,
              plain(intro, culture ? "usetimeculture" : "usetime"),
              plain(intro, culture ? "restdateculture" : "restdate"),
              List.copyOf(links),
              links.isEmpty() ? source : source + " · 사진 공공누리 제1유형");
      details.put(place.contentId(), result);
      return result;
    } catch (InterruptedException ex) {
      Thread.currentThread().interrupt();
    } catch (IOException | tools.jackson.core.JacksonException ex) {
      // Render the saved public place even if an optional provider detail request fails.
    }
    return fallback;
  }

  private void fetchArea(int district, int type, Map<String, CatalogPlace> out)
      throws IOException, InterruptedException {
    int seen = 0;
    for (int page = 1; ; page++) {
      JsonNode body =
          tourBody(
              "areaBasedList2",
              "arrange=A&numOfRows=100&lDongRegnCd=41&lDongSignguCd="
                  + district
                  + "&contentTypeId="
                  + type
                  + "&pageNo="
                  + page);
      int total = body.path("totalCount").asInt(-1);
      if (total < 0) throw new CatalogResponseException("MISSING_COUNT");
      if (total == 0 && page == 1) return;
      var items = body.path("items").path("item");
      if (!items.isArray() || items.size() == 0)
        throw new CatalogResponseException("INCOMPLETE_PAGE");
      for (JsonNode item : items) {
        String address = item.path("addr1").asString("");
        int zone =
            switch (district) {
              case 271 -> 2;
              case 273 -> 3;
              default -> address.contains("상록구") ? 2 : address.contains("단원구") ? 3 : 0;
            };
        if (zone == 0) continue;
        var row = tourPlace(item, type, zone);
        if (row == null) throw new CatalogResponseException("MISSING_PLACE");
        out.put(row.externalId(), row);
      }
      seen += items.size();
      if (seen >= total) return;
    }
  }
}
