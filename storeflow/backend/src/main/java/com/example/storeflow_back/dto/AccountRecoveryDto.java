package com.example.storeflow_back.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class AccountRecoveryDto {
    public record FindIdRequest(
            @NotBlank @Size(max = 50) String name,
            @NotBlank @Email @Size(max = 255) String email
    ) {}

    public record FindIdResponse(String loginId) {}

    public record SendCodeRequest(
            @NotBlank @Size(max = 50) String loginId,
            @NotBlank @Size(max = 50) String name,
            @NotBlank @Email @Size(max = 255) String email
    ) {}

    public record SendCodeResponse(String verificationId, int expiresInSeconds) {}

    public record ResetPasswordRequest(
            @NotBlank @Pattern(regexp = "[0-9a-fA-F-]{36}") String verificationId,
            @NotBlank @Pattern(regexp = "[0-9]{6}") String code,
            @NotBlank @Size(min = 8, max = 72) String newPassword
    ) {}
}
