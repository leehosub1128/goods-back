package com.duribeon.dto;

import jakarta.validation.constraints.*;

public final class AccountEmail {
  private AccountEmail() {}

  public record Address(@NotBlank @Email @Size(max = 254) String email) {}

  public record Verify(
      @NotBlank @Email @Size(max = 254) String email,
      @NotBlank @Pattern(regexp = "[0-9]{6}") String code) {}

  public record VerifyReset(
      @NotBlank @Email @Size(max = 254) String email,
      @NotBlank @Pattern(regexp = SignupRequest.LOGIN_ID_PATTERN) String loginId,
      @NotBlank @Pattern(regexp = "[0-9]{6}") String code) {}

  public record Proof(String token) {}

  public record FindId(
      @NotBlank @Email @Size(max = 254) String email,
      @NotBlank @Size(max = 80) String realName,
      @NotBlank @Pattern(regexp = SignupRequest.PHONE_PATTERN) String phoneNumber) {}

  public record RecoveryInfo(
      @NotBlank @Pattern(regexp = SignupRequest.LOGIN_ID_PATTERN) String loginId,
      @NotBlank @Size(max = 80) String realName,
      @NotBlank @Pattern(regexp = SignupRequest.PHONE_PATTERN) String phoneNumber) {}
}
