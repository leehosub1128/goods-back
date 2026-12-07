package org.kyungmin.goodsboys.commerce.security.oauth;

import java.util.Map;

public class KakaoOAuth2UserInfo implements OAuth2UserInfo {

    private final Map<String, Object> attributes;

    public KakaoOAuth2UserInfo(Map<String, Object> attributes) {
        this.attributes = attributes;
    }

    @Override
    public String getProviderId() {
        Object id = attributes.get("id");
        return id == null ? null : id.toString();
    }

    @Override
    @SuppressWarnings("unchecked")
    public String getEmail() {
        Object kakaoAccountObj = attributes.get("kakao_account");
        if (!(kakaoAccountObj instanceof Map<?, ?> kakaoAccount)) {
            return null;
        }

        Object email = kakaoAccount.get("email");
        return email == null ? null : email.toString();
    }

    @Override
    @SuppressWarnings("unchecked")
    public String getName() {
        Object kakaoAccountObj = attributes.get("kakao_account");
        if (kakaoAccountObj instanceof Map<?, ?> kakaoAccount) {
            Object profileObj = kakaoAccount.get("profile");
            if (profileObj instanceof Map<?, ?> profile) {
                Object nickname = profile.get("nickname");
                if (nickname != null) {
                    return nickname.toString();
                }
            }
        }

        Object propertiesObj = attributes.get("properties");
        if (propertiesObj instanceof Map<?, ?> properties) {
            Object nickname = properties.get("nickname");
            if (nickname != null) {
                return nickname.toString();
            }
        }

        return null;
    }

    @Override
    @SuppressWarnings("unchecked")
    public String getProfileImageUrl() {
        Object kakaoAccountObj = attributes.get("kakao_account");
        if (kakaoAccountObj instanceof Map<?, ?> kakaoAccount) {
            Object profileObj = kakaoAccount.get("profile");
            if (profileObj instanceof Map<?, ?> profile) {
                Object profileImageUrl = profile.get("profile_image_url");
                if (profileImageUrl != null) {
                    return profileImageUrl.toString();
                }
            }
        }

        Object propertiesObj = attributes.get("properties");
        if (propertiesObj instanceof Map<?, ?> properties) {
            Object profileImage = properties.get("profile_image");
            if (profileImage != null) {
                return profileImage.toString();
            }
        }
        return null;
    }
}