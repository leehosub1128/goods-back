package com.duribeon.repository;

import com.duribeon.entity.Member;
import com.duribeon.entity.Spot;
import com.duribeon.entity.Visit;
import jakarta.persistence.EntityManager;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public class VisitRepository {
  private final EntityManager em;

  VisitRepository(EntityManager em) {
    this.em = em;
  }

  public void record(UUID memberId, Spot lockedSpot) {
    Visit.Key key = new Visit.Key(memberId, lockedSpot.getId());
    if (em.find(Visit.class, key) == null)
      em.persist(new Visit(em.getReference(Member.class, memberId), lockedSpot));
  }
}
