package com.duribeon.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record LoginRequest(
    @Pattern(regexp = SignupRequest.LOGIN_ID_PATTERN) String loginId,
    @Email @Size(min = 1, max = 254) String email,
    @NotBlank @Size(max = 72) String password,
    @Pattern(regexp = "[A-Za-z0-9_-]{43}") String socialRegistration) {}
