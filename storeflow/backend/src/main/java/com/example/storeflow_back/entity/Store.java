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
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Getter
@Table(name = "store")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Store {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "store_id")
    private Long storeId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_id", nullable = false)
    private Member owner;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(length = 255)
    private String address;

    @Column(length = 30)
    private String phone;

    @Column(name = "business_type", length = 50)
    private String businessType;

    @Column(name = "join_code", unique = true, length = 12)
    private String joinCode;

    @Column(nullable = false)
    private boolean deleted;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    public Store(Member owner, String name, String address, String phone, String businessType, String joinCode) {
        this.owner = owner;
        this.name = name;
        this.address = address;
        this.phone = phone;
        this.businessType = businessType;
        this.joinCode = joinCode;
        this.deleted = false;
    }

    public void update(String name, String address, String phone, String businessType) {
        this.name = name;
        this.address = address;
        this.phone = phone;
        this.businessType = businessType;
    }

    private Double attendanceLatitude;
    private Double attendanceLongitude;

    public void setAttendanceLocation(double latitude, double longitude) {
        this.attendanceLatitude = latitude;
        this.attendanceLongitude = longitude;
    }

    public void delete() {
        this.deleted = true;
    }

    public void rotateJoinCode(String code) {
        this.joinCode = code;
    }
}
