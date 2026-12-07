package com.duribeon.service;

import static org.springframework.http.HttpStatus.BAD_REQUEST;

import com.duribeon.common.Access;
import com.duribeon.common.Categories;
import com.duribeon.dto.IdResponse;
import com.duribeon.dto.MissionRequest;
import com.duribeon.dto.SpotRequest;
import com.duribeon.entity.Mission;
import com.duribeon.entity.Spot;
import com.duribeon.entity.Zone;
import com.duribeon.repository.DiscoveryRepository;
import com.duribeon.repository.MissionRepository;
import com.duribeon.repository.MissionRequirementRepository;
import com.duribeon.repository.SpotRepository;
import com.duribeon.repository.ZoneRepository;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
@RequiredArgsConstructor
public class AdminService {
  private final ZoneRepository zones;
  private final SpotRepository spots;
  private final MissionRepository missions;
  private final MissionRequirementRepository requirements;
  private final DiscoveryRepository discoveries;

  private Zone zone(long id) {
    return zones.findById(id).orElseThrow(Access::missing);
  }

  public IdResponse createSpot(SpotRequest in) {
    Spot spot =
        new Spot(zone(in.zoneId()), in.name(), in.description(), in.latitude(), in.longitude());
    return new IdResponse(spots.save(spot).getId());
  }

  public void updateSpot(long id, SpotRequest in) {
    Zone zone = zone(in.zoneId());
    Spot spot = spots.lockById(id).orElseThrow(Access::missing);
    spot.relocate(zone, in.name(), in.description(), in.latitude(), in.longitude());
  }

  public IdResponse createMission(MissionRequest in) {
    Mission mission = missions.save(new Mission(zone(in.zoneId()), in.title()));
    replaceTargets(mission, in);
    return new IdResponse(mission.getId());
  }

  public void updateMission(long id, MissionRequest in) {
    Zone zone = zone(in.zoneId());
    Mission mission = missions.lockById(id).orElseThrow(Access::missing);
    mission.revise(zone, in.title());
    replaceTargets(mission, in);
  }

  private void replaceTargets(Mission mission, MissionRequest in) {
    if (!Categories.TYPES.containsAll(in.requirements().keySet()))
      throw new ResponseStatusException(BAD_REQUEST, "알 수 없는 수집 유형입니다.");
    requirements.replace(mission, in.requirements());
  }

  public void moderate(UUID id, boolean hidden) {
    if (discoveries.moderate(id, hidden) == 0) throw Access.missing();
  }
}
