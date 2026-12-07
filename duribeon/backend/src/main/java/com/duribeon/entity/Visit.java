package com.duribeon.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "visits")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Visit {
  @Embeddable
  public record Key(UUID memberId, Long spotId) implements java.io.Serializable {}

  @EmbeddedId private Key id;

  @MapsId("memberId")
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "member_id", nullable = false)
  private Member member;

  @MapsId("spotId")
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "spot_id", nullable = false)
  private Spot spot;

  @Column(nullable = false, insertable = false, updatable = false)
  private OffsetDateTime visitedAt;

  public Visit(Member member, Spot spot) {
    this.id = new Key(member.getId(), spot.getId());
    this.member = member;
    this.spot = spot;
  }
}
