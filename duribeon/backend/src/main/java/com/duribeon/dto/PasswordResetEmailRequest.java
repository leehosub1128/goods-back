package com.duribeon.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PasswordResetEmailRequest(
    @Email @NotBlank @Size(max = 254) String email,
    @NotBlank @jakarta.validation.constraints.Pattern(regexp = SignupRequest.LOGIN_ID_PATTERN)
        String loginId) {}
