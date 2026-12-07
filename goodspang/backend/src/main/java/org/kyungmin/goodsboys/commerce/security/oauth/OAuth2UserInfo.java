package org.kyungmin.goodsboys.commerce.security.oauth;

public interface OAuth2UserInfo {

    String getProviderId();

    String getEmail();

    String getName();

    String getProfileImageUrl();
}