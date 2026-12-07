package org.kyungmin.goodsboys.commerce.security.oauth;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.test.util.ReflectionTestUtils;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class OAuth2FailureHandlerTest {

    private final OAuth2FailureHandler handler = new OAuth2FailureHandler();

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(handler, "frontendUrl", "https://goodspang.example");
    }

    @Test
    void explainsWhenTheEmailAlreadyHasAnAccount() throws Exception {
        assertThat(failureMessage(new SocialLoginException(
                "email_already_registered", "이미 가입된 이메일입니다. 기존 로그인 방식을 이용해 주세요."
        ))).isEqualTo("이미 가입된 이메일입니다. 기존 로그인 방식을 이용해 주세요.");
    }

    @Test
    void explainsHowToRestartWhenTheAuthorizationRequestWasLost() throws Exception {
        assertThat(failureMessage(new OAuth2AuthenticationException("authorization_request_not_found")))
                .contains("로그인 버튼을 눌러 다시 시작해 주세요.");
    }

    @Test
    void keepsProviderDiagnosticsOutOfTheRedirect() throws Exception {
        var failure = new OAuth2AuthenticationException(
                new OAuth2Error("invalid_token_response"), "provider diagnostic with sensitive data");
        assertThat(failureMessage(failure)).isEqualTo("소셜 로그인에 실패했습니다. 다시 시도해 주세요.");
    }

    private String failureMessage(AuthenticationException failure) throws Exception {
        var request = new MockHttpServletRequest("GET", "/api/login/oauth2/code/google");
        var response = new MockHttpServletResponse();
        handler.onAuthenticationFailure(request, response, failure);

        String prefix = "https://goodspang.example/login?error=";
        assertThat(response.getRedirectedUrl()).startsWith(prefix);
        return URLDecoder.decode(response.getRedirectedUrl().substring(prefix.length()), StandardCharsets.UTF_8);
    }
}
