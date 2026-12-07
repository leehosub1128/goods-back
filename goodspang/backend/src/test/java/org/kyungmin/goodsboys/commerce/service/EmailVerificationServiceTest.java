package org.kyungmin.goodsboys.commerce.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.dto.MemberDto;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.ProviderType;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.util.ReflectionTestUtils;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class EmailVerificationServiceTest {
    JavaMailSender sender = mock(JavaMailSender.class);
    MemberRepository members = mock(MemberRepository.class);
    EmailVerificationService service = new EmailVerificationService(members, sender);
    MemberDto.PasswordResetCodeRequest request = new MemberDto.PasswordResetCodeRequest();
    MemberDto.PasswordResetVerifyRequest verification = new MemberDto.PasswordResetVerifyRequest();
    String code;

    @BeforeEach void setup() {
        var member = Member.builder().providerId("tester").email("test@example.com").build();
        when(members.findByProviderTypeAndProviderId(ProviderType.LOCAL, "tester")).thenReturn(java.util.Optional.of(member));
        for (Object value : new Object[]{request, verification}) {
            ReflectionTestUtils.setField(value, "providerId", "tester");
            ReflectionTestUtils.setField(value, "email", "test@example.com");
        }
        ReflectionTestUtils.setField(service, "mailFrom", "noreply@example.com");
        doAnswer(invocation -> {
            var message = invocation.getArgument(0, SimpleMailMessage.class);
            var match = java.util.regex.Pattern.compile("\\d{6}").matcher(message.getText());
            assertTrue(match.find());
            code = match.group();
            return null;
        }).when(sender).send(any(SimpleMailMessage.class));
    }

    @Test void fiveFailuresInvalidateCodeAndResendIsThrottled() {
        service.sendVerificationCode(request);
        assertThrows(IllegalArgumentException.class, () -> service.sendVerificationCode(request));
        ReflectionTestUtils.setField(verification, "code", code.equals("000000") ? "111111" : "000000");
        for (int i = 0; i < 5; i++) assertThrows(IllegalArgumentException.class, () -> service.checkVerificationCode(verification));
        ReflectionTestUtils.setField(verification, "code", code);
        assertThrows(IllegalArgumentException.class, () -> service.checkVerificationCode(verification));
    }

    @Test void successfulCodeIsSingleUse() {
        service.sendVerificationCode(request);
        ReflectionTestUtils.setField(verification, "code", code);
        assertNotNull(service.checkVerificationCode(verification).getResetToken());
        assertThrows(IllegalArgumentException.class, () -> service.checkVerificationCode(verification));
    }

    @Test void mailFailureIsReportedAndCodeIsInvalidated() {
        doThrow(new MailSendException("unavailable")).when(sender).send(any(SimpleMailMessage.class));
        assertThrows(IllegalArgumentException.class, () -> service.sendVerificationCode(request));
        ReflectionTestUtils.setField(verification, "code", "000000");
        assertThrows(IllegalArgumentException.class, () -> service.checkVerificationCode(verification));
    }
}
