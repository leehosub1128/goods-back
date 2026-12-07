package com.duribeon;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.duribeon.dto.*;
import com.duribeon.service.*;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
class SocialLoginTest {
  @Autowired SocialLoginService social;
  @Autowired AuthService auth;
  @Autowired com.duribeon.service.AccountEmailService emails;
  @MockitoBean com.duribeon.service.AccountMailer mailer;
  @MockitoBean SocialProvider provider;

  private SocialLoginService.Exchange authenticate(String p, String sub) {
    when(provider.base()).thenReturn("https://test.invalid");
    when(provider.subject(p, "valid")).thenReturn(sub);
    var start = social.start(p, "manual");
    String state = start.url().split("state=")[1];
    var browser = social.open(p, state);
    assertThrows(ResponseStatusException.class, () -> social.open(p, state));
    assertThrows(
        ResponseStatusException.class, () -> social.callback(p, state, start.verifier(), "valid"));
    var success = social.callback(p, state, browser.cookie(), "valid");
    assertThrows(
        ResponseStatusException.class, () -> social.callback(p, state, browser.cookie(), "valid"));
    assertThrows(
        ResponseStatusException.class, () -> social.exchange(success.ticket(), browser.cookie()));
    var result = social.exchange(success.ticket(), start.verifier());
    assertThrows(
        ResponseStatusException.class, () -> social.exchange(success.ticket(), start.verifier()));
    return result;
  }

  @Test
  void newMemberAndSecondProviderShareOneAccountOnlyAfterProof() {
    String id = UUID.randomUUID().toString(), email = id + "@example.com", pwd = "testing-password";
    var first = authenticate("google", "google-" + id);
    assertNull(first.tokens());
    assertNotNull(first.registration());
    emails.signupCode(email);
    var body = org.mockito.ArgumentCaptor.forClass(String.class);
    verify(mailer).send(eq(email), eq("두리번 회원가입 인증번호"), body.capture());
    var match = java.util.regex.Pattern.compile("[0-9]{6}").matcher(body.getValue());
    assertTrue(match.find());
    String proof = emails.verifySignup(new AccountEmail.Verify(email, match.group())).token();
    var created =
        auth.signup(
            new SignupRequest(
                id, "테스트회원", email, pwd, "테스트별명", true, first.registration(), "01000000000", proof));
    assertNotNull(created.refreshToken());
    assertThrows(
        ResponseStatusException.class,
        () -> auth.login(new LoginRequest(id, null, pwd, first.registration())));
    assertNotNull(authenticate("google", "google-" + id).tokens());
    var other = authenticate("kakao", "kakao-" + id);
    assertNotNull(other.registration());
    assertThrows(
        ResponseStatusException.class,
        () -> auth.login(new LoginRequest(id, null, "wrong-password", other.registration())));
    assertNotNull(auth.login(new LoginRequest(id, null, pwd, other.registration())).accessToken());
    assertNotNull(authenticate("kakao", "kakao-" + id).tokens());
  }

  @Test
  void cancellationConsumesBrowserStateAndForeignReturnIsRejected() {
    assertThrows(
        ResponseStatusException.class,
        () -> social.start("google", "https://example.com/oauth-return"));
    var start = social.start("google", "manual");
    String state = start.url().split("state=")[1];
    var browser = social.open("google", state);
    assertNull(social.callback("google", state, browser.cookie(), null).ticket());
    assertThrows(
        ResponseStatusException.class,
        () -> social.callback("google", state, browser.cookie(), "late"));
  }
}
