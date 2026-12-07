    package rema.albaapp.dto;

    import jakarta.persistence.EnumType;
    import jakarta.persistence.Enumerated;
    import jakarta.validation.constraints.NotBlank;
    import jakarta.validation.constraints.NotNull;
    import lombok.Getter;
    import lombok.NoArgsConstructor;
    import lombok.Setter;
    import rema.albaapp.entity.role.Role;

    @Getter
    @Setter
    @NoArgsConstructor
    public class SignupDto {
        @NotBlank(message = "아이디 입력 안함")
        private String userId;

        @NotBlank(message = "비밀번호 입력 안함")
        private String password;

        @NotBlank(message = "이메일 입력 안함")
        private String email;

        @NotBlank(message = "생년월일 입력 안함")
        private String birthdate;

        @NotBlank(message = "이름 입력 안함")
        private String name;

        @NotBlank(message = "전화번호 입력 안함")
        private String phoneNumber;

        @NotNull(message = "권한 선택 안함")
        @Enumerated(EnumType.STRING)
        private Role role;
    }
