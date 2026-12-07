package com.example.storeflow_back.notification;

import com.example.storeflow_back.config.jwt.JwtTokenProvider;
import com.example.storeflow_back.config.jwt.JwtUserPrincipal;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class WebSocketAuthenticationInterceptorTests {

    @Test
    void connectRequiresValidBearerToken() {
        JwtTokenProvider tokens = mock(JwtTokenProvider.class);
        var authentication = UsernamePasswordAuthenticationToken.authenticated(
                new JwtUserPrincipal(7L), null, List.of()
        );
        when(tokens.getAuthentication("valid")).thenReturn(authentication);
        var interceptor = new WebSocketAuthenticationInterceptor(tokens);
        StompHeaderAccessor headers = StompHeaderAccessor.create(StompCommand.CONNECT);
        headers.setNativeHeader("Authorization", "Bearer valid");

        interceptor.preSend(message(headers), mock(MessageChannel.class));

        assertEquals("7", headers.getUser().getName());
    }

    @Test
    void connectRejectsMissingAndForgedTokens() {
        JwtTokenProvider tokens = mock(JwtTokenProvider.class);
        var interceptor = new WebSocketAuthenticationInterceptor(tokens);
        StompHeaderAccessor missing = StompHeaderAccessor.create(StompCommand.CONNECT);
        StompHeaderAccessor forged = StompHeaderAccessor.create(StompCommand.CONNECT);
        forged.setNativeHeader("Authorization", "Bearer forged");

        assertThrows(AccessDeniedException.class,
                () -> interceptor.preSend(message(missing), mock(MessageChannel.class)));
        assertThrows(AccessDeniedException.class,
                () -> interceptor.preSend(message(forged), mock(MessageChannel.class)));
    }

    @Test
    void subscriptionsAreRestrictedToOwnUserQueueAlias() {
        var interceptor = new WebSocketAuthenticationInterceptor(mock(JwtTokenProvider.class));
        StompHeaderAccessor own = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        own.setDestination("/user/queue/notifications");
        StompHeaderAccessor other = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        other.setDestination("/user/99/queue/notifications");

        interceptor.preSend(message(own), mock(MessageChannel.class));

        StompHeaderAccessor updates = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        updates.setDestination("/user/queue/store-updates");
        interceptor.preSend(message(updates), mock(MessageChannel.class));

        assertThrows(AccessDeniedException.class,
                () -> interceptor.preSend(message(other), mock(MessageChannel.class)));
    }

    @Test
    void clientCannotForgeNotifications() {
        var interceptor = new WebSocketAuthenticationInterceptor(mock(JwtTokenProvider.class));
        var headers = StompHeaderAccessor.create(StompCommand.SEND);
        headers.setDestination("/user/99/queue/notifications");
        assertThrows(AccessDeniedException.class,
                () -> interceptor.preSend(message(headers), mock(MessageChannel.class)));
    }

    private Message<byte[]> message(StompHeaderAccessor headers) {
        headers.setLeaveMutable(true);
        return org.springframework.messaging.support.MessageBuilder
                .createMessage(new byte[0], headers.getMessageHeaders());
    }
}
