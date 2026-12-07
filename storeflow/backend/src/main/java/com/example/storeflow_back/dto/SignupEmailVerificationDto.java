package com.example.storeflow_back.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class SignupEmailVerificationDto {
    public record EmailRequest(@NotBlank @Email @Size(max = 255) String email) {}

    public record ConfirmRequest(
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Pattern(regexp = "[0-9a-fA-F-]{36}") String verificationId,
            @NotBlank @Pattern(regexp = "[0-9]{6}") String code
    ) {}
}
