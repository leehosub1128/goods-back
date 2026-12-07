package com.example.storeflow_back.dto;

import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;

public class MemberDto {
    public record SelectRoleRequest(@NotNull MemberRole role) {}

    public record SignUpRequest(
            @NotBlank(message = "아이디를 입력하세요.") String loginId,
            @NotBlank(message = "이메일을 입력하세요.")
            @Email(message = "올바른 이메일 형식이 아닙니다.") String email,
            @NotBlank(message = "비밀번호를 입력하세요.")
            @Size(min = 8, message = "비밀번호는 8자 이상이어야 합니다.") String password,
            @NotBlank(message = "이름을 입력하세요.") String name,
            MemberRole role,
            @NotBlank(message = "이메일 인증을 완료해 주세요.")
            @Pattern(regexp = "[0-9a-fA-F-]{36}") String emailVerificationId
    ) {
    }

    public record LoginRequest(
            @NotBlank(message = "아이디를 입력하세요.") String loginId,
            @NotBlank(message = "비밀번호를 입력하세요.") String password
    ) {
    }

    public record UpdateRequest(
            @NotBlank(message = "이메일을 입력하세요.")
            @Email(message = "올바른 이메일 형식이 아닙니다.") String email,
            @NotBlank(message = "이름을 입력하세요.") String name
    ) {
    }

    public record DeleteRequest(
            @NotBlank(message = "비밀번호를 입력하세요.") String password
    ) {
    }

    public record LoginResponse(
            Long memberId,
            String loginId,
            String email,
            String name,
            MemberRole role,
            String accessToken,
            String tokenType
    ) {
        public static LoginResponse from(Member member, String accessToken) {
            return new LoginResponse(
                    member.getMemberId(),
                    member.getLoginId(),
                    member.getEmail(),
                    member.getName(),
                    member.getRole(),
                    accessToken,
                    "Bearer"
            );
        }
    }

    public record MemberResponse(
            Long memberId,
            String loginId,
            String email,
            String name,
            MemberRole role,
            boolean deleted,
            boolean roleSelectionRequired,
            LocalDateTime createdAt
    ) {
        public static MemberResponse from(Member member) {
            return new MemberResponse(
                    member.getMemberId(),
                    member.getLoginId(),
                    member.getEmail(),
                    member.getName(),
                    member.getRole(),
                    member.isDeleted(),
                    member.isRoleSelectionRequired(),
                    member.getCreatedAt()
            );
        }
    }
}
