package org.kyungmin.goodsboys.commerce.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Check;

import java.time.LocalDateTime;

@Entity
@Getter
@Table(
        name = "designer_follow",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_designer_follow_follower_following", columnNames = {"follower_member_id", "following_member_id"})
        }
)
@Check(constraints = "follower_member_id <> following_member_id")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DesignerFollow {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "designer_follow_id")
    private Long designerFollowId;

    @ManyToOne
    @JoinColumn(name = "follower_member_id", nullable = false)
    private Member followerMember;

    @ManyToOne
    @JoinColumn(name = "following_member_id", nullable = false)
    private Member followingMember;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "last_checked_at")
    private LocalDateTime lastCheckedAt;

    public LocalDateTime notificationSince() {
        return lastCheckedAt == null || lastCheckedAt.isBefore(createdAt) ? createdAt : lastCheckedAt;
    }

    @Builder
    public DesignerFollow(Member followerMember, Member followingMember) {
        this.followerMember = followerMember;
        this.followingMember = followingMember;
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}
