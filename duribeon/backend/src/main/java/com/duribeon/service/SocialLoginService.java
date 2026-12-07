package com.duribeon.service;

import static org.springframework.http.HttpStatus.*;

import com.duribeon.dto.TokenResponse;
import com.duribeon.repository.SocialRepository;
import java.security.SecureRandom;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SocialLoginService {
  private final SocialRepository flows;
  private final AuthService auth;
  private final SocialProvider provider;
  private final Set<String> returns;
  private final SecureRandom random = new SecureRandom();

  public SocialLoginService(
      SocialRepository flows,
      AuthService auth,
      SocialProvider provider,
      @Value(
              "${OAUTH_RETURN_URLS:http://localhost:8081/oauth-return,http://127.0.0.1:8081/oauth-return}")
          String webReturns) {
    this.flows = flows;
    this.auth = auth;
    this.provider = provider;
    returns = new HashSet<>(Arrays.asList(webReturns.split(",")));
    returns.add("duribeon://oauth-return");
    returns.add("manual");
  }

  public record Start(String url, String verifier) {}

  public record Open(String url, String cookie) {}

  public record Finish(String returnTo, String ticket) {}

  public record Exchange(TokenResponse tokens, String registration) {}

  private String token() {
    byte[] bytes = new byte[32];
    random.nextBytes(bytes);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  private String digest(String value) {
    if (value == null || !value.matches("[A-Za-z0-9_-]{43}")) throw AuthService.invalid();
    return AuthService.hash(value);
  }

  @Transactional
  public Start start(String p, String returnTo) {
    if (!returns.contains(returnTo))
      throw new ResponseStatusException(BAD_REQUEST, "지원하지 않는 앱 복귀 주소입니다.");
    String state = token(), verifier = token();
    provider.authorization(p, state);
    flows.start(digest(state), p, digest(verifier), returnTo);
    return new Start(provider.base() + "/auth/oauth/" + p + "/authorize?state=" + state, verifier);
  }

  @Transactional
  public Open open(String p, String state) {
    String cookie = token();
    flows.open(digest(state), p, digest(cookie));
    return new Open(provider.authorization(p, state), cookie);
  }

  @Transactional
  public Finish callback(String p, String state, String cookie, String code) {
    var f = flows.callback(digest(state), p, digest(cookie));
    if (code == null || code.isBlank()) {
      flows.remove(f);
      return new Finish(f.returnTo(), null);
    }
    String subject = provider.subject(p, code), ticket = token();
    flows.complete(f.state(), digest(ticket), subject);
    return new Finish(f.returnTo(), ticket);
  }

  @Transactional
  public Exchange exchange(String ticket, String verifier) {
    var f = flows.exchange(digest(ticket), digest(verifier));
    var members = flows.member(f);
    if (!members.isEmpty()) {
      flows.remove(f);
      return new Exchange(auth.issue(members.getFirst()), null);
    }
    String registration = token();
    flows.register(f, digest(registration));
    return new Exchange(null, registration);
  }
}
