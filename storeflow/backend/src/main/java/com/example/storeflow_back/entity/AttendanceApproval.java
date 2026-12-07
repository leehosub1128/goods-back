package com.example.storeflow_back.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "attendance_approval", uniqueConstraints = @UniqueConstraint(columnNames = {
        "store_id", "member_id", "work_date"
}))
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AttendanceApproval {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "approval_id")
    private Long approvalId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "store_id", nullable = false, updatable = false)
    private Store store;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false, updatable = false)
    private Member member;

    @Column(name = "work_date", nullable = false, updatable = false)
    private LocalDate workDate;

    @Column(name = "approved_minutes", nullable = false, updatable = false)
    private int approvedMinutes;

    @Column(name = "wage_snapshot", nullable = false, updatable = false)
    private long wageSnapshot;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approved_by", nullable = false, updatable = false)
    private Member approvedBy;

    @CreationTimestamp
    @Column(name = "approved_at", nullable = false, updatable = false)
    private LocalDateTime approvedAt;

    @Builder
    public AttendanceApproval(
            Store store,
            Member member,
            LocalDate workDate,
            int approvedMinutes,
            long wageSnapshot,
            Member approvedBy
    ) {
        this.store = store;
        this.member = member;
        this.workDate = workDate;
        this.approvedMinutes = approvedMinutes;
        this.wageSnapshot = wageSnapshot;
        this.approvedBy = approvedBy;
    }
}
