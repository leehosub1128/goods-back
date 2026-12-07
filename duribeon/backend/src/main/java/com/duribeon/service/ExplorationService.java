package com.duribeon.service;

import static com.duribeon.common.Access.user;

import com.duribeon.common.Access;
import com.duribeon.dto.ResidentSpotRequest;
import com.duribeon.dto.ResolvedSpotResponse;
import com.duribeon.dto.SpotDetailResponse;
import com.duribeon.dto.SpotResponse;
import com.duribeon.dto.ZoneResponse;
import com.duribeon.entity.Spot;
import com.duribeon.repository.DiscoveryRepository;
import com.duribeon.repository.ExplorationRepository;
import com.duribeon.repository.SpotRepository;
import com.duribeon.repository.VisitRepository;
import com.duribeon.repository.ZoneRepository;
import java.security.Principal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ExplorationService {
  private final ExplorationRepository exploration;
  private final SpotRepository spots;
  private final VisitRepository visits;
  private final ZoneRepository zones;
  private final DiscoveryRepository discoveries;
  private final MissionService missions;
  private final com.duribeon.repository.PlaceCatalogRepository catalog;

  @Transactional
  public ResolvedSpotResponse resolve(ResidentSpotRequest input) {
    zones.findFirstByOrderByIdAsc().orElseThrow(Access::missing);
    var zone = zones.findById(input.zoneId()).orElseThrow(Access::missing);
    double latitude = input.latitude(), longitude = input.longitude();
    double band = Math.toDegrees(30.0 / 6371000);
    Spot nearest = null;
    double best = Double.POSITIVE_INFINITY;
    for (var candidate : spots.findByLatitudeBetweenOrderById(latitude - band, latitude + band)) {
      double meters =
          com.duribeon.common.Geo.meters(
              latitude, longitude, candidate.getLatitude(), candidate.getLongitude());
      if (meters <= 30 && meters < best) {
        nearest = candidate;
        best = meters;
      }
    }
    if (nearest != null) return new ResolvedSpotResponse(nearest.getId(), false);
    Spot added = spots.save(new Spot(zone, input.name().strip(), "", latitude, longitude));
    return new ResolvedSpotResponse(added.getId(), true);
  }

  public List<SpotResponse> spots(Principal p) {
    return exploration.spots(user(p));
  }

  public SpotDetailResponse spot(Principal p, long id) {
    SpotResponse spot = exploration.spot(user(p), id);
    return new SpotDetailResponse(
        spot,
        discoveries.publicRecords(id, user(p)),
        missions.missions(spot.zoneId()),
        catalog.sources(id));
  }

  @Transactional
  public void visit(Principal p, long id) {
    Spot spot = spots.lockById(id).orElseThrow(Access::missing);
    visits.record(user(p), spot);
  }

  public List<ZoneResponse> zones() {
    return zones.findAllByOrderById().stream()
        .map(
            zone -> {
              var counts = exploration.counts(zone.getId());
              return new ZoneResponse(
                  zone.getId(),
                  zone.getName(),
                  counts,
                  counts.isEmpty() ? "아직 기록이 적은 곳" : "주민이 남긴 발견");
            })
        .toList();
  }
}
