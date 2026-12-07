package com.example.storeflow_back.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "workforce_request")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class WorkforceRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "request_id")
    private Long requestId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "store_id", nullable = false, updatable = false)
    private Store store;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false, updatable = false)
    private Member member;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private WorkforceRequestType type;

    @Column(name = "requested_date", nullable = false)
    private LocalDate requestedDate;

    @Column(nullable = false, length = 500)
    private String details;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private WorkforceRequestStatus status;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "decided_by")
    private Member decidedBy;

    @Column(name = "decided_at")
    private LocalDateTime decidedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Builder
    public WorkforceRequest(
            Store store,
            Member member,
            WorkforceRequestType type,
            LocalDate requestedDate,
            String details
    ) {
        this.store = store;
        this.member = member;
        this.type = type;
        this.requestedDate = requestedDate;
        this.details = details;
        this.status = WorkforceRequestStatus.PENDING;
    }

    public void decide(WorkforceRequestStatus status, Member owner) {
        if (this.status != WorkforceRequestStatus.PENDING || status == WorkforceRequestStatus.PENDING) {
            throw new IllegalArgumentException("처리할 수 없는 요청 상태입니다.");
        }
        this.status = status;
        this.decidedBy = owner;
        this.decidedAt = LocalDateTime.now(java.time.ZoneId.of("Asia/Seoul"));
    }
}
