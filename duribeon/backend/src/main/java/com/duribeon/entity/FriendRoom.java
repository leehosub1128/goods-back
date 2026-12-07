package com.duribeon.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "friend_rooms")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class FriendRoom {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, length = 30)
  private String name;

  @Column(nullable = false, unique = true, length = 6)
  private String inviteCode;

  @Column(nullable = false)
  private OffsetDateTime updatedAt;

  public void membershipChanged(OffsetDateTime now) {
    updatedAt = now;
  }
}
