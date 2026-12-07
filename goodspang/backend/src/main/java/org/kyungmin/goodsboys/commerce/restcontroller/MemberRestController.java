package org.kyungmin.goodsboys.commerce.restcontroller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.commerce.dto.MemberDto;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.AddressRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.AddressResponse;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.ChangePasswordRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.DeleteRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.DuplicateCheckResponse;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.FindIdRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.FindIdResponse;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.FindPasswordRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.LoginRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.LoginResponse;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.MemberResponse;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.PasswordResetCodeRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.PasswordResetVerifyRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.PasswordResetVerifyResponse;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.SignUpRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.SocialSignupPendingInfoResponse;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.SocialSignupRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.TokenResponse;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.UpdateRequest;
import org.kyungmin.goodsboys.commerce.dto.MemberDto.UpdateDesignerBannerPositionRequest;
import org.kyungmin.goodsboys.commerce.service.EmailVerificationService;
import org.kyungmin.goodsboys.commerce.service.MemberService;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/member")
@RequiredArgsConstructor
public class MemberRestController {

    private final MemberService memberService;
    private final EmailVerificationService emailVerificationService;
    private final org.kyungmin.goodsboys.commerce.service.SignupEmailVerificationService signupEmailVerificationService;

    @PostMapping("/signup/email/code")
    public ResponseEntity<ApiResponse<Void>> sendSignupEmail(@Valid @RequestBody MemberDto.SignupEmailRequest req) {
        signupEmailVerificationService.send(req.email());
        return ResponseEntity.ok(ApiResponse.success(null, "인증번호를 발송했습니다. 10분 이내에 입력해주세요."));
    }

    @PostMapping("/signup/email/verify")
    public ResponseEntity<ApiResponse<MemberDto.SignupEmailVerifyResponse>> verifySignupEmail(
            @Valid @RequestBody MemberDto.SignupEmailVerifyRequest req) {
        String token = signupEmailVerificationService.verify(req.email(), req.code());
        return ResponseEntity.ok(ApiResponse.success(new MemberDto.SignupEmailVerifyResponse(token, 600)));
    }

    @Value("${jwt.cookie-name:ACCESS_TOKEN}")
    private String jwtCookieName;

    @Value("${jwt.cookie-secure:false}")
    private boolean jwtCookieSecure;

    @Value("${jwt.cookie-same-site:Lax}")
    private String jwtCookieSameSite;

    @GetMapping("/check-nickname")
    public ResponseEntity<ApiResponse<DuplicateCheckResponse>> checkNickname(@RequestParam String nickname) {
        DuplicateCheckResponse response = memberService.checkNicknameDuplicate(nickname);
        String message = response.isDuplicated() ? "이미 사용 중인 닉네임입니다." : "사용 가능한 닉네임입니다.";
        return ResponseEntity.ok(ApiResponse.success(response, message));
    }

    @GetMapping("/duplicate/email")
    public ResponseEntity<ApiResponse<Boolean>> checkEmailDuplicate(@RequestParam String email) {
        return ResponseEntity.ok(ApiResponse.success(memberService.isEmailDuplicated(email)));
    }

    @GetMapping("/duplicate/provider-id")
    public ResponseEntity<ApiResponse<Boolean>> checkProviderIdDuplicate(@RequestParam String providerId) {
        return ResponseEntity.ok(ApiResponse.success(memberService.isLocalProviderIdDuplicated(providerId)));
    }

    @PostMapping("/signup")
    public ResponseEntity<ApiResponse<MemberResponse>> signUp(@Valid @RequestBody SignUpRequest req) {
        MemberResponse response = memberService.signUp(req);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<LoginResponse>> login(@Valid @RequestBody LoginRequest req) {
        LoginResponse response = memberService.login(req);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, buildAccessTokenCookie(response.getAccessToken()))
                .body(ApiResponse.success(response.withoutToken()));
    }

    @PostMapping("/find-id")
    public ResponseEntity<ApiResponse<FindIdResponse>> findId(@Valid @RequestBody FindIdRequest req) {
        FindIdResponse response = memberService.findId(req);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/find-password")
    public ResponseEntity<ApiResponse<String>> findPassword(@Valid @RequestBody FindPasswordRequest req) {
        memberService.findPassword(req);
        return ResponseEntity.ok(ApiResponse.success("임시 비밀번호가 이메일로 전송되었습니다."));
    }

    @PostMapping("/find-password/code")
    public ResponseEntity<ApiResponse<String>> sendPasswordResetCode(@Valid @RequestBody PasswordResetCodeRequest req) {
        emailVerificationService.sendVerificationCode(req);
        return ResponseEntity.ok(ApiResponse.success("인증 코드가 이메일로 전송되었습니다."));
    }

    @PostMapping("/find-password/verify")
    public ResponseEntity<ApiResponse<PasswordResetVerifyResponse>> verifyPasswordResetCode(
            @Valid @RequestBody PasswordResetVerifyRequest req
    ) {
        PasswordResetVerifyResponse response = emailVerificationService.checkVerificationCode(req);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<MemberResponse>> getMyInfo(
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(memberService.getMyInfo(JwtUserPrincipal.requireMemberId(principal))));
    }

    @PutMapping("/{memberId}")
    public ResponseEntity<ApiResponse<MemberResponse>> update(
            @PathVariable Long memberId,
            @Valid @RequestBody UpdateRequest req,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        MemberResponse response = memberService.update(JwtUserPrincipal.requireMemberId(principal), memberId, req);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PutMapping("/{memberId}/password")
    public ResponseEntity<ApiResponse<String>> changePassword(
            @PathVariable Long memberId,
            @Valid @RequestBody ChangePasswordRequest req,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        memberService.changePassword(JwtUserPrincipal.requireMemberId(principal), memberId, req);
        return ResponseEntity.ok(ApiResponse.success("비밀번호가 변경되었습니다."));
    }

    @PutMapping("/{memberId}/nickname")
    public ResponseEntity<ApiResponse<MemberResponse>> updateNickname(
            @PathVariable Long memberId,
            @Valid @RequestBody MemberDto.UpdateNicknameRequest req,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        MemberResponse response = memberService.updateNickname(JwtUserPrincipal.requireMemberId(principal), memberId, req);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PutMapping("/{memberId}/profile-image")
    public ResponseEntity<ApiResponse<MemberResponse>> updateProfileImage(
            @PathVariable Long memberId,
            @Valid @RequestBody MemberDto.UpdateProfileImageRequest req,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        MemberResponse response = memberService.updateProfileImage(JwtUserPrincipal.requireMemberId(principal), memberId, req);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping(value = "/{memberId}/profile-image/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<MemberResponse>> uploadProfileImage(
            @PathVariable Long memberId,
            @RequestPart("file") MultipartFile file,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        MemberResponse response = memberService.uploadProfileImage(JwtUserPrincipal.requireMemberId(principal), memberId, file);
        return ResponseEntity.ok(ApiResponse.success(response, "프로필 사진이 변경되었습니다."));
    }

    @PutMapping("/{memberId}/designer-accent-color")
    public ResponseEntity<ApiResponse<MemberResponse>> updateDesignerAccentColor(
            @PathVariable Long memberId,
            @Valid @RequestBody MemberDto.UpdateDesignerAccentColorRequest req,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        MemberResponse response = memberService.updateDesignerAccentColor(
                JwtUserPrincipal.requireMemberId(principal), memberId, req.getAccentColor());
        return ResponseEntity.ok(ApiResponse.success(response, "포인트 컬러가 변경되었습니다."));
    }

    @PutMapping("/{memberId}/designer-banner-position")
    public ResponseEntity<ApiResponse<MemberResponse>> updateDesignerBannerPosition(
            @PathVariable Long memberId,
            @Valid @RequestBody UpdateDesignerBannerPositionRequest req,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        MemberResponse response = memberService.updateDesignerBannerPosition(
                JwtUserPrincipal.requireMemberId(principal), memberId, req.getBannerPosition());
        return ResponseEntity.ok(ApiResponse.success(response, "배너 초점 위치가 변경되었습니다."));
    }

    @PutMapping("/{memberId}/designer-section-visibility")
    public ResponseEntity<ApiResponse<MemberResponse>> updateDesignerSectionVisibility(
            @PathVariable Long memberId,
            @Valid @RequestBody MemberDto.UpdateSectionVisibilityRequest req,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        MemberResponse response = memberService.updateDesignerSectionVisibility(
                JwtUserPrincipal.requireMemberId(principal), memberId, req.getShowProducts(), req.getShowDesigns());
        return ResponseEntity.ok(ApiResponse.success(response, "섹션 노출 설정이 변경되었습니다."));
    }

    @PutMapping("/{memberId}/designer-bio")
    public ResponseEntity<ApiResponse<MemberResponse>> updateDesignerBio(
            @PathVariable Long memberId,
            @Valid @RequestBody MemberDto.UpdateDesignerBioRequest req,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        MemberResponse response = memberService.updateDesignerBio(
                JwtUserPrincipal.requireMemberId(principal), memberId, req.getDesignerBio());
        return ResponseEntity.ok(ApiResponse.success(response, "소개글이 변경되었습니다."));
    }

    @PostMapping(value = "/{memberId}/designer-banner/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<MemberResponse>> uploadDesignerBanner(
            @PathVariable Long memberId,
            @RequestPart("file") MultipartFile file,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        MemberResponse response = memberService.uploadDesignerBannerImage(JwtUserPrincipal.requireMemberId(principal), memberId, file);
        return ResponseEntity.ok(ApiResponse.success(response, "배너 이미지가 변경되었습니다."));
    }

    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<String>> logout() {
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, clearAccessTokenCookie())
                .header(HttpHeaders.SET_COOKIE, clearSocialSignupTokenCookie())
                .body(ApiResponse.success("로그아웃 되었습니다."));
    }

    @DeleteMapping("/{memberId}")
    public ResponseEntity<ApiResponse<String>> deleteAccount(
            @PathVariable Long memberId,
            @Valid @RequestBody DeleteRequest req,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        memberService.deleteAccount(JwtUserPrincipal.requireMemberId(principal), memberId, req);
        return ResponseEntity.ok(ApiResponse.success("회원 탈퇴가 완료되었습니다."));
    }

    @GetMapping("/addresses")
    public ResponseEntity<ApiResponse<List<AddressResponse>>> getAddresses(
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(memberService.getAddresses(JwtUserPrincipal.requireMemberId(principal))));
    }

    @PostMapping("/addresses")
    public ResponseEntity<ApiResponse<AddressResponse>> createAddress(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @Valid @RequestBody AddressRequest request
    ) {
        AddressResponse response = memberService.createAddress(JwtUserPrincipal.requireMemberId(principal), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @PutMapping("/addresses/{addressId}")
    public ResponseEntity<ApiResponse<AddressResponse>> updateAddress(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @PathVariable Long addressId,
            @Valid @RequestBody AddressRequest request
    ) {
        AddressResponse response = memberService.updateAddress(JwtUserPrincipal.requireMemberId(principal), addressId, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/addresses/{addressId}")
    public ResponseEntity<ApiResponse<Void>> deleteAddress(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @PathVariable Long addressId
    ) {
        memberService.deleteAddress(JwtUserPrincipal.requireMemberId(principal), addressId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @PostMapping("/social/complete-signup")
    public ResponseEntity<ApiResponse<TokenResponse>> completeSocialSignup(
            @RequestBody SocialSignupRequest request,
            @CookieValue(value = "SOCIAL_SIGNUP_TOKEN", required = false) String socialSignupToken
    ) {
        TokenResponse tokenResponse = memberService.completeSocialSignup(socialSignupToken, request);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, buildAccessTokenCookie(tokenResponse.getAccessToken()))
                .header(HttpHeaders.SET_COOKIE, clearSocialSignupTokenCookie())
                .body(ApiResponse.success(new TokenResponse(null)));
    }

    @GetMapping("/social/pending-info")
    public ResponseEntity<ApiResponse<SocialSignupPendingInfoResponse>> getSocialSignupPendingInfo(
            @CookieValue(value = "SOCIAL_SIGNUP_TOKEN", required = false) String socialSignupToken
    ) {
        return ResponseEntity.ok(ApiResponse.success(memberService.getSocialSignupPendingInfo(socialSignupToken)));
    }

    private String buildAccessTokenCookie(String token) {
        String securePart = jwtCookieSecure ? "; Secure" : "";
        return String.format(
                "%s=%s; Max-Age=%d; Path=/; HttpOnly; SameSite=%s%s",
                jwtCookieName,
                token,
                24 * 60 * 60,
                jwtCookieSameSite,
                securePart
        );
    }

    private String clearAccessTokenCookie() {
        String securePart = jwtCookieSecure ? "; Secure" : "";
        return String.format(
                "%s=; Max-Age=0; Path=/; HttpOnly; SameSite=%s%s",
                jwtCookieName,
                jwtCookieSameSite,
                securePart
        );
    }

    private String clearSocialSignupTokenCookie() {
        String securePart = jwtCookieSecure ? "; Secure" : "";
        return String.format(
                "%s=; Max-Age=0; Path=/; HttpOnly; SameSite=%s%s",
                "SOCIAL_SIGNUP_TOKEN",
                jwtCookieSameSite,
                securePart
        );
    }
}
