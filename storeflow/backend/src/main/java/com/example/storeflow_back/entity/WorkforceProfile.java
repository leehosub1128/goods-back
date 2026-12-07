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

@Entity
@Getter
@Table(name = "workforce_profile", uniqueConstraints = @UniqueConstraint(columnNames = {"store_id", "member_id"}))
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class WorkforceProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "workforce_profile_id")
    private Long workforceProfileId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "store_id", nullable = false, updatable = false)
    private Store store;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false, updatable = false)
    private Member member;

    @Column(name = "hourly_wage", nullable = false)
    private long hourlyWage;

    @Builder
    public WorkforceProfile(Store store, Member member, long hourlyWage) {
        this.store = store;
        this.member = member;
        this.hourlyWage = hourlyWage;
    }

    public void changeHourlyWage(long hourlyWage) {
        this.hourlyWage = hourlyWage;
    }
}
