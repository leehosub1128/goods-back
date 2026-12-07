package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.AccountRecoveryDto.SendCodeResponse;
import com.example.storeflow_back.dto.SignupEmailVerificationDto.ConfirmRequest;
import com.example.storeflow_back.entity.SignupEmailVerification;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.SignupEmailVerificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class SignupEmailVerificationService {
    private final SignupEmailVerificationRepository verifications;
    private final MemberRepository members;
    private final PasswordEncoder encoder;
    private final VerificationMailService mail;
    private final SecureRandom random = new SecureRandom();

    @Transactional
    public SendCodeResponse sendCode(String inputEmail) {
        String email = normalize(inputEmail);
        if (members.findByEmailIgnoreCase(email).isPresent()) {
            throw new IllegalArgumentException("이미 가입된 이메일입니다. 로그인 또는 계정 찾기를 이용해 주세요.");
        }
        Instant now = Instant.now();
        SignupEmailVerification existing = verifications.lockByEmail(email).orElse(null);
        if (existing != null && now.isBefore(existing.getCreatedAt().plusSeconds(60))) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "인증번호는 1분 후 다시 요청해 주세요.");
        }
        String id = UUID.randomUUID().toString();
        String code = String.format(Locale.ROOT, "%06d", random.nextInt(1_000_000));
        if (existing == null) existing = new SignupEmailVerification(email, id, encoder.encode(code), now);
        else existing.renew(id, encoder.encode(code), now);
        try {
            // A unique email row serializes first requests too. A concurrent insert
            // must lose before sending another message, rather than after SMTP succeeds.
            verifications.saveAndFlush(existing);
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "인증 요청이 처리 중입니다. 잠시 후 다시 시도해 주세요.");
        }
        mail.sendCode(email, code, "회원가입");
        return new SendCodeResponse(id, 600);
    }

    @Transactional(noRollbackFor = InvalidSignupCodeException.class)
    public void confirm(ConfirmRequest request) {
        SignupEmailVerification verification = verifications.lockByEmail(normalize(request.email()))
                .orElseThrow(InvalidSignupCodeException::new);
        if (!verification.isUsable(request.verificationId(), Instant.now())) throw new InvalidSignupCodeException();
        if (!encoder.matches(request.code(), verification.getCodeHash())) {
            verification.failAttempt();
            throw new InvalidSignupCodeException();
        }
        verification.verify();
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void consumeVerified(String email, String verificationId) {
        SignupEmailVerification verification = verifications.lockByEmail(normalize(email))
                .orElseThrow(InvalidSignupCodeException::new);
        if (!verification.isUsable(verificationId, Instant.now()) || !verification.isVerified()) {
            throw new InvalidSignupCodeException();
        }
        verification.consume();
    }

    private String normalize(String email) { return email.trim().toLowerCase(Locale.ROOT); }

    public static class InvalidSignupCodeException extends IllegalArgumentException {
        public InvalidSignupCodeException() { super("이메일 인증이 필요하거나 만료되었습니다. 인증번호를 확인하거나 다시 요청해 주세요."); }
    }
}
