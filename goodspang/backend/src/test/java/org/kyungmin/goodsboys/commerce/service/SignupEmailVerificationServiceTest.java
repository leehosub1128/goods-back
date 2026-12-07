package org.kyungmin.goodsboys.commerce.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.util.ReflectionTestUtils;
import java.time.Clock;
import java.time.Instant;
import java.util.regex.Pattern;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class SignupEmailVerificationServiceTest {
    JavaMailSender sender;
    MemberRepository members;
    SignupEmailVerificationService service;
    Instant now;
    String code;
    @BeforeEach void setup() {
        sender = mock(JavaMailSender.class);
        members = mock(MemberRepository.class);
        Clock clock = mock(Clock.class);
        now = Instant.parse("2026-11-05T00:00:00Z");
        when(clock.instant()).thenAnswer(invocation -> now);
        service = new SignupEmailVerificationService(sender, members, clock);
        ReflectionTestUtils.setField(service, "from", "no-reply@example.com");
        doAnswer(invocation -> {
            var message = invocation.getArgument(0, SimpleMailMessage.class);
            var matcher = Pattern.compile("\\d{6}").matcher(message.getText());
            assertTrue(matcher.find());
            code = matcher.group();
            return null;
        }).when(sender).send(any(SimpleMailMessage.class));
    }

    @Test void proofIsEmailBoundAndSingleUse() {
        service.send("User@Example.com");
        String proof = service.verify("user@example.com", code);
        assertThrows(IllegalArgumentException.class, () -> service.consume("other@example.com", proof));
        service.consume(" USER@example.com ", proof);
        assertThrows(IllegalArgumentException.class, () -> service.consume("user@example.com", proof));
        assertThrows(IllegalArgumentException.class, () -> service.verify("user@example.com", code));
    }
    @Test void fiveWrongCodesBlockEvenTheCorrectCode() {
        service.send("user@example.com");
        String wrong = code.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) assertThrows(IllegalArgumentException.class, () -> service.verify("user@example.com", wrong));
        assertThrows(IllegalArgumentException.class, () -> service.verify("user@example.com", code));
    }
    @Test void codeAndProofExpire() {
        service.send("user@example.com");
        now = now.plusSeconds(600);
        assertThrows(IllegalArgumentException.class, () -> service.verify("user@example.com", code));
        service.send("user@example.com");
        String proof = service.verify("user@example.com", code);
        now = now.plusSeconds(600);
        assertThrows(IllegalArgumentException.class, () -> service.consume("user@example.com", proof));
    }
    @Test void resendHasCooldownAndInvalidatesPreviousProof() {
        service.send("user@example.com");
        String proof = service.verify("user@example.com", code);
        assertThrows(IllegalArgumentException.class, () -> service.send("user@example.com"));
        now = now.plusSeconds(60);
        service.send("user@example.com");
        assertThrows(IllegalArgumentException.class, () -> service.consume("user@example.com", proof));
    }
    @Test void mailFailureCannotBeVerifiedAndExistingEmailCannotRequestCode() {
        doThrow(new MailSendException("offline")).when(sender).send(any(SimpleMailMessage.class));
        assertThrows(IllegalArgumentException.class, () -> service.send("user@example.com"));
        assertThrows(IllegalArgumentException.class, () -> service.verify("user@example.com", "000000"));
        when(members.existsByEmailIgnoreCase("taken@example.com")).thenReturn(true);
        assertThrows(IllegalArgumentException.class, () -> service.send("taken@example.com"));
    }
}
