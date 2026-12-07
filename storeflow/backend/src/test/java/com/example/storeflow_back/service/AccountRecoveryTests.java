package com.example.storeflow_back.service;

import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.PasswordResetChallengeRepository;
import com.example.storeflow_back.repository.SignupEmailVerificationRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:h2:mem:account-recovery;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE",
        "spring.datasource.username=sa", "spring.datasource.password=test-only", "spring.config.import=",
        "spring.jpa.hibernate.ddl-auto=create-drop", "spring.jpa.show-sql=false", "spring.flyway.enabled=false",
        "spring.mail.username=noreply@example.test", "webpush.vapid.private-key=test-only-unused-key",
        "jwt.secret=recovery-test-only-secret-at-least-thirty-two-bytes"
})
class AccountRecoveryTests {
    @LocalServerPort int port;
    @Autowired MemberRepository members;
    @Autowired PasswordResetChallengeRepository challenges;
    @Autowired SignupEmailVerificationRepository signupVerifications;
    @Autowired PasswordEncoder encoder;
    @MockitoBean JavaMailSender mailer;
    private final HttpClient client = HttpClient.newHttpClient();
    private Member member;

    @BeforeEach
    void createAccount() {
        reset(mailer);
        String suffix = UUID.randomUUID().toString();
        member = members.saveAndFlush(Member.builder().loginId("user_" + suffix).name("Test User")
                .email(suffix + "@example.test").password(encoder.encode("old-password"))
                .role(MemberRole.STAFF).build());
    }

    @Test
    void findsOnlyAnActiveMatchingLocalAccount() throws Exception {
        var result = post("/member/find-id", identity(false));
        assertThat(result.statusCode()).isEqualTo(200);
        assertThat((String) JsonPath.read(result.body(), "$.data.loginId")).isEqualTo(member.getLoginId());
        assertThat(post("/member/find-id", identity(false).replace("Test User", "Wrong Name")).statusCode()).isEqualTo(400);
        member.delete(); members.saveAndFlush(member);
        assertThat(post("/member/find-id", identity(false)).statusCode()).isEqualTo(400);
    }

    @Test
    void verifiesAnEmailCodeResetsPasswordAndRejectsReuse() throws Exception {
        var challenge = send();
        assertThat(challenges.findById(challenge.id()).orElseThrow().getCodeHash()).isNotEqualTo(challenge.code());
        assertThat(post("/member/password-reset/confirm", confirmation(challenge, challenge.code())).statusCode()).isEqualTo(200);
        Member updated = members.findById(member.getMemberId()).orElseThrow();
        assertThat(encoder.matches("new-password", updated.getPassword())).isTrue();
        assertThat(encoder.matches("old-password", updated.getPassword())).isFalse();
        assertThat(post("/member/password-reset/confirm", confirmation(challenge, challenge.code())).statusCode()).isEqualTo(400);
        assertThat(post("/member/login", "{\"loginId\":\"" + member.getLoginId() + "\",\"password\":\"new-password\"}").statusCode()).isEqualTo(200);
        assertThat(post("/member/login", "{\"loginId\":\"" + member.getLoginId() + "\",\"password\":\"old-password\"}").statusCode()).isEqualTo(400);
    }

    @Test
    void wrongAttemptsPersistAcrossFailedRequestsAndLockTheCode() throws Exception {
        var challenge = send();
        String wrong = challenge.code().equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) {
            assertThat(post("/member/password-reset/confirm", confirmation(challenge, wrong)).statusCode()).isEqualTo(400);
        }
        assertThat(challenges.findById(challenge.id()).orElseThrow().getAttempts()).isEqualTo(5);
        assertThat(post("/member/password-reset/confirm", confirmation(challenge, challenge.code())).statusCode()).isEqualTo(400);
        assertThat(encoder.matches("old-password", members.findById(member.getMemberId()).orElseThrow().getPassword())).isTrue();
    }

    @Test
    void rejectsExpiredCodesAndCodesForChangedOrDeletedAccounts() throws Exception {
        var challenge = send();
        var saved = challenges.findById(challenge.id()).orElseThrow();
        ReflectionTestUtils.setField(saved, "expiresAt", Instant.now().minusSeconds(1));
        challenges.saveAndFlush(saved);
        assertThat(post("/member/password-reset/confirm", confirmation(challenge, challenge.code())).statusCode()).isEqualTo(400);
        ReflectionTestUtils.setField(saved, "expiresAt", Instant.now().plusSeconds(600));
        challenges.saveAndFlush(saved);
        member.updateProfile("changed-" + member.getEmail(), member.getName()); members.saveAndFlush(member);
        assertThat(post("/member/password-reset/confirm", confirmation(challenge, challenge.code())).statusCode()).isEqualTo(400);
        member.delete(); members.saveAndFlush(member);
        assertThat(post("/member/password-reset/confirm", confirmation(challenge, challenge.code())).statusCode()).isEqualTo(400);
    }

    @Test
    void throttlesResendsAndInvalidatesThePreviousChallenge() throws Exception {
        var old = send();
        assertThat(post("/member/password-reset/code", identity(true)).statusCode()).isEqualTo(429);
        verify(mailer, times(1)).send(any(SimpleMailMessage.class));
        var saved = challenges.findById(old.id()).orElseThrow();
        ReflectionTestUtils.setField(saved, "createdAt", Instant.now().minusSeconds(61));
        challenges.saveAndFlush(saved);
        clearInvocations(mailer);
        var replacement = send();
        assertThat(replacement.id()).isNotEqualTo(old.id());
        assertThat(post("/member/password-reset/confirm", confirmation(old, old.code())).statusCode()).isEqualTo(400);
        assertThat(post("/member/password-reset/confirm", confirmation(replacement, replacement.code())).statusCode()).isEqualTo(200);
    }

    @Test
    void mismatchedAndSocialAccountsDoNotSendMailOrReceiveUsableChallenges() throws Exception {
        var result = post("/member/password-reset/code", identity(true).replace("Test User", "Wrong Name"));
        assertThat(result.statusCode()).isEqualTo(200);
        assertThat(challenges.existsById(JsonPath.read(result.body(), "$.data.verificationId"))).isFalse();
        verifyNoInteractions(mailer);
        Member social = members.saveAndFlush(Member.builder().loginId("social_" + UUID.randomUUID()).name("Social User")
                .email(UUID.randomUUID() + "@example.test").password(encoder.encode("random-password")).build());
        String socialIdentity = "{\"name\":\"Social User\",\"email\":\"" + social.getEmail() + "\"}";
        assertThat(post("/member/find-id", socialIdentity).statusCode()).isEqualTo(400);
        assertThat(post("/member/password-reset/code", socialIdentity.replace("{", "{\"loginId\":\"" + social.getLoginId() + "\",")).statusCode()).isEqualTo(200);
        verifyNoInteractions(mailer);
    }

    @Test
    void malformedRequestsCannotChangePasswordAndProtectedRoutesStayProtected() throws Exception {
        assertThat(post("/member/find-id", "{\"name\":\"Test User\",\"email\":\"invalid\"}").statusCode()).isEqualTo(400);
        var challenge = send();
        assertThat(post("/member/password-reset/confirm", confirmation(challenge, challenge.code()).replace("new-password", "short")).statusCode()).isEqualTo(400);
        var protectedResponse = client.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/member/me")).GET().build(), HttpResponse.BodyHandlers.ofString());
        assertThat(protectedResponse.statusCode()).isEqualTo(401);
    }

    @Test
    void concurrentCodeReuseCanOnlyChangeThePasswordOnce() throws Exception {
        var challenge = send();
        var start = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var one = pool.submit(() -> { start.await(); return post("/member/password-reset/confirm", confirmation(challenge, challenge.code())).statusCode(); });
            var two = pool.submit(() -> { start.await(); return post("/member/password-reset/confirm", confirmation(challenge, challenge.code())).statusCode(); });
            start.countDown();
            assertThat(java.util.List.of(one.get(), two.get())).containsExactlyInAnyOrder(200, 400);
        }
    }

    @Test
    void signupCannotBypassEmailVerificationEvenWithAKnownChallengeId() throws Exception {
        String email = UUID.randomUUID() + "@example.test";
        assertThat(post("/member/signup", signupBody(email, null, MemberRole.STAFF)).statusCode()).isEqualTo(400);
        var verification = sendSignup(email);
        assertThat(post("/member/signup", signupBody(email, verification.id(), MemberRole.STAFF)).statusCode()).isEqualTo(400);
        assertThat(members.findByEmailIgnoreCase(email)).isEmpty();
    }

    @ParameterizedTest
    @EnumSource(MemberRole.class)
    void verifiedEmailCanSignUpOnceAsEitherRole(MemberRole role) throws Exception {
        String email = UUID.randomUUID() + "@example.test";
        var verification = sendSignup(email);
        assertThat(confirmSignup(email, verification, verification.code()).statusCode()).isEqualTo(200);
        assertThat(post("/member/signup", signupBody(email, verification.id(), role)).statusCode()).isEqualTo(201);
        assertThat(members.findByEmailIgnoreCase(email).orElseThrow().getRole()).isEqualTo(role);
        assertThat(signupVerifications.findById(email).orElseThrow().isConsumed()).isTrue();
        assertThat(post("/member/signup", signupBody(email, verification.id(), role)).statusCode()).isEqualTo(400);
        assertThat(post("/member/signup/email/code", "{\"email\":\"" + email + "\"}").statusCode()).isEqualTo(400);
    }

    @Test
    void signupCodesAreBoundToEmailAndFailedAttemptsPersist() throws Exception {
        String email = UUID.randomUUID() + "@example.test";
        var verification = sendSignup(email);
        String wrong = verification.code().equals("000000") ? "111111" : "000000";
        assertThat(confirmSignup("different-" + email, verification, verification.code()).statusCode()).isEqualTo(400);
        for (int attempt = 0; attempt < 5; attempt++) {
            assertThat(confirmSignup(email, verification, wrong).statusCode()).isEqualTo(400);
        }
        assertThat(signupVerifications.findById(email).orElseThrow().getAttempts()).isEqualTo(5);
        assertThat(confirmSignup(email, verification, verification.code()).statusCode()).isEqualTo(400);
        assertThat(post("/member/signup", signupBody(email, verification.id(), MemberRole.STAFF)).statusCode()).isEqualTo(400);
    }

    @Test
    void resendingSignupCodeInvalidatesVerificationAndOldCodeAndEnforcesExpiry() throws Exception {
        String email = UUID.randomUUID() + "@example.test";
        var old = sendSignup(email);
        assertThat(confirmSignup(email, old, old.code()).statusCode()).isEqualTo(200);
        assertThat(post("/member/signup/email/code", "{\"email\":\"" + email + "\"}").statusCode()).isEqualTo(429);
        var saved = signupVerifications.findById(email).orElseThrow();
        ReflectionTestUtils.setField(saved, "createdAt", Instant.now().minusSeconds(61));
        signupVerifications.saveAndFlush(saved);
        clearInvocations(mailer);
        var replacement = sendSignup(email);
        assertThat(confirmSignup(email, old, old.code()).statusCode()).isEqualTo(400);
        assertThat(post("/member/signup", signupBody(email, old.id(), MemberRole.STAFF)).statusCode()).isEqualTo(400);
        assertThat(confirmSignup(email, replacement, replacement.code()).statusCode()).isEqualTo(200);
        saved = signupVerifications.findById(email).orElseThrow();
        ReflectionTestUtils.setField(saved, "expiresAt", Instant.now().minusSeconds(1));
        signupVerifications.saveAndFlush(saved);
        assertThat(post("/member/signup", signupBody(email, replacement.id(), MemberRole.STAFF)).statusCode()).isEqualTo(400);
    }

    @Test
    void failedMailDeliveryNeverVerifiesOrPersistsAnUnusableSignupChallenge() throws Exception {
        String email = UUID.randomUUID() + "@example.test";
        doThrow(new org.springframework.mail.MailSendException("sensitive SMTP diagnostic"))
                .when(mailer).send(any(SimpleMailMessage.class));
        var result = post("/member/signup/email/code", "{\"email\":\"" + email + "\"}");
        assertThat(result.statusCode()).isEqualTo(503);
        assertThat(result.body()).doesNotContain("sensitive SMTP diagnostic");
        assertThat(signupVerifications.findById(email)).isEmpty();
    }

    @Test
    void verifiedSignupProofCannotBeConsumedConcurrently() throws Exception {
        String email = UUID.randomUUID() + "@example.test";
        var verification = sendSignup(email);
        assertThat(confirmSignup(email, verification, verification.code()).statusCode()).isEqualTo(200);
        var start = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var one = pool.submit(() -> { start.await(); return post("/member/signup", signupBody(email, verification.id(), MemberRole.OWNER)).statusCode(); });
            var two = pool.submit(() -> { start.await(); return post("/member/signup", signupBody(email, verification.id(), MemberRole.STAFF)).statusCode(); });
            start.countDown();
            assertThat(java.util.List.of(one.get(), two.get())).containsExactlyInAnyOrder(201, 400);
        }
    }

    private Challenge sendSignup(String email) throws Exception {
        var response = post("/member/signup/email/code", "{\"email\":\"" + email + "\"}");
        assertThat(response.statusCode()).isEqualTo(200);
        var message = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailer).send(message.capture());
        assertThat(message.getValue().getTo()).containsExactly(email);
        var matcher = Pattern.compile("\\b[0-9]{6}\\b").matcher(message.getValue().getText());
        assertThat(matcher.find()).isTrue();
        return new Challenge(JsonPath.read(response.body(), "$.data.verificationId"), matcher.group());
    }
    private HttpResponse<String> confirmSignup(String email, Challenge challenge, String code) throws Exception {
        return post("/member/signup/email/confirm", "{\"email\":\"" + email + "\",\"verificationId\":\"" + challenge.id() + "\",\"code\":\"" + code + "\"}");
    }
    private String signupBody(String email, String verificationId, MemberRole role) {
        return "{\"loginId\":\"new_" + UUID.randomUUID() + "\",\"password\":\"new-password\",\"name\":\"New User\",\"email\":\"" + email
                + "\",\"role\":\"" + role + "\"" + (verificationId == null ? "" : ",\"emailVerificationId\":\"" + verificationId + "\"") + "}";
    }

    private Challenge send() throws Exception {
        var response = post("/member/password-reset/code", identity(true));
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).doesNotContain("\"code\"");
        var message = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailer).send(message.capture());
        assertThat(message.getValue().getTo()).containsExactly(member.getEmail());
        var matcher = Pattern.compile("\\b[0-9]{6}\\b").matcher(message.getValue().getText());
        assertThat(matcher.find()).isTrue();
        return new Challenge(JsonPath.read(response.body(), "$.data.verificationId"), matcher.group());
    }

    private String identity(boolean includeLogin) {
        return "{" + (includeLogin ? "\"loginId\":\"" + member.getLoginId() + "\"," : "")
                + "\"name\":\"Test User\",\"email\":\"" + member.getEmail() + "\"}";
    }
    private String confirmation(Challenge challenge, String code) {
        return "{\"verificationId\":\"" + challenge.id() + "\",\"code\":\"" + code + "\",\"newPassword\":\"new-password\"}";
    }
    private HttpResponse<String> post(String path, String body) throws Exception {
        return client.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }
    private record Challenge(String id, String code) {}
}
