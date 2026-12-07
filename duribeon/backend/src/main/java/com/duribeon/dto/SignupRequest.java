package com.duribeon.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record SignupRequest(
    @NotBlank @Pattern(regexp = LOGIN_ID_PATTERN) String loginId,
    @NotBlank @Size(max = 80) String realName,
    @NotBlank @Email @Size(max = 254) String email,
    @NotBlank @Size(min = 8, max = 72) String password,
    @NotBlank @Size(max = 40) String nickname,
    @NotNull @AssertTrue Boolean acceptTerms,
    @Pattern(regexp = "[A-Za-z0-9_-]{43}") String socialRegistration,
    @NotBlank @Pattern(regexp = PHONE_PATTERN) String phoneNumber,
    @NotBlank @Size(max = 100) String emailToken) {
  public static final String PHONE_PATTERN = "[0-9]{9,15}";
  public static final String LOGIN_ID_PATTERN = "[A-Za-z0-9가-힣._-]{1,40}";
}
