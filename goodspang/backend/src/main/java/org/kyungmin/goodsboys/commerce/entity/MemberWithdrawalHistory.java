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
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "member_withdrawal_history")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MemberWithdrawalHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "withdrawal_history_id")
    private Long withdrawalHistoryId;

    @ManyToOne
    @JoinColumn(name = "member_id", nullable = false)
    private Member member;

    @Column(columnDefinition = "TEXT")
    private String reason;

    @Column(name = "withdrawn_at", nullable = false, updatable = false)
    private LocalDateTime withdrawnAt;

    @ManyToOne
    @JoinColumn(name = "processed_by_admin_id")
    private Member processedByAdmin;

    @Column(columnDefinition = "TEXT")
    private String memo;

    @Builder
    public MemberWithdrawalHistory(Member member, String reason, Member processedByAdmin, String memo) {
        this.member = member;
        this.reason = reason;
        this.processedByAdmin = processedByAdmin;
        this.memo = memo;
    }

    @PrePersist
    protected void onCreate() {
        this.withdrawnAt = LocalDateTime.now();
    }
}
