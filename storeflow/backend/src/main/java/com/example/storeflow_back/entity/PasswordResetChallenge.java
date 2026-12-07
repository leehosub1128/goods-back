package com.example.storeflow_back.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "password_reset_challenge", indexes = @Index(name = "password_reset_member_created", columnList = "member_id,created_at"))
public class PasswordResetChallenge {
    @Id
    @Column(length = 36)
    private String id;
    @Column(name = "member_id", nullable = false)
    private Long memberId;
    @Column(nullable = false, length = 255)
    private String email;
    @Column(name = "code_hash", nullable = false, length = 255)
    private String codeHash;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;
    @Column(nullable = false)
    private int attempts;
    @Column(nullable = false)
    private boolean consumed;

    public PasswordResetChallenge(String id, Long memberId, String email, String codeHash, Instant now) {
        this.id = id;
        this.memberId = memberId;
        this.email = email;
        this.codeHash = codeHash;
        this.createdAt = now;
        this.expiresAt = now.plusSeconds(600);
    }

    public boolean isUsable(Instant now) {
        return !consumed && attempts < 5 && now.isBefore(expiresAt);
    }

    public void failAttempt() { attempts++; }
    public void consume() { consumed = true; }
}
