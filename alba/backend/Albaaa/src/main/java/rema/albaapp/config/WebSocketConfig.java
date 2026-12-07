// src/main/java/rema/albaapp/config/WebSocketConfig.java
package rema.albaapp.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
// (필요 시) 인증 인터셉터 import
// import rema.albaapp.config.JwtHandshakeAuthInterceptor; // 예시

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // RN은 네이티브 WS 사용 → /ws/chat
        registry.addEndpoint("/ws/chat")
                .setAllowedOriginPatterns("*");
        // (선택) 웹 브라우저 SockJS 폴백이 필요하면 유지
        registry.addEndpoint("/stomp/chat")
                .setAllowedOriginPatterns("*")
                .withSockJS();

        // (중요) 여기서 **로그 전용** 핸드셰이크 로거/인터셉터는 추가하지 않기.
        //       다만 JWT 인증 인터셉터(JwtHandshakeAuthInterceptor)는 필요하다면 남겨야 함.
        // registry.addEndpoint("/ws/chat").addInterceptors(jwtHandshakeAuthInterceptor);
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.setApplicationDestinationPrefixes("/pub");
        registry.enableSimpleBroker("/topic", "/queue");
        // ※ 심장박동/스케줄러 커스텀은 없어도 기능 동일 (원하면 나중에 다시 넣어도 됨)
        //    .setHeartbeatValue(new long[]{10000,10000}) 등은 “옵션”
    }


    // ↓↓↓ 삭제 대상들 (아래 메서드들이 있었다면 없애기)
    // @Bean StompSubProtocolErrorHandler ...  ← 로그 전용이면 삭제
    // @Bean TaskScheduler ...                 ← 충돌/순환의 주범이었고, 없어도 동작
    // configureClientInboundChannel(...)      ← 로그 인터셉터 참조만 했다면 통째 삭제
    // configureClientOutboundChannel(...)     ← 로그 인터셉터 참조만 했다면 통째 삭제
    // configureWebSocketTransport(...)        ← 순수 로그 목적이었다면 삭제(사이즈 증가 목적이면 유지)
}
