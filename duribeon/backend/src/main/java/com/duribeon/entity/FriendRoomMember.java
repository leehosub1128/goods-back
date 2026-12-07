package com.duribeon.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;

@Entity
@Table(
    name = "friend_room_members",
    uniqueConstraints = @UniqueConstraint(columnNames = {"room_id", "member_id"}))
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class FriendRoomMember {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "room_id")
  private FriendRoom room;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "member_id")
  private Member member;

  @Column(nullable = false)
  private OffsetDateTime joinedAt;

  public FriendRoomMember(FriendRoom room, Member member, OffsetDateTime now) {
    this.room = room;
    this.member = member;
    this.joinedAt = now;
  }
}
