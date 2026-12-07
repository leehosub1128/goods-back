package com.duribeon.service;

import com.duribeon.ai.AstraRouteRanker;
import com.duribeon.common.Geo;
import com.duribeon.dto.RouteRequest;
import com.duribeon.dto.RouteResponse;
import com.duribeon.dto.RouteResponse.Keyword;
import com.duribeon.dto.RouteResponse.Stop;
import com.duribeon.repository.RouteRepository;
import com.duribeon.repository.RouteRepository.Place;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class RouteService {
  private static final int METERS_PER_MINUTE = 70;
  private static final int MINUTES_PER_STOP = 3;
  private static final int MAX_STOPS = 4;
  private static final int MAX_CANDIDATES = 12;
  private final RouteRepository repository;
  private final PlaceCatalogService catalog;
  private final AstraRouteRanker ai;
  private final RouteAiBudget aiBudget = new RouteAiBudget();

  public RouteResponse recommend(UUID member, RouteRequest request) {
    var observations = repository.observations(member);
    var counts = new HashMap<String, Integer>();
    for (var observation : observations) {
      for (String keyword : RouteKeywords.extract(observation.category(), observation.story())) {
        counts.merge(keyword, 1, Integer::sum);
      }
    }
    var keywords =
        counts.entrySet().stream()
            .map(e -> new Keyword(e.getKey(), e.getValue()))
            .sorted(
                Comparator.comparingInt(Keyword::count).reversed().thenComparing(Keyword::keyword))
            .toList();

    var candidates = shortlist(request, keywords);
    if (candidates.size() < 2) {
      catalog.ensureRouteArea(request.lat(), request.lng());
      candidates = shortlist(request, keywords);
    }
    var aiOrder = List.<Long>of();
    if (Boolean.TRUE.equals(request.useAi()) && !counts.isEmpty() && candidates.size() > 1) {
      var input =
          candidates.stream()
              .map(
                  c ->
                      new AstraRouteRanker.RouteCandidate(
                          c.place.id(),
                          c.place.sourceTerms() == null ? "주민 등록 지점" : c.place.name(),
                          c.tags))
              .toList();
      if (aiBudget.tryStart(member, System.nanoTime())) {
        try {
          aiOrder = ai.rankRouteCandidates(counts, input);
        } finally {
          aiBudget.finish(member);
        }
      }
    }
    var best = new BestRoute();
    search(
        request.lat(),
        request.lng(),
        request.minutes(),
        candidates,
        aiOrder,
        new ArrayList<>(),
        0,
        0,
        0,
        best);
    String reason;
    if (best.stops.isEmpty()) reason = "선택한 시간 안에 방문할 수 있는 등록 장소가 아직 없어요.";
    else if (keywords.isEmpty()) reason = "첫 기록을 남길 수 있도록 출발지 주변의 탐험 지점을 이었어요.";
    else if (best.affinity == 0 && !aiOrder.isEmpty())
      reason = "내 관심 키워드와 등록된 장소 정보를 비교한 AI 추천 순위를 반영했어요.";
    else if (best.affinity == 0) reason = "관심 키워드와 일치하는 지점이 드물어 가까운 탐험 지점을 이었어요.";
    else {
      var matches = best.stops.stream().flatMap(stop -> stop.matchedKeywords().stream()).toList();
      var top = keywords.stream().map(Keyword::keyword).filter(matches::contains).limit(2).toList();
      reason = "내가 자주 기록한 " + String.join(" · ", top) + " 키워드를 만날 수 있는 코스예요.";
    }
    return new RouteResponse(
        keywords,
        observations.size(),
        best.stops,
        best.distance,
        minutesFor(best.distance, best.stops.size()),
        aiOrder.isEmpty() ? "RULE" : "AI",
        reason);
  }

  private record Candidate(
      Place place, List<String> tags, List<String> matches, long affinity, int fromStart) {}

  private List<Candidate> shortlist(RouteRequest request, List<Keyword> keywords) {
    int radius = (request.minutes() - MINUTES_PER_STOP) * METERS_PER_MINUTE;
    double lat = request.lat();
    double lng = request.lng();
    double angular = radius / 6371000.0;
    double latBand = Math.toDegrees(angular);
    double lngBand =
        Math.toDegrees(Math.asin(Math.min(1, Math.sin(angular) / Math.cos(Math.toRadians(lat)))));
    boolean allLongitudes = Math.abs(lat) + latBand >= 90 || Math.abs(lng) + lngBand >= 180;
    var rows =
        repository.nearby(
            lat - latBand,
            lat + latBand,
            allLongitudes ? -180 : lng - lngBand,
            allLongitudes ? 180 : lng + lngBand);
    var nearby = new ArrayList<Candidate>();
    for (Place p : rows) {
      int distance = legDistance(lat, lng, p);
      if (distance > radius) continue;
      String text =
          p.name() + " " + p.description() + " " + (p.sourceTerms() == null ? "" : p.sourceTerms());
      var tags = RouteKeywords.extract(p.publicCategories(), text);
      var matches = keywords.stream().filter(keyword -> tags.contains(keyword.keyword())).toList();
      nearby.add(
          new Candidate(
              p,
              tags.stream().sorted().toList(),
              matches.stream().map(Keyword::keyword).toList(),
              matches.stream().mapToLong(Keyword::count).sum(),
              distance));
    }
    var nearest =
        Comparator.comparingInt(Candidate::fromStart).thenComparingLong(c -> c.place.id());
    nearby.sort(Comparator.comparingLong(Candidate::affinity).reversed().thenComparing(nearest));
    // Keep two slots for nearby options so one faraway cluster cannot crowd out a short walk.
    var selected = new LinkedHashMap<Long, Candidate>();
    nearby.stream().limit(MAX_CANDIDATES - 2).forEach(c -> selected.put(c.place.id(), c));
    nearby.stream()
        .sorted(nearest)
        .filter(c -> !selected.containsKey(c.place.id()))
        .limit(2)
        .forEach(c -> selected.put(c.place.id(), c));
    return List.copyOf(selected.values());
  }

  private static int legDistance(double lat, double lng, Place p) {
    return (int) Math.ceil(Geo.meters(lat, lng, p.lat(), p.lng()));
  }

  private static int minutesFor(int distance, int stops) {
    return Math.ceilDiv(distance, METERS_PER_MINUTE) + stops * MINUTES_PER_STOP;
  }

  // Search at most 12 * 11 * 10 * 9 four-stop paths. Each leg starts at the previous stop.
  private static void search(
      double lat,
      double lng,
      int budget,
      List<Candidate> candidates,
      List<Long> aiOrder,
      List<Stop> stops,
      int distance,
      long affinity,
      int aiScore,
      BestRoute best) {
    if (stops.size() == MAX_STOPS) return;
    for (Candidate c : candidates) {
      var p = c.place;
      if (stops.stream().anyMatch(stop -> stop.spotId() == p.id())) continue;
      int leg = legDistance(lat, lng, p);
      int nextDistance = distance + leg;
      if (minutesFor(nextDistance, stops.size() + 1) > budget) continue;
      stops.add(new Stop(p.id(), p.name(), p.lat(), p.lng(), c.matches, leg));
      int rank = aiOrder.indexOf(p.id());
      int nextAiScore = aiScore + (rank < 0 ? 0 : aiOrder.size() - rank);
      long nextAffinity = affinity + c.affinity;
      best.consider(stops, nextDistance, nextAffinity, nextAiScore);
      search(
          p.lat(),
          p.lng(),
          budget,
          candidates,
          aiOrder,
          stops,
          nextDistance,
          nextAffinity,
          nextAiScore,
          best);
      stops.removeLast();
    }
  }

  private static class BestRoute {
    List<Stop> stops = List.of();
    int distance;
    long affinity;
    int aiScore;

    void consider(List<Stop> path, int meters, long matchScore, int modelScore) {
      if (matchScore != affinity) {
        if (matchScore < affinity) return;
      } else if (path.size() != stops.size()) {
        if (path.size() < stops.size()) return;
      } else if (modelScore != aiScore) {
        if (modelScore < aiScore) return;
      } else if (meters >= distance) return;
      stops = List.copyOf(path);
      distance = meters;
      affinity = matchScore;
      aiScore = modelScore;
    }
  }
}
