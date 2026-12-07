package com.duribeon.controller;

import static org.springframework.http.HttpStatus.CREATED;
import static org.springframework.http.HttpStatus.NO_CONTENT;

import com.duribeon.dto.LoginRequest;
import com.duribeon.dto.MemberResponse;
import com.duribeon.dto.NicknameRequest;
import com.duribeon.dto.RefreshTokenRequest;
import com.duribeon.dto.SignupRequest;
import com.duribeon.dto.TokenResponse;
import com.duribeon.service.AuthService;
import jakarta.validation.Valid;
import java.security.Principal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AuthController {
  private final AuthService service;

  AuthController(AuthService service) {
    this.service = service;
  }

  @PostMapping("/auth/signup")
  @ResponseStatus(CREATED)
  TokenResponse signup(@Valid @RequestBody SignupRequest input) {
    return service.signup(input);
  }

  @PostMapping("/auth/login")
  TokenResponse login(@Valid @RequestBody LoginRequest input) {
    return service.login(input);
  }

  @PostMapping("/auth/refresh")
  TokenResponse refresh(@Valid @RequestBody RefreshTokenRequest input) {
    return service.refresh(input);
  }

  @PostMapping("/auth/logout")
  @ResponseStatus(NO_CONTENT)
  void logout(@Valid @RequestBody RefreshTokenRequest input) {
    service.logout(input);
  }

  @GetMapping("/me")
  MemberResponse profile(Principal p) {
    return service.profile(p);
  }

  @PatchMapping("/me")
  @ResponseStatus(NO_CONTENT)
  void nickname(Principal p, @Valid @RequestBody NicknameRequest input) {
    service.nickname(p, input);
  }
}
