package org.kyungmin.goodsboys.commerce.security.oauth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

@Component
@Slf4j
public class OAuth2FailureHandler implements AuthenticationFailureHandler {

    private static final String DEFAULT_MESSAGE = "소셜 로그인에 실패했습니다. 다시 시도해 주세요.";

    @Value("${app.frontend-url}")
    private String frontendUrl;

    @Override
    public void onAuthenticationFailure(HttpServletRequest request,
                                        HttpServletResponse response,
                                        AuthenticationException exception) throws IOException {

        String reason = failureReason(exception);
        String message = switch (reason) {
            case "authorization_request_not_found", "invalid_state_parameter" ->
                    "로그인 요청이 만료되었거나 확인할 수 없습니다. 로그인 버튼을 눌러 다시 시작해 주세요.";
            case "access_denied" -> "소셜 로그인이 취소되었습니다.";
            default -> exception instanceof SocialLoginException ? exception.getMessage() : DEFAULT_MESSAGE;
        };

        String callback = request.getRequestURI();
        String provider = callback.endsWith("/google") ? "google" : callback.endsWith("/kakao") ? "kakao" : "unknown";
        log.info("Social login failed (provider={}, reason={})", provider, reason);
        String redirectUrl = frontendUrl + "/login?error=" +
                URLEncoder.encode(message, StandardCharsets.UTF_8);

        response.sendRedirect(redirectUrl);
    }

    private String failureReason(AuthenticationException exception) {
        if (exception instanceof SocialLoginException failure) {
            return failure.getError().getErrorCode();
        }
        if (exception instanceof OAuth2AuthenticationException failure) {
            return switch (failure.getError().getErrorCode()) {
                case "authorization_request_not_found", "invalid_state_parameter", "access_denied",
                     "invalid_token_response", "invalid_grant", "invalid_client", "invalid_user_info_response" ->
                        failure.getError().getErrorCode();
                default -> "provider_error";
            };
        }
        return "authentication_error";
    }
}
