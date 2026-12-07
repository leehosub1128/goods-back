package com.duribeon.service;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.UNAUTHORIZED;

import com.duribeon.config.SecurityConfig;
import com.duribeon.dto.LoginRequest;
import com.duribeon.dto.MemberResponse;
import com.duribeon.dto.NicknameRequest;
import com.duribeon.dto.RefreshTokenRequest;
import com.duribeon.dto.SignupRequest;
import com.duribeon.dto.TokenResponse;
import com.duribeon.entity.Member;
import com.duribeon.repository.MemberRepository;
import com.duribeon.repository.RefreshTokenRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.Principal;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {
  private final com.duribeon.repository.SocialRepository social;
  private final MemberRepository members;
  private final RefreshTokenRepository refreshTokens;
  private final AccountEmailService emails;
  private final SecurityConfig security;
  private final BCryptPasswordEncoder passwords;
  private final SecureRandom random = new SecureRandom();

  AuthService(
      MemberRepository members,
      com.duribeon.repository.SocialRepository social,
      RefreshTokenRepository refreshTokens,
      SecurityConfig security,
      AccountEmailService emails,
      BCryptPasswordEncoder passwords) {
    this.members = members;
    this.social = social;
    this.refreshTokens = refreshTokens;
    this.security = security;
    this.emails = emails;
    this.passwords = passwords;
  }

  @Transactional
  public TokenResponse signup(SignupRequest input) {
    String email = input.email().trim().toLowerCase(Locale.ROOT);
    String loginId = input.loginId().toLowerCase(Locale.ROOT);
    if (input.password().getBytes(StandardCharsets.UTF_8).length > 72)
      throw new ResponseStatusException(BAD_REQUEST, "비밀번호는 UTF-8 72바이트까지 입력해 주세요.");
    emails.consumeSignup(email, input.emailToken());
    Member m =
        new Member(
            UUID.randomUUID(),
            email,
            loginId,
            input.realName().strip(),
            input.nickname().strip(),
            passwords.encode(input.password()),
            input.phoneNumber(),
            "v1");
    if (members.findByEmail(m.getEmail()).isPresent())
      throw new ResponseStatusException(CONFLICT, "이미 가입한 이메일입니다.");
    if (members.findByLoginId(loginId).isPresent())
      throw new ResponseStatusException(CONFLICT, "이미 사용 중인 아이디입니다.");
    try {
      members.saveAndFlush(m);
    } catch (DataIntegrityViolationException e) {
      throw new ResponseStatusException(CONFLICT, "가입 정보를 확인해 주세요.");
    }
    if (input.socialRegistration() != null)
      social.link(hash(input.socialRegistration()), m.getId());
    return issue(m.getId());
  }

  @Transactional
  public TokenResponse login(LoginRequest input) {
    if ((input.email() == null) == (input.loginId() == null))
      throw new ResponseStatusException(BAD_REQUEST, "이메일 또는 아이디 중 하나를 입력해 주세요.");
    var account =
        input.loginId() == null
            ? members.findByEmail(input.email().toLowerCase(Locale.ROOT))
            : members.findByLoginId(input.loginId().toLowerCase(Locale.ROOT));
    Member m = account.orElseThrow(AuthService::invalid);
    if (input.password().getBytes(StandardCharsets.UTF_8).length > 72
        || !passwords.matches(input.password(), m.getPasswordHash())) throw invalid();
    if (input.socialRegistration() != null)
      social.link(hash(input.socialRegistration()), m.getId());
    return issue(m.getId());
  }

  static ResponseStatusException invalid() {
    return new ResponseStatusException(UNAUTHORIZED, "인증 정보가 유효하지 않습니다.");
  }

  static String hash(String value) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }

  TokenResponse issue(UUID member) {
    byte[] bytes = new byte[32];
    random.nextBytes(bytes);
    String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    refreshTokens.save(hash(raw), member, OffsetDateTime.now().plusDays(30));
    return new TokenResponse(security.access(member), raw, 900);
  }

  @Transactional
  public TokenResponse refresh(RefreshTokenRequest input) {
    String digest = hash(input.refreshToken());
    var ids = refreshTokens.lockValid(digest);
    if (ids.isEmpty() || refreshTokens.delete(digest) != 1) throw invalid();
    return issue(ids.getFirst());
  }

  public void logout(RefreshTokenRequest input) {
    refreshTokens.delete(hash(input.refreshToken()));
  }

  public MemberResponse profile(Principal p) {
    Member m = members.findById(UUID.fromString(p.getName())).orElseThrow(AuthService::invalid);
    return new MemberResponse(
        m.getId(),
        m.getEmail(),
        m.getNickname(),
        m.getLoginId(),
        m.getRealName(),
        m.getPhoneNumber());
  }

  public void nickname(Principal p, NicknameRequest input) {
    members.updateNickname(UUID.fromString(p.getName()), input.nickname().strip());
  }
}
