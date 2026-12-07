package com.duribeon.entity;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "mission_requirements")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MissionRequirement {
  @Embeddable
  public record Key(Long missionId, String category) implements java.io.Serializable {}

  @EmbeddedId private Key id;

  @MapsId("missionId")
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "mission_id", nullable = false)
  private Mission mission;

  private int target;

  public MissionRequirement(Mission mission, String category, int target) {
    this.id = new Key(mission.getId(), category);
    this.mission = mission;
    this.target = target;
  }
}
