package com.duribeon.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.Getter;

@Entity
@Table(name = "members")
@Getter
public class Member {
  protected Member() {}

  public Member(
      UUID id,
      String email,
      String loginId,
      String realName,
      String nickname,
      String passwordHash,
      String phoneNumber,
      String termsVersion) {
    this.id = id;
    this.email = email;
    this.loginId = loginId;
    this.realName = realName;
    this.nickname = nickname;
    this.passwordHash = passwordHash;
    this.phoneNumber = phoneNumber;
    this.termsVersion = termsVersion;
  }

  @Id private UUID id;
  private String email;

  @Column(length = 40, unique = true)
  private String loginId;

  @Column(length = 80)
  private String realName;

  @Column(length = 15)
  private String phoneNumber;

  private String nickname;
  private String passwordHash;
  private String termsVersion;

  @jakarta.persistence.Column(nullable = false, insertable = false, updatable = false)
  private java.time.OffsetDateTime agreedAt;

  private boolean admin;
}
