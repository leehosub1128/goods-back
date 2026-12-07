package com.duribeon.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "discoveries")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Discovery {
  @Id private UUID id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "member_id", nullable = false)
  private Member member;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "spot_id", nullable = false)
  private Spot spot;

  private byte[] photo;

  @Column(length = 150)
  private String cloudId;

  @Column(length = 30)
  private String aiType;

  @Column(length = 300)
  private String aiDescription;

  @Column(length = 30)
  private String category;

  @Column(length = 300)
  private String story;

  private String withWhom;
  private String why;
  private String observedKind;
  private LocalDate observedOn;
  private boolean confirmed;

  @Column(name = "is_public")
  private boolean published;

  private boolean hidden;

  @Column(nullable = false, insertable = false, updatable = false)
  private OffsetDateTime createdAt;

  public Discovery(
      UUID id,
      Member member,
      Spot spot,
      byte[] photo,
      String observedKind,
      String aiType,
      String aiDescription) {
    this.id = id;
    this.member = member;
    this.spot = spot;
    this.photo = photo;
    this.observedKind = observedKind;
    this.aiType = aiType;
    this.aiDescription = aiDescription;
  }
}
