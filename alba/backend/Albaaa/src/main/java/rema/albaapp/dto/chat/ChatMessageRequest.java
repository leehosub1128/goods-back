package rema.albaapp.dto.chat;

import lombok.Getter;
import lombok.Setter;

@Getter @Setter
public class ChatMessageRequest {
    private String roomId;   // 프론트에서 문자열로 보내니 여기도 String
    private String sender;
    private String content;
}

@Getter @Setter
class ChatMessageResponse {
    private String roomId;   // 구독 토픽의 {roomId} = workplaceId 로 유지
    private String sender;
    private String content;
    private long   sentAt;   // epoch millis
}
