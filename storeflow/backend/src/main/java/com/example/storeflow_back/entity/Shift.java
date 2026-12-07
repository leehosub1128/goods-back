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
import jakarta.persistence.Version;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Entity
@Getter
@Table(name = "shift")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Shift {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "shift_id")
    private Long shiftId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "store_id", nullable = false, updatable = false)
    private Store store;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false, updatable = false)
    private Member member;

    @Column(name = "work_date", nullable = false)
    private LocalDate workDate;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ShiftStatus status;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "substitute_member_id")
    private Member substituteMember;

    @Column(name = "substitute_note", length = 200)
    private String substituteNote;

    @Version
    @Column(nullable = false)
    private Long version;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Builder
    public Shift(Store store, Member member, LocalDate workDate, LocalTime startTime, LocalTime endTime) {
        this.store = store;
        this.member = member;
        this.workDate = workDate;
        this.startTime = startTime;
        this.endTime = endTime;
        this.status = ShiftStatus.SCHEDULED;
    }

    public void requestSubstitute(String note) {
        if (status != ShiftStatus.SCHEDULED) {
            throw new IllegalArgumentException("이미 대타를 구하고 있거나 배정된 근무입니다.");
        }
        this.status = ShiftStatus.SUBSTITUTE_NEEDED;
        this.substituteNote = note;
    }

    public void cancelSubstituteRequest() {
        if (status != ShiftStatus.SUBSTITUTE_NEEDED) {
            throw new IllegalArgumentException("대타 요청 중인 근무가 아닙니다.");
        }
        this.status = ShiftStatus.SCHEDULED;
        this.substituteNote = null;
    }

    public void assignSubstitute(Member substitute) {
        if (status != ShiftStatus.SUBSTITUTE_NEEDED) {
            throw new IllegalArgumentException("대타를 구하고 있는 근무가 아닙니다.");
        }
        this.status = ShiftStatus.SUBSTITUTE_ASSIGNED;
        this.substituteMember = substitute;
    }

    public void clearSubstitute() {
        if (status != ShiftStatus.SUBSTITUTE_ASSIGNED) {
            throw new IllegalArgumentException("배정된 대타가 없습니다.");
        }
        this.status = ShiftStatus.SUBSTITUTE_NEEDED;
        this.substituteMember = null;
    }
}
