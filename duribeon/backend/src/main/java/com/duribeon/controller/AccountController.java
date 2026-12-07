package com.duribeon.controller;

import static org.springframework.http.HttpStatus.ACCEPTED;
import static org.springframework.http.HttpStatus.NO_CONTENT;

import com.duribeon.dto.AccountEmail;
import com.duribeon.dto.PasswordResetEmailRequest;
import com.duribeon.dto.PasswordResetRequest;
import com.duribeon.service.AccountEmailService;
import com.duribeon.service.AccountService;
import jakarta.validation.Valid;
import java.security.Principal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AccountController {
  private final AccountService service;

  private final AccountEmailService emails;

  AccountController(AccountService service, AccountEmailService emails) {
    this.service = service;
    this.emails = emails;
  }

  @PostMapping("/auth/password-reset/request")
  @ResponseStatus(ACCEPTED)
  void request(@Valid @RequestBody PasswordResetEmailRequest in) {
    emails.resetCode(in);
  }

  @PostMapping("/auth/password-reset/complete")
  @ResponseStatus(NO_CONTENT)
  void reset(@Valid @RequestBody PasswordResetRequest in) {
    service.reset(in);
  }

  @PostMapping("/auth/signup/email/request")
  @ResponseStatus(ACCEPTED)
  void signupCode(@Valid @RequestBody AccountEmail.Address in) {
    emails.signupCode(in.email());
  }

  @PostMapping("/auth/signup/email/verify")
  AccountEmail.Proof verifySignup(@Valid @RequestBody AccountEmail.Verify in) {
    return emails.verifySignup(in);
  }

  @PostMapping("/auth/password-reset/verify")
  AccountEmail.Proof verifyReset(@Valid @RequestBody AccountEmail.VerifyReset in) {
    return emails.verifyReset(in);
  }

  @PostMapping("/auth/login-id/request")
  @ResponseStatus(ACCEPTED)
  void findId(@Valid @RequestBody AccountEmail.FindId in) {
    emails.findId(in);
  }

  @PatchMapping("/me/recovery-info")
  @ResponseStatus(NO_CONTENT)
  void recoveryInfo(Principal p, @Valid @RequestBody AccountEmail.RecoveryInfo in) {
    service.recoveryInfo(p, in);
  }

  @DeleteMapping("/me")
  @ResponseStatus(NO_CONTENT)
  void leave(Principal p) {
    service.leave(p);
  }
}
