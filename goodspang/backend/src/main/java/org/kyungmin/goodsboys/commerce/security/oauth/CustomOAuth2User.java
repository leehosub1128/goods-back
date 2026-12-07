package org.kyungmin.goodsboys.commerce.security.oauth;

import lombok.Builder;
import lombok.Getter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.core.user.OAuth2User;

import java.util.Collection;
import java.util.Map;

@Getter
public class CustomOAuth2User implements OAuth2User {

    private final Long memberId;
    private final String email;
    private final String providerId;
    private final String providerType;
    private final boolean newUser;
    private final Collection<? extends GrantedAuthority> authorities;
    private final Map<String, Object> attributes;

    public CustomOAuth2User(Long memberId,
                            String email,
                            String providerId,
                            String providerType,
                            boolean newUser,
                            Collection<? extends GrantedAuthority> authorities,
                            Map<String, Object> attributes) {
        this.memberId = memberId;
        this.email = email;
        this.providerId = providerId;
        this.providerType = providerType;
        this.newUser = newUser;
        this.authorities = authorities;
        this.attributes = attributes;
    }

    public CustomOAuth2User(String email,
                            String providerId,
                            String providerType,
                            boolean newUser,
                            Collection<? extends GrantedAuthority> authorities,
                            Map<String, Object> attributes) {
        this.memberId = null;
        this.email = email;
        this.providerId = providerId;
        this.providerType = providerType;
        this.newUser = newUser;
        this.authorities = authorities;
        this.attributes = attributes;
    }

    @Override
    public String getName() {
        return email;
    }
}