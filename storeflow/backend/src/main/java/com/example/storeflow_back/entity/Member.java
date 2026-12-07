package com.example.storeflow_back.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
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
@Table(name = "member")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Member {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "member_id")
    private Long memberId;

    @Column(name = "login_id", nullable = false, unique = true, length = 50)
    private String loginId;

    @Column(nullable = false, unique = true, length = 255)
    private String email;

    @Column(nullable = false, length = 255)
    private String password;

    @Column(nullable = false, length = 50)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private MemberRole role;

    @Column(name = "role_selection_required", nullable = false, columnDefinition = "boolean default false")
    private boolean roleSelectionRequired;

    @Column(nullable = false)
    private boolean deleted;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    public Member(String loginId, String email, String password, String name, MemberRole role) {
        this.loginId = loginId;
        this.email = email;
        this.password = password;
        this.name = name;
        this.role = role == null ? MemberRole.STAFF : role;
        this.deleted = false;
    }

    public void updateProfile(String email, String name) {
        this.email = email;
        this.name = name;
    }

    public void requireRoleSelection() {
        this.roleSelectionRequired = true;
    }

    public void selectInitialRole(MemberRole selectedRole) {
        if (!roleSelectionRequired) {
            if (role != selectedRole) throw new IllegalArgumentException("이미 역할을 선택한 계정입니다.");
            return;
        }
        this.role = java.util.Objects.requireNonNull(selectedRole);
        this.roleSelectionRequired = false;
    }

    public void updatePassword(String encodedPassword) {
        this.password = encodedPassword;
    }

    public void delete() {
        this.deleted = true;
    }
}
