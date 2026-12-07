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

import java.time.LocalDateTime;
import java.time.ZoneId;

@Entity
@Getter
@Table(name = "attendance")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Attendance {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "attendance_id")
    private Long attendanceId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "store_id", nullable = false, updatable = false)
    private Store store;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false, updatable = false)
    private Member member;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private AttendanceType type;

    @Column(nullable = false)
    private LocalDateTime recordedAt;

    @Column(name = "event_day", nullable = false)
    private java.time.LocalDate eventDay;

    @Column(length = 255)
    private String memo;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Builder
    public Attendance(Store store, Member member, AttendanceType type, LocalDateTime recordedAt, String memo) {
        this.store = store;
        this.member = member;
        this.type = type;
        this.recordedAt = recordedAt == null ? LocalDateTime.now(ZoneId.of("Asia/Seoul")) : recordedAt;
        this.eventDay = this.recordedAt.toLocalDate();
        this.memo = memo;
    }

    public void update(AttendanceType type, LocalDateTime recordedAt, String memo) {
        this.type = type;
        this.recordedAt = recordedAt == null ? this.recordedAt : recordedAt;
        this.eventDay = this.recordedAt.toLocalDate();
        this.memo = memo;
    }
}
