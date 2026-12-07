package com.duribeon.controller;

import com.duribeon.common.Access;
import com.duribeon.common.Geo;
import com.duribeon.dto.PublicPlace;
import com.duribeon.repository.PlaceCatalogRepository;
import com.duribeon.service.PlaceCatalogService;
import java.util.Comparator;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequiredArgsConstructor
public class PublicPlaceController {
  private final PlaceCatalogRepository catalog;
  private final PlaceCatalogService service;

  @GetMapping("/places/nearby")
  List<PublicPlace> nearby(
      @RequestParam double lat,
      @RequestParam double lng,
      @RequestParam(defaultValue = "1500") int radius) {
    if (!Double.isFinite(lat)
        || !Double.isFinite(lng)
        || Math.abs(lat) > 90
        || Math.abs(lng) > 180
        || radius < 1
        || radius > 20000)
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "좌표 또는 검색 반경을 확인해 주세요.");
    double band = Math.toDegrees(radius / 6371000.0);
    return catalog.inLatitudeRange(lat - band, lat + band).stream()
        .map(p -> p.withDistance(Math.round(Geo.meters(lat, lng, p.latitude(), p.longitude()))))
        .filter(p -> p.distanceM() <= radius)
        .sorted(Comparator.comparing(PublicPlace::distanceM).thenComparing(PublicPlace::spotId))
        .toList();
  }

  @GetMapping("/places/{contentId}")
  PublicPlace.Detail detail(@PathVariable String contentId) {
    return service.detail(catalog.publicPlace(contentId).orElseThrow(Access::missing));
  }

  @GetMapping("/spots/{id}/public-place")
  ResponseEntity<PublicPlace.Detail> forSpot(@PathVariable long id) {
    return catalog
        .publicForSpot(id)
        .map(service::detail)
        .map(ResponseEntity::ok)
        .orElseGet(() -> ResponseEntity.noContent().build());
  }

  @GetMapping("/places/missions")
  List<PublicPlace.Mission> missions(@RequestParam double lat, @RequestParam double lng) {
    return nearby(lat, lng, 1500).stream()
        .limit(3)
        .map(
            p ->
                new PublicPlace.Mission(
                    "visit-" + p.contentId(),
                    p.title() + " 탐험",
                    "장소에 들러 오늘 본 장면을 한 줄로 남겨요.",
                    "장소 탐험 도장",
                    p,
                    List.of(
                        new PublicPlace.Step("visit", "장소 방문하기"),
                        new PublicPlace.Step("now", "지금 본 장면 남기기"))))
        .toList();
  }
}
