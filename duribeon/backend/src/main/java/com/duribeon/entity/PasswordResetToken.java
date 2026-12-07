package com.duribeon.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "reset_tokens")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PasswordResetToken {
  @Id private UUID memberId;

  @MapsId
  @OneToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "member_id")
  private Member member;

  @Column(length = 64, unique = true, nullable = false)
  private String tokenHash;

  private OffsetDateTime issuedAt;
  private OffsetDateTime expiresAt;

  public PasswordResetToken(Member member) {
    this.member = member;
    this.memberId = member.getId();
  }

  public void issue(String hash, OffsetDateTime now, OffsetDateTime expires) {
    this.tokenHash = hash;
    this.issuedAt = now;
    this.expiresAt = expires;
  }
}
