package com.example.storeflow_back.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "signup_email_verification")
public class SignupEmailVerification {
    @Id
    @Column(length = 255)
    private String email;
    @Column(name = "verification_id", nullable = false, unique = true, length = 36)
    private String verificationId;
    @Column(name = "code_hash", nullable = false, length = 255)
    private String codeHash;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;
    @Column(nullable = false)
    private int attempts;
    @Column(nullable = false)
    private boolean verified;
    @Column(nullable = false)
    private boolean consumed;

    public SignupEmailVerification(String email, String verificationId, String codeHash, Instant now) {
        this.email = email;
        renew(verificationId, codeHash, now);
    }

    public void renew(String verificationId, String codeHash, Instant now) {
        this.verificationId = verificationId;
        this.codeHash = codeHash;
        this.createdAt = now;
        this.expiresAt = now.plusSeconds(600);
        this.attempts = 0;
        this.verified = false;
        this.consumed = false;
    }

    public boolean isUsable(String id, Instant now) {
        return verificationId.equals(id) && !consumed && attempts < 5 && now.isBefore(expiresAt);
    }
    public void failAttempt() { attempts++; }
    public void verify() { verified = true; }
    public void consume() { consumed = true; }
}
