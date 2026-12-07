package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.AccountRecoveryDto.*;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.PasswordResetChallenge;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.PasswordResetChallengeRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.UUID;

@Service
public class AccountRecoveryService {
    private final MemberRepository members;
    private final PasswordResetChallengeRepository challenges;
    private final PasswordEncoder encoder;
    private final VerificationMailService mail;
    private final SecureRandom random = new SecureRandom();

    public AccountRecoveryService(MemberRepository members, PasswordResetChallengeRepository challenges,
                                  PasswordEncoder encoder, VerificationMailService mail) {
        this.members = members;
        this.challenges = challenges;
        this.encoder = encoder;
        this.mail = mail;
    }

    @Transactional(readOnly = true)
    public FindIdResponse findId(FindIdRequest request) {
        Member member = members.findByEmailIgnoreCase(request.email().trim())
                .filter(value -> matches(value, request.name(), request.email()))
                .orElseThrow(() -> new IllegalArgumentException("입력한 이름과 이메일에 일치하는 계정을 찾을 수 없습니다."));
        if (member.getLoginId().startsWith("social_")) {
            throw new IllegalArgumentException("소셜 로그인으로 가입한 계정입니다. Google 또는 카카오로 로그인해 주세요.");
        }
        return new FindIdResponse(member.getLoginId());
    }

    @Transactional
    public SendCodeResponse sendCode(SendCodeRequest request) {
        String verificationId = UUID.randomUUID().toString();
        SendCodeResponse response = new SendCodeResponse(verificationId, 600);
        Member found = members.findByLoginId(request.loginId().trim()).orElse(null);
        if (found == null) return response;
        // Both sending and resetting lock the member before the challenge to serialize
        // resends and prevent concurrent reuse without reversing the lock order.
        Member member = members.lockById(found.getMemberId()).orElse(null);
        if (member == null || !matches(member, request.name(), request.email())
                || member.getLoginId().startsWith("social_")) return response;
        Instant now = Instant.now();
        challenges.findFirstByMemberIdOrderByCreatedAtDesc(member.getMemberId()).ifPresent(previous -> {
            if (now.isBefore(previous.getCreatedAt().plusSeconds(60))) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "인증번호는 1분 후 다시 요청해 주세요.");
            }
        });
        String code = String.format(java.util.Locale.ROOT, "%06d", random.nextInt(1_000_000));
        mail.sendCode(member.getEmail(), code, "비밀번호 재설정");
        challenges.deleteByMemberId(member.getMemberId());
        challenges.save(new PasswordResetChallenge(verificationId, member.getMemberId(), member.getEmail(), encoder.encode(code), now));
        return response;
    }

    @Transactional(noRollbackFor = InvalidRecoveryCodeException.class)
    public void resetPassword(ResetPasswordRequest request) {
        // BCrypt accepts at most 72 bytes, which differs from character count for Korean.
        if (request.newPassword().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("비밀번호는 UTF-8 기준 72바이트 이내로 입력해 주세요.");
        }
        // Read only the owner ID before locking, so a waiting transaction cannot retain
        // an entity snapshot from before another request consumed the same challenge.
        Long memberId = challenges.findMemberId(request.verificationId()).orElseThrow(InvalidRecoveryCodeException::new);
        Member member = members.lockById(memberId).orElseThrow(InvalidRecoveryCodeException::new);
        PasswordResetChallenge challenge = challenges.lockById(request.verificationId()).orElseThrow(InvalidRecoveryCodeException::new);
        if (!challenge.isUsable(Instant.now()) || member.isDeleted() || !member.getEmail().equalsIgnoreCase(challenge.getEmail())) {
            throw new InvalidRecoveryCodeException();
        }
        if (!encoder.matches(request.code(), challenge.getCodeHash())) {
            challenge.failAttempt();
            throw new InvalidRecoveryCodeException();
        }
        member.updatePassword(encoder.encode(request.newPassword()));
        challenge.consume();
    }

    private boolean matches(Member member, String name, String email) {
        return !member.isDeleted() && member.getName().equals(name.trim()) && member.getEmail().equalsIgnoreCase(email.trim());
    }

    public static class InvalidRecoveryCodeException extends IllegalArgumentException {
        public InvalidRecoveryCodeException() { super("인증번호가 올바르지 않거나 만료되었습니다. 인증번호를 다시 요청해 주세요."); }
    }
}
