package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.PasswordResetCodeRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.PasswordResetVerifyRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.PasswordResetVerifyResponse;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.ProviderType;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailVerificationService {

    private static final Duration CODE_EXPIRE_TIME = Duration.ofMinutes(10);
    private static final Duration RESET_TOKEN_EXPIRE_TIME = Duration.ofMinutes(10);

    private final MemberRepository memberRepository;
    private final JavaMailSender mailSender;
    private final SecureRandom secureRandom = new SecureRandom();
    private final Map<String, VerificationCode> verificationCodes = new ConcurrentHashMap<>();
    private final Map<String, ResetToken> resetTokens = new ConcurrentHashMap<>();

    @Value("${app.mail.from:${spring.mail.username:no-reply@goodspang.local}}")
    private String mailFrom;

    public void sendVerificationCode(PasswordResetCodeRequest request) {
        Member member = findLocalMember(request.getProviderId(), request.getEmail());
        String code = generateCode();
        String key = key(member.getProviderId(), member.getEmail());

        Instant now = Instant.now();
        verificationCodes.entrySet().removeIf(entry -> !entry.getValue().expireAt().isAfter(now));
        resetTokens.entrySet().removeIf(entry -> !entry.getValue().expireAt().isAfter(now));
        VerificationCode issued = new VerificationCode(code, now.plus(CODE_EXPIRE_TIME), 0);
        synchronized (verificationCodes) {
            VerificationCode previous = verificationCodes.get(key);
            if (previous != null && previous.expireAt().minus(CODE_EXPIRE_TIME).plusSeconds(60).isAfter(now)) {
                throw new IllegalArgumentException("인증번호는 1분 후 다시 요청해주세요.");
            }
            if (verificationCodes.size() >= 10000 || resetTokens.size() >= 10000) {
                throw new IllegalArgumentException("요청이 많습니다. 잠시 후 다시 시도해주세요.");
            }
            verificationCodes.put(key, issued);
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(mailFrom);
        message.setTo(member.getEmail());
        message.setSubject("[GoodsPang] 비밀번호 재설정 인증번호");
        message.setText("""
                GoodsPang 비밀번호 재설정 인증번호입니다.

                인증번호: %s

                유효시간은 10분입니다.
                본인이 요청하지 않았다면 이 메일을 무시해주세요.
                """.formatted(code));

        try {
            mailSender.send(message);
        } catch (MailException e) {
            verificationCodes.remove(key, issued);
            log.warn("Password reset mail delivery failed");
            throw new IllegalArgumentException("인증 메일 전송에 실패했습니다. 잠시 후 다시 시도해주세요.");
        }
    }

    public PasswordResetVerifyResponse checkVerificationCode(PasswordResetVerifyRequest request) {
        Member member = findLocalMember(request.getProviderId(), request.getEmail());
        String key = key(member.getProviderId(), member.getEmail());
        synchronized (verificationCodes) {
        VerificationCode savedCode = verificationCodes.get(key);

        if (savedCode == null || !savedCode.expireAt().isAfter(Instant.now())) {
            verificationCodes.remove(key);
            throw new IllegalArgumentException("인증번호가 만료되었습니다. 다시 요청해주세요.");
        }

        if (savedCode.attempts() >= 5) {
            throw new IllegalArgumentException("인증 시도 횟수를 초과했습니다. 인증번호를 다시 요청해주세요.");
        }

        if (!savedCode.code().equals(request.getCode())) {
            verificationCodes.put(key, new VerificationCode(savedCode.code(), savedCode.expireAt(), savedCode.attempts() + 1));
            throw new IllegalArgumentException("인증번호가 일치하지 않습니다.");
        }

        verificationCodes.remove(key);

        String resetToken = UUID.randomUUID().toString();
        resetTokens.put(resetToken, new ResetToken(key, Instant.now().plus(RESET_TOKEN_EXPIRE_TIME)));

        return PasswordResetVerifyResponse.builder()
                .resetToken(resetToken)
                .expiresInSeconds(RESET_TOKEN_EXPIRE_TIME.toSeconds())
                .build();
        }
    }

    public void validateResetToken(String providerId, String email, String resetToken) {
        ResetToken token = resetTokens.remove(resetToken);

        if (token == null || token.expireAt().isBefore(Instant.now())) {
            throw new IllegalArgumentException("이메일 인증이 만료되었습니다. 다시 인증해주세요.");
        }

        if (!token.key().equals(key(providerId, email))) {
            throw new IllegalArgumentException("이메일 인증 정보가 일치하지 않습니다.");
        }
    }

    private Member findLocalMember(String providerId, String email) {
        Member member = memberRepository.findByProviderTypeAndProviderId(ProviderType.LOCAL, providerId)
                .orElseThrow(() -> new IllegalArgumentException("일치하는 회원을 찾을 수 없습니다."));

        if (!member.getEmail().equalsIgnoreCase(email)) {
            throw new IllegalArgumentException("이메일이 일치하지 않습니다.");
        }

        return member;
    }

    private String generateCode() {
        return String.format("%06d", secureRandom.nextInt(1_000_000));
    }

    private String key(String providerId, String email) {
        return providerId.trim() + ":" + email.trim().toLowerCase();
    }

    private record VerificationCode(String code, Instant expireAt, int attempts) {
    }

    private record ResetToken(String key, Instant expireAt) {
    }
}
