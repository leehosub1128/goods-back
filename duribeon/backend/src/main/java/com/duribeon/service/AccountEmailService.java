package com.duribeon.service;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.springframework.http.HttpStatus.*;

import com.duribeon.dto.*;
import com.duribeon.entity.Member;
import com.duribeon.repository.*;
import java.security.*;
import java.time.OffsetDateTime;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountEmailService {
  private final AccountMailRepository challenges;
  private final MemberRepository members;
  private final AccountRepository accounts;
  private final AccountMailer mailer;
  private final SecretKeySpec key;
  private final SecureRandom random = new SecureRandom();

  public AccountEmailService(
      AccountMailRepository challenges,
      MemberRepository members,
      AccountRepository accounts,
      AccountMailer mailer,
      @Value("${JWT_SECRET}") String secret) {
    this.challenges = challenges;
    this.members = members;
    this.accounts = accounts;
    this.mailer = mailer;
    this.key = new SecretKeySpec(secret.getBytes(UTF_8), "HmacSHA256");
  }

  private static String canonical(String input) {
    return input.strip().toLowerCase(Locale.ROOT);
  }

  private String digest(String email, String purpose, String code) {
    try {
      var mac = Mac.getInstance("HmacSHA256");
      mac.init(key);
      return HexFormat.of()
          .formatHex(
              mac.doFinal(("account-mail:" + purpose + ":" + email + ":" + code).getBytes(UTF_8)));
    } catch (GeneralSecurityException e) {
      throw new IllegalStateException(e);
    }
  }

  @Transactional
  public void signupCode(String address) {
    String email = canonical(address);
    if (members.findByEmail(email).isEmpty()) sendCode(email, "signup", null);
  }

  @Transactional
  public void resetCode(PasswordResetEmailRequest in) {
    String email = canonical(in.email());
    matching(email, in.loginId()).ifPresent(m -> sendCode(email, "reset", m.getId()));
  }

  private Optional<Member> matching(String email, String loginId) {
    return members.findByEmail(email).filter(m -> canonical(loginId).equals(m.getLoginId()));
  }

  private void sendCode(String email, String purpose, UUID member) {
    String code = String.format(Locale.ROOT, "%06d", random.nextInt(1000000));
    if (challenges.reserve(email, purpose, member, digest(email, purpose, code))) {
      String action = purpose.equals("signup") ? "회원가입" : "비밀번호 변경";
      mailer.send(
          email,
          "두리번 " + action + " 인증번호",
          action + " 인증번호는 " + code + " 입니다. 10분 안에 두리번에 입력해 주세요.");
    }
  }

  @Transactional
  public void findId(AccountEmail.FindId in) {
    String email = canonical(in.email());
    members
        .findByEmail(email)
        .filter(
            m ->
                m.getLoginId() != null
                    && in.realName().strip().equals(m.getRealName())
                    && in.phoneNumber().equals(m.getPhoneNumber()))
        .ifPresent(
            m -> {
              if (challenges.reserve(email, "id", m.getId(), null))
                mailer.send(email, "두리번 아이디 안내", "가입하신 두리번 아이디는 " + m.getLoginId() + " 입니다.");
            });
  }

  static class WrongCode extends ResponseStatusException {
    WrongCode() {
      super(BAD_REQUEST, "인증번호가 맞지 않거나 만료되었습니다.");
    }
  }

  @Transactional(noRollbackFor = WrongCode.class)
  public AccountEmail.Proof verifySignup(AccountEmail.Verify in) {
    return verify(canonical(in.email()), "signup", null, in.code());
  }

  @Transactional(noRollbackFor = WrongCode.class)
  public AccountEmail.Proof verifyReset(AccountEmail.VerifyReset in) {
    String email = canonical(in.email());
    UUID member = matching(email, in.loginId()).orElseThrow(WrongCode::new).getId();
    return verify(email, "reset", member, in.code());
  }

  private AccountEmail.Proof verify(String email, String purpose, UUID member, String code) {
    var c = challenges.lock(email, purpose).orElseThrow(WrongCode::new);
    var now = OffsetDateTime.now();
    if (!Objects.equals(member, c.member())
        || c.codeHash() == null
        || c.attempts() >= 5
        || !c.expiry().isAfter(now)) throw new WrongCode();
    if (!MessageDigest.isEqual(
        digest(email, purpose, code).getBytes(UTF_8), c.codeHash().getBytes(UTF_8))) {
      challenges.miss(email, purpose);
      throw new WrongCode();
    }
    byte[] bytes = new byte[32];
    random.nextBytes(bytes);
    String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    String hash = AuthService.hash(token);
    challenges.verified(email, purpose, member == null ? hash : null);
    if (member != null) accounts.replaceResetToken(member, hash, now, now.plusMinutes(15));
    return new AccountEmail.Proof(token);
  }

  public void consumeSignup(String email, String token) {
    if (token == null || !challenges.consumeSignup(email, AuthService.hash(token)))
      throw new ResponseStatusException(BAD_REQUEST, "가입 이메일을 다시 인증해 주세요.");
  }
}
