package org.kyungmin.goodsboys.commerce.security.oauth;

import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;

final class SocialLoginException extends OAuth2AuthenticationException {

    SocialLoginException(String errorCode, String message) {
        super(new OAuth2Error(errorCode), message);
    }
}
