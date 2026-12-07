package org.kyungmin.goodsboys.commerce.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Getter
@Table(
        name = "member",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_member_provider_type_provider_id",
                        columnNames = {"provider_type", "provider_id"}
                ),
                @UniqueConstraint(
                        name = "uk_member_email",
                        columnNames = "email"
                ),
                @UniqueConstraint(
                        name = "uk_member_nickname",
                        columnNames = "nickname"
                )
        }
)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Member {

    public static final LocalDate UNKNOWN_BIRTH_DATE = LocalDate.of(1900, 1, 1);

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "member_id")
    private Long memberId;

    @Column(name = "provider_id", length = 255)
    private String providerId;

    @Enumerated(EnumType.STRING)
    @Column(name = "provider_type", nullable = false, columnDefinition = "TEXT")
    private ProviderType providerType;

    @Column(nullable = false, length = 255)
    private String email;

    @Column(length = 255)
    private String password;

    @Column(name = "token_version", nullable = false)
    private long tokenVersion;

    @Column(nullable = true, length = 100)
    private String nickname;

    @Column(length = 100)
    private String name;

    @Column(length = 30)
    private String phone;

    @Column(name = "birth_date", nullable = false, columnDefinition = "date default '1900-01-01'")
    private LocalDate birthDate;

    @Column(name = "profile_image_url", length = 1000000)
    private String profileImageUrl;

    @Column(name = "designer_banner_image_url", length = 1000000)
    private String designerBannerImageUrl;

    @Column(name = "designer_banner_position", length = 32, nullable = false, columnDefinition = "varchar(32) default '50% 50%'")
    private String designerBannerPosition = "50% 50%";

    @Column(name = "designer_accent_color", length = 20)
    private String designerAccentColor;

    // 컬럼 자체에 DEFAULT TRUE를 둬서 ddl-auto=update가 컬럼을 추가할 때 기존 회원 행도
    // 함께 true로 백필되게 한다(자바 필드 초기값만으로는 이미 있는 DB 행에 영향을 못 준다).
    @Column(name = "designer_show_products_section", nullable = false, columnDefinition = "boolean default true")
    private boolean designerShowProductsSection = true;

    @Column(name = "designer_show_designs_section", nullable = false, columnDefinition = "boolean default true")
    private boolean designerShowDesignsSection = true;

    @Column(name = "designer_bio", columnDefinition = "TEXT")
    private String designerBio;

    @Column(name = "agreement_version", length = 32)
    private String agreementVersion;

    @Column(name = "terms_agreed_at")
    private LocalDateTime termsAgreedAt;

    @Column(name = "privacy_agreed_at")
    private LocalDateTime privacyAgreedAt;

    @Column(name = "marketing_agreed_at")
    private LocalDateTime marketingAgreedAt;

    public void recordSignupConsent(String version, boolean marketing) {
        LocalDateTime agreedAt = LocalDateTime.now(java.time.ZoneOffset.UTC);
        this.agreementVersion = version;
        this.termsAgreedAt = agreedAt;
        this.privacyAgreedAt = agreedAt;
        this.marketingAgreedAt = marketing ? agreedAt : null;
    }

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private MemberStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Builder
    public Member(String providerId,
                  ProviderType providerType,
                  String email,
                  String password,
                  String nickname,
                  String name,
                  String phone,
                  LocalDate birthDate,
                  String profileImageUrl,
                  MemberStatus status) {
        this.providerId = providerId;
        this.providerType = providerType;
        this.email = email;
        this.password = password;
        this.nickname = nickname;
        this.name = name;
        this.phone = phone;
        this.birthDate = birthDate;
        this.profileImageUrl = profileImageUrl;
        this.status = status;
    }

    public static Member createLocalMember(String providerId,
                                           String email,
                                           String encodedPassword,
                                           String nickname,
                                           String name,
                                           String phone,
                                           LocalDate birthDate) {
        return Member.builder()
                .providerId(providerId)
                .providerType(ProviderType.LOCAL)
                .email(email)
                .password(encodedPassword)
                .nickname(nickname)
                .name(name)
                .phone(phone)
                .birthDate(birthDate)
                .profileImageUrl(null)
                .status(MemberStatus.ACTIVE)
                .build();
    }

    public static Member createSocialMember(String providerId,
                                            ProviderType providerType,
                                            String email,
                                            String name,
                                            String profileImageUrl) {
        return Member.builder()
                .providerId(providerId)
                .providerType(providerType)
                .email(email)
                .password(null)
                .nickname(null)
                .name(name)
                .phone(null)
                .birthDate(UNKNOWN_BIRTH_DATE)
                .profileImageUrl(profileImageUrl)
                .status(MemberStatus.PENDING)
                .build();
    }

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;

        if (this.providerType == null) {
            this.providerType = ProviderType.LOCAL;
        }

        if (this.status == null) {
            this.status = ProviderType.LOCAL.equals(this.providerType)
                    ? MemberStatus.ACTIVE
                    : MemberStatus.PENDING;
        }

        if (this.birthDate == null) {
            this.birthDate = UNKNOWN_BIRTH_DATE;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public void updateProfile(String nickname, String name, String phone, String profileImageUrl) {
        this.nickname = nickname;
        this.name = name;
        this.phone = phone;
        this.profileImageUrl = profileImageUrl;
    }

    public void completeSocialSignup(String nickname, LocalDate birthDate) {
        this.nickname = nickname;
        this.birthDate = birthDate;
        this.status = MemberStatus.ACTIVE;
    }

    public void completeSocialSignup(String nickname, String name, String phone, LocalDate birthDate, String profileImageUrl) {
        this.nickname = nickname;
        this.name = name;
        this.phone = phone;
        this.birthDate = birthDate;
        this.profileImageUrl = profileImageUrl;
        this.status = MemberStatus.ACTIVE;
    }

    public void changePassword(String password) {
        this.password = password;
        this.tokenVersion++;
    }

    public void changeProviderId(String providerId) {
        this.providerId = providerId;
    }

    public void changeStatus(MemberStatus status) {
        this.status = status;
    }

    public boolean isLocalMember() {
        return this.providerType == ProviderType.LOCAL;
    }

    public boolean isSocialMember() {
        return this.providerType != ProviderType.LOCAL;
    }

    public boolean isPendingMember() {
        return this.status == MemberStatus.PENDING;
    }

    public boolean isActiveMember() {
        return this.status == MemberStatus.ACTIVE;
    }

    public boolean isProfileCompleted() {
        return this.status == MemberStatus.ACTIVE
                && this.nickname != null
                && !this.nickname.isBlank()
                && this.birthDate != null
                && !UNKNOWN_BIRTH_DATE.equals(this.birthDate);
    }

    public void updateSocialInfo(String name, String profileImageUrl) {
        this.name = name;
        this.profileImageUrl = profileImageUrl;
    }

    public void updateDesignerBannerImage(String designerBannerImageUrl) {
        this.designerBannerImageUrl = designerBannerImageUrl;
    }

    public void updateDesignerBannerPosition(String designerBannerPosition) {
        this.designerBannerPosition = designerBannerPosition;
    }

    public void updateDesignerAccentColor(String designerAccentColor) {
        this.designerAccentColor = designerAccentColor;
    }

    public void updateSectionVisibility(boolean showProducts, boolean showDesigns) {
        this.designerShowProductsSection = showProducts;
        this.designerShowDesignsSection = showDesigns;
    }

    public void updateDesignerBio(String designerBio) {
        this.designerBio = designerBio;
    }
}
