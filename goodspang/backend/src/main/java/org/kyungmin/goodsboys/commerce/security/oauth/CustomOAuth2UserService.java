package org.kyungmin.goodsboys.commerce.security.oauth;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.MemberStatus;
import org.kyungmin.goodsboys.commerce.entity.ProviderType;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class CustomOAuth2UserService implements OAuth2UserService<OAuth2UserRequest, OAuth2User> {

    private final MemberRepository memberRepository;

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        DefaultOAuth2UserService delegate = new DefaultOAuth2UserService();
        OAuth2User oauth2User = delegate.loadUser(userRequest);

        String registrationId = userRequest.getClientRegistration().getRegistrationId();
        ProviderType providerType = getProviderType(registrationId);
        OAuth2UserInfo userInfo = getUserInfo(registrationId, oauth2User.getAttributes());

        String providerId = userInfo.getProviderId();
        String email = userInfo.getEmail();
        String name = userInfo.getName();
        String profileImageUrl = userInfo.getProfileImageUrl();

        if (providerId == null || providerId.isBlank()) {
            throw new SocialLoginException("missing_account_id", "소셜 계정 정보를 확인할 수 없습니다. 다시 로그인해 주세요.");
        }

        if (email == null || email.isBlank()) {
            throw new SocialLoginException("missing_email", "소셜 계정의 이메일을 확인할 수 없습니다. 이메일 제공에 동의한 뒤 다시 로그인해 주세요.");
        }

        Optional<Member> memberByProvider = memberRepository.findByProviderTypeAndProviderId(providerType, providerId);

        if (memberByProvider.isPresent()) {
            Member member = memberByProvider.get();

            if (member.getStatus() == MemberStatus.WITHDRAWN || member.getStatus() == MemberStatus.INACTIVE) {
                throw new SocialLoginException("inactive_account", "비활성화된 계정입니다.");
            }

            if ((member.getName() == null || member.getName().isBlank()) && name != null && !name.isBlank()) {
                member.updateSocialInfo(name, profileImageUrl);
            }

            return new CustomOAuth2User(
                    member.getMemberId(),
                    member.getEmail(),
                    member.getProviderId(),
                    member.getProviderType().name(),
                    !member.isProfileCompleted(),
                    List.of(new SimpleGrantedAuthority("ROLE_USER")),
                    oauth2User.getAttributes()
            );
        }
        Optional<Member> memberByEmail = memberRepository.findByEmail(email);

        if (memberByEmail.isPresent()) {
            throw new SocialLoginException(
                    "email_already_registered", "이미 가입된 이메일입니다. 기존 로그인 방식을 이용해 주세요."
            );
        }

        Member newMember = memberRepository.save(
                Member.createSocialMember(
                        providerId,
                        providerType,
                        email,
                        name,
                        profileImageUrl
                )
        );

        return new CustomOAuth2User(
                newMember.getMemberId(),
                newMember.getEmail(),
                newMember.getProviderId(),
                newMember.getProviderType().name(),
                true,
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                oauth2User.getAttributes()
        );
    }

    private ProviderType getProviderType(String registrationId) {
        if ("google".equalsIgnoreCase(registrationId)) {
            return ProviderType.GOOGLE;
        }
        if ("kakao".equalsIgnoreCase(registrationId)) {
            return ProviderType.KAKAO;
        }
        throw new SocialLoginException("unsupported_provider", "지원하지 않는 소셜 로그인입니다.");
    }

    private OAuth2UserInfo getUserInfo(String registrationId, Map<String, Object> attributes) {
        if ("google".equalsIgnoreCase(registrationId)) {
            return new GoogleOAuth2UserInfo(attributes);
        }
        if ("kakao".equalsIgnoreCase(registrationId)) {
            return new KakaoOAuth2UserInfo(attributes);
        }
        throw new SocialLoginException("unsupported_provider", "지원하지 않는 소셜 로그인입니다.");
    }
}
