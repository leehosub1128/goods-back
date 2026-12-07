package org.kyungmin.goodsboys.commerce.security.oauth;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtTokenProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.List;

@Component
@RequiredArgsConstructor
public class OAuth2SuccessHandler implements AuthenticationSuccessHandler {

    private final JwtTokenProvider jwtTokenProvider;
    private final org.kyungmin.goodsboys.commerce.repository.MemberRepository members;

    private static final String SOCIAL_SIGNUP_COOKIE_NAME = "SOCIAL_SIGNUP_TOKEN";

    @Value("${app.frontend-url}")
    private String frontendUrl;

    @Value("${jwt.cookie-name:ACCESS_TOKEN}")
    private String jwtCookieName;

    @Value("${jwt.cookie-secure:false}")
    private boolean jwtCookieSecure;

    @Value("${jwt.cookie-same-site:Lax}")
    private String jwtCookieSameSite;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request,
                                        HttpServletResponse response,
                                        Authentication authentication) throws IOException, ServletException {

        CustomOAuth2User customOAuth2User = (CustomOAuth2User) authentication.getPrincipal();

        if (customOAuth2User.isNewUser()) {
            String socialSignupToken = jwtTokenProvider.createSocialSignupToken(customOAuth2User.getMemberId());
            response.addHeader("Set-Cookie", buildSocialSignupTokenCookie(socialSignupToken));
            response.sendRedirect(frontendUrl + "/social/signup");
            return;
        }

        String accessToken = jwtTokenProvider.createAccessToken(
                customOAuth2User.getMemberId(),
                customOAuth2User.getProviderId(),
                customOAuth2User.getEmail(),
                customOAuth2User.getProviderType(),
                resolveRoleNames(authentication), members.findById(customOAuth2User.getMemberId()).orElseThrow().getTokenVersion()
        );

        response.addHeader("Set-Cookie", buildAccessTokenCookie(accessToken));
        response.addHeader("Set-Cookie", clearSocialSignupTokenCookie());

        String redirectUrl = frontendUrl + "/social/callback";

        response.sendRedirect(redirectUrl);
    }

    private List<String> resolveRoleNames(Authentication authentication) {
        List<String> roles = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .map(authority -> authority.startsWith("ROLE_") ? authority.substring(5) : authority)
                .distinct()
                .toList();

        if (roles.isEmpty()) {
            return List.of("USER");
        }

        return roles;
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

    private String buildSocialSignupTokenCookie(String token) {
        String securePart = jwtCookieSecure ? "; Secure" : "";
        return String.format(
                "%s=%s; Max-Age=%d; Path=/; HttpOnly; SameSite=%s%s",
                SOCIAL_SIGNUP_COOKIE_NAME,
                token,
                10 * 60,
                jwtCookieSameSite,
                securePart
        );
    }

    private String clearSocialSignupTokenCookie() {
        String securePart = jwtCookieSecure ? "; Secure" : "";
        return String.format(
                "%s=; Max-Age=0; Path=/; HttpOnly; SameSite=%s%s",
                SOCIAL_SIGNUP_COOKIE_NAME,
                jwtCookieSameSite,
                securePart
        );
    }
}
