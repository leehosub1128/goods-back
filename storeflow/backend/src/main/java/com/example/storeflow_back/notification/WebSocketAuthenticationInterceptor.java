package com.example.storeflow_back.notification;

import com.example.storeflow_back.config.jwt.JwtTokenProvider;
import com.example.storeflow_back.config.jwt.JwtUserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

import java.security.Principal;

@Component
@RequiredArgsConstructor
public class WebSocketAuthenticationInterceptor implements ChannelInterceptor {

    private static final String USER_QUEUE = "/user/queue/notifications";
    private static final String STORE_UPDATES_QUEUE = "/user/queue/store-updates";

    private final JwtTokenProvider tokens;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor headers = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (headers == null) {
            return message;
        }
        if (headers.getCommand() == StompCommand.CONNECT) {
            headers.setUser(authenticate(headers));
        }
        if (headers.getCommand() == StompCommand.SEND) {
            throw new AccessDeniedException("클라이언트 알림 전송은 허용되지 않습니다.");
        }
        if (headers.getCommand() == StompCommand.SUBSCRIBE
                && !USER_QUEUE.equals(headers.getDestination())
                && !STORE_UPDATES_QUEUE.equals(headers.getDestination())) {
            throw new AccessDeniedException("허용되지 않은 구독 경로입니다.");
        }
        return message;
    }

    private Principal authenticate(StompHeaderAccessor headers) {
        String authorization = headers.getFirstNativeHeader("Authorization");
        String token = authorization != null && authorization.startsWith("Bearer ")
                ? authorization.substring(7)
                : null;
        Authentication authentication = token == null ? null : tokens.getAuthentication(token);
        if (authentication == null || !(authentication.getPrincipal() instanceof JwtUserPrincipal principal)) {
            throw new AccessDeniedException("유효한 인증 토큰이 필요합니다.");
        }
        return () -> String.valueOf(principal.memberId());
    }
}
