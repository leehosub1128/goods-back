package com.duribeon.service;

import static org.springframework.http.HttpStatus.BAD_REQUEST;

import com.duribeon.common.Access;
import com.duribeon.dto.AccountEmail;
import com.duribeon.dto.PasswordResetRequest;
import com.duribeon.repository.AccountRepository;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.Locale;
import java.util.UUID;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountService {
  private final AccountRepository accounts;
  private final BCryptPasswordEncoder passwords;

  AccountService(AccountRepository accounts, BCryptPasswordEncoder passwords) {
    this.accounts = accounts;
    this.passwords = passwords;
  }

  @Transactional
  public void recoveryInfo(Principal p, AccountEmail.RecoveryInfo in) {
    accounts.recoveryInfo(
        Access.user(p),
        in.loginId().toLowerCase(Locale.ROOT),
        in.realName().strip(),
        in.phoneNumber());
  }

  @Transactional
  public void reset(PasswordResetRequest in) {
    if (in.password().getBytes(StandardCharsets.UTF_8).length > 72)
      throw new ResponseStatusException(BAD_REQUEST);
    var ids = accounts.lockValidResetToken(AuthService.hash(in.token()));
    if (ids.isEmpty()) throw new ResponseStatusException(BAD_REQUEST, "만료되었거나 유효하지 않은 링크입니다.");
    UUID id = ids.getFirst();
    accounts.resetPassword(id, passwords.encode(in.password()));
  }

  @Transactional
  public void leave(Principal p) {
    UUID id = Access.user(p);
    accounts.deleteAccount(id);
  }
}
