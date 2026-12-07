package rema.albaapp.config;

import org.springframework.beans.factory.annotation.Value;        // ✅ 이거!
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

//@Configuration
@EnableWebSocketMessageBroker
public class StompWebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Value("${stomp.relay.host:localhost}")
    private String relayHost;

    @Value("${stomp.relay.port:61613}")
    private int relayPort; // int로 두면 타입 변환 안정적

    @Value("${stomp.relay.login}")
    private String relayLogin;

    @Value("${stomp.relay.passcode}")
    private String relayPasscode;

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // RN에서 SockJS 사용
        registry.addEndpoint("/stomp/chat").setAllowedOriginPatterns("*").withSockJS();
        // 🔎 Postman/WebSocket 테스트 쉽게 하려면 네이티브 WS도 하나 더 열어두기 (옵션)
        registry.addEndpoint("/ws/chat").setAllowedOriginPatterns("*");
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.setApplicationDestinationPrefixes("/pub");
        registry.setUserDestinationPrefix("/user");
        registry.enableStompBrokerRelay("/topic", "/queue", "/exchange", "/amq/queue")
                .setRelayHost(relayHost)
                .setRelayPort(relayPort)
                .setClientLogin(relayLogin)
                .setClientPasscode(relayPasscode);
    }
}
