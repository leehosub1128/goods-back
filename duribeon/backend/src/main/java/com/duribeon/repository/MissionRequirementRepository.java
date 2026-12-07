package com.duribeon.repository;

import com.duribeon.dto.MissionResponse.Requirement;
import com.duribeon.entity.Mission;
import com.duribeon.entity.MissionRequirement;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Repository;

@Repository
public class MissionRequirementRepository {
  private final EntityManager em;

  MissionRequirementRepository(EntityManager em) {
    this.em = em;
  }

  public void replace(Mission mission, Map<String, Integer> targets) {
    em.createQuery("delete from MissionRequirement r where r.mission.id=:id")
        .setParameter("id", mission.getId())
        .executeUpdate();
    targets.forEach(
        (category, target) -> em.persist(new MissionRequirement(mission, category, target)));
  }

  public List<Requirement> progress(long missionId, long zoneId) {
    return em.createQuery(
            """
select r.id.category, r.target, (select count(d) from Discovery d where d.spot.zone.id=:zoneId
    and d.category=r.id.category and d.confirmed and d.published and not d.hidden)
from MissionRequirement r where r.mission.id=:missionId order by r.id.category
""",
            Requirement.class)
        .setParameter("missionId", missionId)
        .setParameter("zoneId", zoneId)
        .getResultList();
  }
}
