package com.duribeon.service;

import static com.duribeon.common.Access.user;

import com.duribeon.ai.Gemini;
import com.duribeon.common.Access;
import com.duribeon.dto.MissionHintResponse;
import com.duribeon.dto.MissionResponse;
import com.duribeon.entity.Mission;
import com.duribeon.repository.DiscoveryRepository;
import com.duribeon.repository.MissionRepository;
import com.duribeon.repository.MissionRequirementRepository;
import java.security.Principal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class MissionService {
  private final MissionRepository missions;
  private final MissionRequirementRepository requirements;
  private final DiscoveryRepository discoveries;
  private final Gemini ai;

  public List<MissionResponse> missions(Long zoneId) {
    var rows =
        zoneId == null ? missions.findAllByOrderById() : missions.findByZoneIdOrderById(zoneId);
    return rows.stream().map(this::response).toList();
  }

  private MissionResponse response(Mission mission) {
    long zoneId = mission.getZone().getId();
    var rows = requirements.progress(mission.getId(), zoneId);
    int target = 0, progress = 0;
    for (var row : rows) {
      target += row.target();
      progress += (int) Math.min(row.target(), row.records());
    }
    return new MissionResponse(
        mission.getId(),
        zoneId,
        mission.getTitle(),
        rows,
        progress,
        target,
        target > 0 && progress == target);
  }

  public MissionHintResponse hint(long id, Principal p) {
    var mission = response(missions.findById(id).orElseThrow(Access::missing));
    var collected = discoveries.collectedTypes(user(p));
    String fallback = mission.title();
    if (mission.complete()) return new MissionHintResponse(id, "이 구역의 공동 미션을 완성했어요.", "RULE");
    var message =
        ai.shortText(
            "등록된 미션의 관찰 방법을 한국어 한 문장으로 JSON {hint}에 작성하세요. 지명이나 사실을 추측하지 마세요. 미션="
                + fallback
                + ", 유형별 현황="
                + mission.requirements()
                + ", 개인 수집 유형="
                + collected,
            "hint",
            180);
    return new MissionHintResponse(
        id, message.orElse(fallback), message.isPresent() ? "AI" : "RULE");
  }
}
