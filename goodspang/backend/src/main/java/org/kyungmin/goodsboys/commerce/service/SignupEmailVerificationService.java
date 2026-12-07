package org.kyungmin.goodsboys.commerce.service;

import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class SignupEmailVerificationService {
    private final JavaMailSender mailSender;
    private final MemberRepository members;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();
    // shortcut: single-instance challenges; use shared storage before running multiple backend instances.
    private final Map<String, Challenge> challenges = new HashMap<>();
    private final Map<String, Proof> proofs = new HashMap<>();
    @Value("${app.mail.from:no-reply@goodspang.local}")
    private String from;

    @Autowired
    public SignupEmailVerificationService(JavaMailSender mailSender, MemberRepository members) {
        this(mailSender, members, Clock.systemUTC());
    }

    SignupEmailVerificationService(JavaMailSender mailSender, MemberRepository members, Clock clock) {
        this.mailSender = mailSender;
        this.members = members;
        this.clock = clock;
    }

    public void send(String address) {
        String email = normalize(address);
        if (members.existsByEmailIgnoreCase(email)) throw new IllegalArgumentException("이미 사용 중인 이메일입니다.");
        Challenge challenge;
        synchronized (this) {
            Instant now = clock.instant();
            challenges.values().removeIf(c -> !c.expiresAt.isAfter(now));
            proofs.values().removeIf(p -> !p.expiresAt.isAfter(now));
            Challenge old = challenges.get(email);
            if (old != null && old.sentAt.plusSeconds(60).isAfter(now)) {
                throw new IllegalArgumentException("인증번호 재발송은 60초 후 가능합니다.");
            }
            if (challenges.size() >= 10000 || proofs.size() >= 10000) {
                throw new IllegalArgumentException("인증 요청이 많습니다. 잠시 후 다시 시도해주세요.");
            }
            challenge = new Challenge(String.format(Locale.ROOT, "%06d", random.nextInt(1000000)), now);
            challenges.put(email, challenge);
            proofs.values().removeIf(p -> p.email.equals(email));
        }
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject("[GoodsPang] 회원가입 이메일 인증번호");
        message.setText("회원가입 인증번호: " + challenge.code + "\n10분 이내에 입력해주세요. 본인이 요청하지 않았다면 무시해주세요.");
        try {
            mailSender.send(message);
        } catch (MailException ex) {
            synchronized (this) { challenges.remove(email, challenge); }
            throw new IllegalArgumentException("인증 메일을 보내지 못했습니다. 잠시 후 다시 시도해주세요.");
        }
    }

    public synchronized String verify(String address, String code) {
        String email = normalize(address);
        Challenge c = challenges.get(email);
        if (c == null || !c.expiresAt.isAfter(clock.instant()) || c.used) {
            throw new IllegalArgumentException("인증번호가 만료되었거나 사용되었습니다. 다시 요청해주세요.");
        }
        if (c.attempts >= 5) throw new IllegalArgumentException("인증번호 입력 횟수를 초과했습니다. 다시 요청해주세요.");
        c.attempts++;
        if (!c.code.equals(code)) throw new IllegalArgumentException("인증번호가 일치하지 않습니다.");
        c.used = true;
        String token = UUID.randomUUID().toString();
        proofs.put(token, new Proof(email, clock.instant().plusSeconds(600)));
        return token;
    }

    public synchronized void consume(String address, String token) {
        Proof proof = proofs.get(token);
        if (proof == null || !proof.expiresAt.isAfter(clock.instant()) || !proof.email.equals(normalize(address))) {
            throw new IllegalArgumentException("이메일 인증이 필요하거나 만료되었습니다. 다시 인증해주세요.");
        }
        proofs.remove(token);
    }

    private static String normalize(String email) {
        if (email == null || email.isBlank()) throw new IllegalArgumentException("이메일을 입력해주세요.");
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private static final class Challenge {
        final String code;
        final Instant sentAt;
        final Instant expiresAt;
        int attempts;
        boolean used;
        Challenge(String code, Instant now) {
            this.code = code;
            this.sentAt = now;
            this.expiresAt = now.plusSeconds(600);
        }
    }
    private record Proof(String email, Instant expiresAt) {}
}
