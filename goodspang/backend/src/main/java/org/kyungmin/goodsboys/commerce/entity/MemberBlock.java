package org.kyungmin.goodsboys.commerce.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Entity @Getter @NoArgsConstructor
@Table(name = "member_block", uniqueConstraints = @UniqueConstraint(columnNames = {"blocker_id", "blocked_id"}))
public class MemberBlock {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "blocker_id", nullable = false) private Long blockerId;
    @Column(name = "blocked_id", nullable = false) private Long blockedId;
    @Column(name = "created_at", nullable = false) private LocalDateTime createdAt;
    public MemberBlock(Long blocker, Long blocked) {
        blockerId = blocker; blockedId = blocked; createdAt = LocalDateTime.now();
    }
}
