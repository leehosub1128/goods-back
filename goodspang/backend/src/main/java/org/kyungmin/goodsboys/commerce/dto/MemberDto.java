package org.kyungmin.goodsboys.commerce.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.MemberStatus;
import org.kyungmin.goodsboys.commerce.entity.ProviderType;

import java.time.LocalDate;
import java.util.Collections;
import java.time.LocalDateTime;
import java.util.List;

public class MemberDto {

    public static final String AGREEMENT_VERSION = "2026-10-28";

    @Getter
    @NoArgsConstructor
    public static class SignupConsentRequest {
        private boolean agreeTerms;
        private boolean agreePrivacy;
        private boolean agreeMarketing;
        private String agreementVersion;

        public void validateConsent() {
            if (!agreeTerms || !agreePrivacy) {
                throw new IllegalArgumentException("필수 약관에 동의해주세요.");
            }
            if (!AGREEMENT_VERSION.equals(agreementVersion)) {
                throw new IllegalArgumentException("약관이 변경되었습니다. 새로고침 후 다시 확인해주세요.");
            }
        }
    }

    @Getter
    @NoArgsConstructor
    public static class SignUpRequest extends SignupConsentRequest {

        @NotBlank(message = "이메일 인증을 완료해주세요.")
        private String signupToken;

        @NotBlank
        private String providerId;

        @NotBlank
        @Email
        private String email;

        @NotBlank
        @Size(min = 8)
        private String password;

        @NotBlank
        private String nickname;

        @NotBlank
        private String name;

        @Pattern(regexp = "^(|\\d{1,11})$")
        private String phone;

        @NotNull
        private LocalDate birthDate;
    }

    @Getter
    @NoArgsConstructor
    public static class LoginRequest {

        @NotBlank
        private String providerId;

        @NotBlank
        private String password;
    }

    @Getter
    @NoArgsConstructor
    public static class SocialLoginRequest {

        @NotBlank
        private String providerType;

        @NotBlank
        private String providerId;

        @NotBlank
        @Email
        private String email;

        private String name;
        private String profileImageUrl;
    }

    @Getter
    @NoArgsConstructor
    public static class CompleteSocialSignUpRequest {

        @NotBlank
        private String nickname;
    }

    @Getter
    @NoArgsConstructor
    public static class UpdateRequest {

        @NotBlank
        private String nickname;

        @NotBlank
        private String name;

        @Pattern(regexp = "^(|\\d{1,11})$")
        private String phone;

        private String profileImageUrl;
    }

    @Getter
    @NoArgsConstructor
    public static class UpdateNicknameRequest {

        @NotBlank
        private String nickname;
    }

    @Getter
    @NoArgsConstructor
    public static class UpdateProfileImageRequest {

        @NotBlank
        private String profileImageUrl;
    }

    @Getter
    @NoArgsConstructor
    public static class UpdateDesignerAccentColorRequest {

        @NotBlank
        private String accentColor;
    }

    @Getter
    @NoArgsConstructor
    public static class UpdateSectionVisibilityRequest {

        @NotNull
        private Boolean showProducts;

        @NotNull
        private Boolean showDesigns;
    }

    @Getter
    @NoArgsConstructor
    public static class UpdateDesignerBioRequest {

        @Size(max = 500)
        private String designerBio;
    }

    @Getter
    @NoArgsConstructor
    public static class UpdateDesignerBannerPositionRequest {

        @NotBlank
        private String bannerPosition;
    }

    @Getter
    @NoArgsConstructor
    public static class ChangePasswordRequest {

        @NotBlank
        private String currentPassword;

        @NotBlank
        @Size(min = 8)
        private String newPassword;
    }

    @Getter
    @NoArgsConstructor
    public static class DeleteRequest {

        @NotBlank
        private String password;
    }

    @Getter
    @NoArgsConstructor
    public static class FindIdRequest {

        @NotNull
        @jakarta.validation.constraints.Past
        private LocalDate birthDate;

        @NotBlank
        private String name;

        @NotBlank
        @Email
        private String email;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class FindIdResponse {
        private String providerId;
    }

    public record SignupEmailRequest(@NotBlank @Email @Size(max = 254) String email) {}
    public record SignupEmailVerifyRequest(@NotBlank @Email @Size(max = 254) String email,
                                          @NotBlank @Pattern(regexp = "\\d{6}") String code) {}
    public record SignupEmailVerifyResponse(String signupToken, long expiresInSeconds) {}

    @Getter
    @NoArgsConstructor
    public static class FindPasswordRequest {

        @NotBlank
        private String providerId;

        @NotBlank
        @Email
        private String email;

        @NotBlank
        @Size(min = 8)
        private String newPassword;

        @NotBlank
        private String resetToken;
    }

    @Getter
    @NoArgsConstructor
    public static class PasswordResetCodeRequest {

        @NotBlank
        private String providerId;

        @NotBlank
        @Email
        private String email;
    }

    @Getter
    @NoArgsConstructor
    public static class PasswordResetVerifyRequest {

        @NotBlank
        private String providerId;

        @NotBlank
        @Email
        private String email;

        @NotBlank
        private String code;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class PasswordResetVerifyResponse {
        private String resetToken;
        private long expiresInSeconds;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class LoginResponse {
        private Long memberId;
        private String providerId;
        private String email;
        private String nickname;
        private String name;
        private String phone;
        private LocalDate birthDate;
        private String profileImageUrl;
        private ProviderType providerType;
        private MemberStatus status;

        private boolean profileCompleted;

        private String accessToken;
        private String tokenType;
        private List<String> roles;
        private boolean admin;

        public LoginResponse withoutToken() {
            return LoginResponse.builder()
                    .memberId(memberId)
                    .providerId(providerId)
                    .email(email)
                    .nickname(nickname)
                    .name(name)
                    .phone(phone)
                    .birthDate(birthDate)
                    .profileImageUrl(profileImageUrl)
                    .providerType(providerType)
                    .status(status)
                    .profileCompleted(profileCompleted)
                    .accessToken(null)
                    .tokenType(tokenType)
                    .roles(roles)
                    .admin(admin)
                    .build();
        }

        public static LoginResponse from(Member member, String accessToken) {
            return LoginResponse.builder()
                    .memberId(member.getMemberId())
                    .providerId(member.getProviderId())
                    .email(member.getEmail())
                    .nickname(member.getNickname())
                    .name(member.getName())
                    .phone(member.getPhone())
                    .birthDate(member.getBirthDate())
                    .profileImageUrl(member.getProfileImageUrl())
                    .providerType(member.getProviderType())
                    .status(member.getStatus())
                    .profileCompleted(member.isProfileCompleted())
                    .accessToken(accessToken)
                    .tokenType("Bearer")
                    .roles(Collections.emptyList())
                    .admin(false)
                    .build();
        }
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class MemberResponse {
        private Long memberId;
        private String providerId;
        private String email;
        private String nickname;
        private String name;
        private String phone;
        private LocalDate birthDate;
        private String profileImageUrl;
        private String designerBannerImageUrl;
        private String designerBannerPosition;
        private String designerAccentColor;
        private boolean designerShowProductsSection;
        private boolean designerShowDesignsSection;
        private String designerBio;
        private ProviderType providerType;
        private MemberStatus status;
        private List<String> roles;
        private boolean admin;

        public static MemberResponse from(Member member) {
            return MemberResponse.builder()
                    .memberId(member.getMemberId())
                    .providerId(member.getProviderId())
                    .email(member.getEmail())
                    .nickname(member.getNickname())
                    .name(member.getName())
                    .phone(member.getPhone())
                    .birthDate(member.getBirthDate())
                    .profileImageUrl(member.getProfileImageUrl())
                    .designerBannerImageUrl(member.getDesignerBannerImageUrl())
                    .designerBannerPosition(member.getDesignerBannerPosition())
                    .designerAccentColor(member.getDesignerAccentColor())
                    .designerShowProductsSection(member.isDesignerShowProductsSection())
                    .designerShowDesignsSection(member.isDesignerShowDesignsSection())
                    .designerBio(member.getDesignerBio())
                    .providerType(member.getProviderType())
                    .status(member.getStatus())
                    .roles(Collections.emptyList())
                    .admin(false)
                    .build();
        }
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class DuplicateCheckResponse {
        private boolean duplicated;
    }

    @Getter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SocialSignupRequest extends SignupConsentRequest {
        private String nickname;
        private LocalDate birthDate;
    }

    @Getter
    @AllArgsConstructor
    public static class SocialSignupPendingInfoResponse {
        private String email;
        private String providerType;
    }

    @Getter
    @AllArgsConstructor
    public static class TokenResponse {
        private String accessToken;
    }

    @Getter
    @AllArgsConstructor
    public static class SocialUserInfoDto {
        private String email;
        private String providerType;
        private String providerId;
        private boolean newUser;
    }

    @Getter
    @NoArgsConstructor
    public static class AddressRequest {
        @NotBlank
        private String recipientName;

        @NotBlank
        private String recipientPhone;

        @NotBlank
        private String zipCode;

        @NotBlank
        private String address;

        private String detailAddress;

        @JsonProperty("isDefault")
        private boolean isDefault;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class AddressResponse {
        private Long addressId;
        private String recipientName;
        private String recipientPhone;
        private String zipCode;
        private String address;
        private String detailAddress;

        @JsonProperty("isDefault")
        private boolean isDefault;
        private LocalDateTime updatedAt;

        public static AddressResponse from(org.kyungmin.goodsboys.commerce.entity.MemberAddress address) {
            return AddressResponse.builder()
                    .addressId(address.getAddressId())
                    .recipientName(address.getRecipientName())
                    .recipientPhone(address.getRecipientPhone())
                    .zipCode(address.getZipCode())
                    .address(address.getAddress())
                    .detailAddress(address.getDetailAddress())
                    .isDefault(address.isDefault())
                    .updatedAt(address.getUpdatedAt())
                    .build();
        }
    }
}
