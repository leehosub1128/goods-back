package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtTokenProvider;
import org.kyungmin.goodsboys.commerce.dto.MemberDto;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.ChangePasswordRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.DeleteRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.DuplicateCheckResponse;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.FindIdRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.FindIdResponse;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.FindPasswordRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.LoginRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.LoginResponse;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.MemberResponse;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.SignUpRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.SocialSignupRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.TokenResponse;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.UpdateRequest;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.MemberAddress;
import org.kyungmin.goodsboys.commerce.entity.MemberRole;
import org.kyungmin.goodsboys.commerce.entity.MemberStatus;
import org.kyungmin.goodsboys.commerce.entity.ProviderType;
import org.kyungmin.goodsboys.commerce.entity.Role;
import org.kyungmin.goodsboys.commerce.entity.RoleName;
import org.kyungmin.goodsboys.commerce.repository.MemberAddressRepository;
import org.kyungmin.goodsboys.commerce.repository.MemberRoleRepository;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.kyungmin.goodsboys.commerce.repository.RoleRepository;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.kyungmin.goodsboys.common.file.DesignerBannerStorageService;
import org.kyungmin.goodsboys.common.file.ProfileImageStorageService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MemberService {

    private final MemberRepository memberRepository;
    private final MemberRoleRepository memberRoleRepository;
    private final MemberAddressRepository memberAddressRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final ProfileImageStorageService profileImageStorageService;
    private final DesignerBannerStorageService designerBannerStorageService;
    private final EmailVerificationService emailVerificationService;
    private final SignupEmailVerificationService signupEmailVerificationService;

    @Transactional
    public MemberResponse signUp(SignUpRequest req) {
        req.validateConsent();
        validateSignUpRequest(req);

        if (memberRepository.existsByProviderTypeAndProviderId(ProviderType.LOCAL, req.getProviderId())) {
            throw new IllegalArgumentException("이미 사용 중인 아이디입니다.");
        }

        if (memberRepository.existsByEmailIgnoreCase(req.getEmail().trim())) {
            throw new IllegalArgumentException("이미 사용 중인 이메일입니다.");
        }

        if (memberRepository.existsByNickname(req.getNickname())) {
            throw new IllegalArgumentException("이미 사용 중인 닉네임입니다.");
        }

        signupEmailVerificationService.consume(req.getEmail(), req.getSignupToken());

        Member member = Member.builder()
                .providerId(req.getProviderId())
                .providerType(ProviderType.LOCAL)
                .email(req.getEmail().trim().toLowerCase(java.util.Locale.ROOT))
                .password(passwordEncoder.encode(req.getPassword()))
                .nickname(req.getNickname())
                .name(req.getName())
                .phone(req.getPhone())
                .birthDate(req.getBirthDate())
                .profileImageUrl(null)
                .status(MemberStatus.ACTIVE)
                .build();

        member.recordSignupConsent(req.getAgreementVersion(), req.isAgreeMarketing());
        Member savedMember = memberRepository.save(member);
        ensureRoleAssigned(savedMember, RoleName.USER);
        return MemberResponse.from(savedMember);
    }

    public LoginResponse login(LoginRequest req) {
        if (req.getProviderId() == null || req.getProviderId().isBlank()) {
            throw new IllegalArgumentException("아이디를 입력해주세요.");
        }

        if (req.getPassword() == null || req.getPassword().isBlank()) {
            throw new IllegalArgumentException("비밀번호를 입력해주세요.");
        }

        Member member = memberRepository.findByProviderTypeAndProviderId(ProviderType.LOCAL, req.getProviderId())
                .orElseThrow(() -> new IllegalArgumentException("아이디 또는 비밀번호가 올바르지 않습니다."));

        if (!member.isLocalMember()) {
            throw new IllegalArgumentException("일반 로그인 계정이 아닙니다.");
        }

        if (member.getStatus() != MemberStatus.ACTIVE) {
            throw new IllegalArgumentException("비활성화된 계정입니다.");
        }

        if (member.getPassword() == null || !passwordEncoder.matches(req.getPassword(), member.getPassword())) {
            throw new IllegalArgumentException("아이디 또는 비밀번호가 올바르지 않습니다.");
        }

        List<String> roles = resolveRoleNames(member.getMemberId());
        String accessToken = jwtTokenProvider.createAccessToken(
                member.getMemberId(),
                member.getProviderId(),
                member.getEmail(),
                member.getProviderType().name(),
                roles, member.getTokenVersion()
        );
        boolean admin = hasAdminRole(roles);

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
                .roles(roles)
                .admin(admin)
                .build();
    }

    public FindIdResponse findId(FindIdRequest req) {
        Member member = memberRepository.findByNameAndEmailIgnoreCase(req.getName().trim(), req.getEmail().trim())
                .orElseThrow(() -> new IllegalArgumentException("일치하는 회원을 찾을 수 없습니다."));

        if (req.getBirthDate() == null || Member.UNKNOWN_BIRTH_DATE.equals(req.getBirthDate())
                || !req.getBirthDate().equals(member.getBirthDate()) || member.getStatus() != MemberStatus.ACTIVE) {
            throw new IllegalArgumentException("일치하는 회원을 찾을 수 없습니다.");
        }

        if (!member.isLocalMember()) {
            throw new IllegalArgumentException("소셜 로그인 계정은 아이디 찾기를 지원하지 않습니다.");
        }

        return FindIdResponse.builder()
                .providerId(member.getProviderId())
                .build();
    }

    @Transactional
    public void findPassword(FindPasswordRequest req) {
        Member member = memberRepository.findForPasswordReset(req.getProviderId())
                .orElseThrow(() -> new IllegalArgumentException("일치하는 회원을 찾을 수 없습니다."));

        if (!member.getEmail().equals(req.getEmail())) {
            throw new IllegalArgumentException("이메일이 일치하지 않습니다.");
        }

        emailVerificationService.validateResetToken(req.getProviderId(), req.getEmail(), req.getResetToken());
        member.changePassword(passwordEncoder.encode(req.getNewPassword()));
    }

    @Transactional
    public MemberResponse update(Long loginMemberId, Long memberId, UpdateRequest req) {
        validateSessionMember(loginMemberId, memberId);

        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new IllegalArgumentException("회원을 찾을 수 없습니다."));

        String newNickname = req.getNickname() == null ? null : req.getNickname().trim();

        if (newNickname == null || newNickname.isBlank()) {
            throw new IllegalArgumentException("닉네임을 입력해주세요.");
        }

        if (!member.getNickname().equals(newNickname) && memberRepository.existsByNickname(newNickname)) {
            throw new IllegalArgumentException("이미 사용 중인 닉네임입니다.");
        }

        member.updateProfile(
                newNickname,
                req.getName(),
                req.getPhone(),
                req.getProfileImageUrl()
        );

        return MemberResponse.from(member);
    }

    @Transactional
    public MemberResponse updateNickname(Long loginMemberId, Long memberId, MemberDto.UpdateNicknameRequest req) {
        validateSessionMember(loginMemberId, memberId);

        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new IllegalArgumentException("회원을 찾을 수 없습니다."));

        String newNickname = req.getNickname() == null ? null : req.getNickname().trim();

        if (newNickname == null || newNickname.isBlank()) {
            throw new IllegalArgumentException("닉네임을 입력해주세요.");
        }

        if (!member.getNickname().equals(newNickname) && memberRepository.existsByNickname(newNickname)) {
            throw new IllegalArgumentException("이미 사용 중인 닉네임입니다.");
        }

        member.updateProfile(
                newNickname,
                member.getName(),
                member.getPhone(),
                member.getProfileImageUrl()
        );

        return MemberResponse.from(member);
    }

    @Transactional
    public MemberResponse updateProfileImage(Long loginMemberId, Long memberId, MemberDto.UpdateProfileImageRequest req) {
        validateSessionMember(loginMemberId, memberId);

        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new IllegalArgumentException("회원을 찾을 수 없습니다."));

        String profileImageUrl = req.getProfileImageUrl() == null ? null : req.getProfileImageUrl().trim();

        if (profileImageUrl == null || profileImageUrl.isBlank()) {
            throw new IllegalArgumentException("프로필 이미지 값이 없습니다.");
        }

        member.updateProfile(
                member.getNickname(),
                member.getName(),
                member.getPhone(),
                profileImageUrl
        );

        return MemberResponse.from(member);
    }

    @Transactional
    public MemberResponse uploadProfileImage(Long loginMemberId, Long memberId, MultipartFile file) {
        validateSessionMember(loginMemberId, memberId);

        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new IllegalArgumentException("회원을 찾을 수 없습니다."));

        // Profile URLs can be user supplied; they are not proof of file ownership.
        String savedImageUrl = profileImageStorageService.store(file, null);

        member.updateProfile(
                member.getNickname(),
                member.getName(),
                member.getPhone(),
                savedImageUrl
        );

        return MemberResponse.from(member);
    }

    // 자유 컬러피커 대신 고정 팔레트만 허용 — 접근성(대비) 문제와, 임의 문자열이
    // CSS 커스텀 프로퍼티 값으로 그대로 들어가 다른 방문자 화면에서 실행될 수 있는
    // CSS 인젝션 위험을 둘 다 피한다.
    private static final Set<String> ALLOWED_DESIGNER_ACCENT_COLORS = Set.of(
            "#ef4444", "#f97316", "#eab308", "#22c55e",
            "#3b82f6", "#8b5cf6", "#ec4899", "#64748b"
    );

    private static final Set<String> ALLOWED_DESIGNER_BANNER_POSITIONS = Set.of(
            "0% 0%", "50% 0%", "100% 0%",
            "0% 50%", "50% 50%", "100% 50%",
            "0% 100%", "50% 100%", "100% 100%"
    );

    @Transactional
    public MemberResponse updateDesignerAccentColor(Long loginMemberId, Long memberId, String accentColor) {
        validateSessionMember(loginMemberId, memberId);

        if (!ALLOWED_DESIGNER_ACCENT_COLORS.contains(accentColor)) {
            throw new IllegalArgumentException("허용되지 않은 색상입니다.");
        }

        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new IllegalArgumentException("회원을 찾을 수 없습니다."));

        member.updateDesignerAccentColor(accentColor);

        return MemberResponse.from(member);
    }

    @Transactional
    public MemberResponse updateDesignerBannerPosition(Long loginMemberId, Long memberId, String bannerPosition) {
        validateSessionMember(loginMemberId, memberId);

        if (!ALLOWED_DESIGNER_BANNER_POSITIONS.contains(bannerPosition)) {
            throw new IllegalArgumentException("허용되지 않은 배너 위치입니다.");
        }

        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new IllegalArgumentException("회원을 찾을 수 없습니다."));

        member.updateDesignerBannerPosition(bannerPosition);

        return MemberResponse.from(member);
    }

    @Transactional
    public MemberResponse updateDesignerSectionVisibility(
            Long loginMemberId, Long memberId, boolean showProducts, boolean showDesigns) {
        validateSessionMember(loginMemberId, memberId);

        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new IllegalArgumentException("회원을 찾을 수 없습니다."));

        member.updateSectionVisibility(showProducts, showDesigns);

        return MemberResponse.from(member);
    }

    @Transactional
    public MemberResponse updateDesignerBio(Long loginMemberId, Long memberId, String designerBio) {
        validateSessionMember(loginMemberId, memberId);
        if (designerBio != null && (designerBio.length() > 500 || designerBio.contains("<") || designerBio.contains(">"))) {
            throw new IllegalArgumentException("소개글은 HTML 없이 500자 이내의 텍스트로 작성해 주세요.");
        }

        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new IllegalArgumentException("회원을 찾을 수 없습니다."));

        member.updateDesignerBio(designerBio);

        return MemberResponse.from(member);
    }

    @Transactional
    public MemberResponse uploadDesignerBannerImage(Long loginMemberId, Long memberId, MultipartFile file) {
        validateSessionMember(loginMemberId, memberId);

        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new IllegalArgumentException("회원을 찾을 수 없습니다."));

        String savedImageUrl = designerBannerStorageService.store(file, member.getDesignerBannerImageUrl());
        member.updateDesignerBannerImage(savedImageUrl);

        return MemberResponse.from(member);
    }

    @Transactional
    public void changePassword(Long loginMemberId, Long memberId, ChangePasswordRequest req) {
        validateSessionMember(loginMemberId, memberId);

        Member member = memberRepository.findByIdForUpdate(memberId)
                .orElseThrow(() -> new IllegalArgumentException("회원을 찾을 수 없습니다."));

        if (!member.isLocalMember()) {
            throw new IllegalArgumentException("소셜 로그인 계정은 비밀번호 변경이 불가능합니다.");
        }

        if (member.getPassword() == null || !passwordEncoder.matches(req.getCurrentPassword(), member.getPassword())) {
            throw new IllegalArgumentException("현재 비밀번호가 일치하지 않습니다.");
        }

        member.changePassword(passwordEncoder.encode(req.getNewPassword()));
    }

    @Transactional
    public void deleteAccount(Long loginMemberId, Long memberId, DeleteRequest req) {
        validateSessionMember(loginMemberId, memberId);

        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new IllegalArgumentException("회원을 찾을 수 없습니다."));

        if (member.isLocalMember()) {
            if (req.getPassword() == null || req.getPassword().isBlank()) {
                throw new IllegalArgumentException("비밀번호를 입력해주세요.");
            }
            if (member.getPassword() == null || !passwordEncoder.matches(req.getPassword(), member.getPassword())) {
                throw new IllegalArgumentException("비밀번호가 일치하지 않습니다.");
            }
        }

        member.changeStatus(MemberStatus.WITHDRAWN);
    }

    public boolean isEmailDuplicated(String email) {
        return memberRepository.existsByEmail(email);
    }

    public MemberResponse getMyInfo(Long memberId) {
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new IllegalArgumentException("회원을 찾을 수 없습니다."));
        List<String> roles = resolveRoleNames(member.getMemberId());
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
                .roles(roles)
                .admin(hasAdminRole(roles))
                .build();
    }

    public boolean isLocalProviderIdDuplicated(String providerId) {
        return memberRepository.existsByProviderTypeAndProviderId(ProviderType.LOCAL, providerId);
    }

    public boolean isNicknameDuplicated(String nickname) {
        return memberRepository.existsByNickname(nickname);
    }

    public DuplicateCheckResponse checkNicknameDuplicate(String nickname) {
        if (nickname == null || nickname.trim().isEmpty()) {
            throw new IllegalArgumentException("닉네임을 입력해주세요.");
        }

        boolean duplicated = memberRepository.existsByNickname(nickname.trim());
        return DuplicateCheckResponse.builder()
                .duplicated(duplicated)
                .build();
    }

    public List<MemberDto.AddressResponse> getAddresses(Long memberId) {
        return memberAddressRepository.findByMemberMemberIdOrderByIsDefaultDescUpdatedAtDesc(memberId)
                .stream()
                .map(MemberDto.AddressResponse::from)
                .toList();
    }

    @Transactional
    public MemberDto.AddressResponse createAddress(Long memberId, MemberDto.AddressRequest request) {
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new IllegalArgumentException("회원 정보를 찾을 수 없습니다."));

        boolean firstAddress = memberAddressRepository.findByMemberMemberIdOrderByIsDefaultDescUpdatedAtDesc(memberId).isEmpty();
        boolean useDefault = request.isDefault() || firstAddress;
        if (useDefault) {
            clearDefaultAddresses(memberId);
        }

        MemberAddress savedAddress = memberAddressRepository.save(MemberAddress.builder()
                .member(member)
                .recipientName(request.getRecipientName().trim())
                .recipientPhone(request.getRecipientPhone().trim())
                .zipCode(request.getZipCode().trim())
                .address(request.getAddress().trim())
                .detailAddress(normalizeOptional(request.getDetailAddress()))
                .isDefault(useDefault)
                .build());

        return MemberDto.AddressResponse.from(savedAddress);
    }

    @Transactional
    public MemberDto.AddressResponse updateAddress(Long memberId, Long addressId, MemberDto.AddressRequest request) {
        MemberAddress address = memberAddressRepository.findByAddressIdAndMemberMemberId(addressId, memberId)
                .orElseThrow(() -> new IllegalArgumentException("배송지를 찾을 수 없습니다."));

        if (request.isDefault()) {
            clearDefaultAddresses(memberId);
        }

        address.updateAddress(
                request.getRecipientName().trim(),
                request.getRecipientPhone().trim(),
                request.getZipCode().trim(),
                request.getAddress().trim(),
                normalizeOptional(request.getDetailAddress()),
                request.isDefault()
        );

        ensureAtLeastOneDefault(memberId, address);
        return MemberDto.AddressResponse.from(address);
    }

    @Transactional
    public void deleteAddress(Long memberId, Long addressId) {
        MemberAddress address = memberAddressRepository.findByAddressIdAndMemberMemberId(addressId, memberId)
                .orElseThrow(() -> new IllegalArgumentException("배송지를 찾을 수 없습니다."));
        boolean wasDefault = address.isDefault();
        memberAddressRepository.delete(address);
        memberAddressRepository.flush();

        if (wasDefault) {
            memberAddressRepository.findByMemberMemberIdOrderByIsDefaultDescUpdatedAtDesc(memberId)
                    .stream()
                    .findFirst()
                    .ifPresent(nextAddress -> nextAddress.changeDefault(true));
        }
    }

    @Transactional
    public TokenResponse completeSocialSignup(String socialSignupToken, SocialSignupRequest request) {
        Long memberId = requireSocialSignupMemberId(socialSignupToken);
        request.validateConsent();
        validateSocialSignupRequest(request);

        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        if (member.isProfileCompleted()) {
            throw new IllegalArgumentException("이미 가입이 완료된 계정입니다.");
        }

        String nickname = request.getNickname().trim();

        if (memberRepository.existsByNickname(nickname)
                && (member.getNickname() == null || !member.getNickname().equals(nickname))) {
            throw new IllegalArgumentException("이미 사용 중인 닉네임입니다.");
        }

        member.completeSocialSignup(nickname, request.getBirthDate());
        member.recordSignupConsent(request.getAgreementVersion(), request.isAgreeMarketing());
        ensureRoleAssigned(member, RoleName.USER);

        String accessToken = jwtTokenProvider.createAccessToken(
                member.getMemberId(),
                member.getProviderId(),
                member.getEmail(),
                member.getProviderType().name(),
                resolveRoleNames(member.getMemberId()), member.getTokenVersion()
        );

        return new TokenResponse(accessToken);
    }

    public MemberDto.SocialSignupPendingInfoResponse getSocialSignupPendingInfo(String socialSignupToken) {
        Long memberId = requireSocialSignupMemberId(socialSignupToken);

        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        if (member.isProfileCompleted()) {
            throw new IllegalArgumentException("이미 가입이 완료된 계정입니다.");
        }

        return new MemberDto.SocialSignupPendingInfoResponse(member.getEmail(), member.getProviderType().name());
    }

    private Long requireSocialSignupMemberId(String socialSignupToken) {
        Long memberId = jwtTokenProvider.getSocialSignupMemberId(socialSignupToken);
        if (memberId == null) {
            throw new IllegalArgumentException("소셜가입 토큰이 유효하지 않거나 만료되었습니다. 처음부터 다시 로그인해주세요.");
        }
        return memberId;
    }

    private List<String> resolveRoleNames(Long memberId) {
        List<String> roleNames = memberRoleRepository.findRoleNamesByMemberId(memberId).stream()
                .map(RoleName::name)
                .distinct()
                .toList();

        if (roleNames.isEmpty()) {
            return List.of(RoleName.USER.name());
        }

        return roleNames;
    }

    private boolean hasAdminRole(List<String> roles) {
        return roles.stream().anyMatch(RoleName.ADMIN.name()::equalsIgnoreCase);
    }

    private void ensureRoleAssigned(Member member, RoleName roleName) {
        if (memberRoleRepository.existsByMemberMemberIdAndRoleRoleName(member.getMemberId(), roleName)) {
            return;
        }

        Role role = roleRepository.findByRoleName(roleName)
                .orElseGet(() -> roleRepository.save(Role.builder().roleName(roleName).build()));

        memberRoleRepository.save(
                MemberRole.builder()
                        .member(member)
                        .role(role)
                        .build()
        );
    }

    private void validateSessionMember(Long sessionMemberId, Long memberId) {
        if (sessionMemberId == null) {
            throw new CustomException(ErrorCode.UNAUTHENTICATED);
        }

        if (!sessionMemberId.equals(memberId)) {
            throw new IllegalArgumentException("본인만 요청할 수 있습니다.");
        }
    }

    private void validateSignUpRequest(SignUpRequest req) {
        if (req.getProviderId() == null || req.getProviderId().isBlank()) {
            throw new IllegalArgumentException("아이디를 입력해주세요.");
        }

        if (req.getEmail() == null || req.getEmail().isBlank()) {
            throw new IllegalArgumentException("이메일을 입력해주세요.");
        }

        if (req.getPassword() == null || req.getPassword().isBlank()) {
            throw new IllegalArgumentException("비밀번호를 입력해주세요.");
        }

        if (req.getNickname() == null || req.getNickname().isBlank()) {
            throw new IllegalArgumentException("닉네임을 입력해주세요.");
        }
        validateBirthDate(req.getBirthDate());
    }

    private void validateSocialSignupRequest(SocialSignupRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("요청 값이 없습니다.");
        }

        if (request.getNickname() == null || request.getNickname().isBlank()) {
            throw new IllegalArgumentException("nickname은 필수입니다.");
        }
        validateBirthDate(request.getBirthDate());
    }

    private void validateBirthDate(LocalDate birthDate) {
        if (birthDate == null || Member.UNKNOWN_BIRTH_DATE.equals(birthDate)) {
            throw new IllegalArgumentException("생년월일을 입력해주세요.");
        }

        if (birthDate.isAfter(LocalDate.now())) {
            throw new IllegalArgumentException("생년월일은 오늘보다 이후일 수 없습니다.");
        }
    }

    private void clearDefaultAddresses(Long memberId) {
        memberAddressRepository.findByMemberMemberIdOrderByIsDefaultDescUpdatedAtDesc(memberId)
                .forEach(address -> address.changeDefault(false));
    }

    private void ensureAtLeastOneDefault(Long memberId, MemberAddress fallbackAddress) {
        boolean hasDefault = memberAddressRepository.findByMemberMemberIdOrderByIsDefaultDescUpdatedAtDesc(memberId)
                .stream()
                .anyMatch(MemberAddress::isDefault);
        if (!hasDefault) {
            fallbackAddress.changeDefault(true);
        }
    }

    private String normalizeOptional(String value) {
        return value == null ? null : value.trim();
    }
}
