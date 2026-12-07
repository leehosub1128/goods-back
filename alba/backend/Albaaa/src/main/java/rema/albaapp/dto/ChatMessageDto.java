package rema.albaapp.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import rema.albaapp.entity.ChatMessage;

import java.time.ZoneId;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ChatMessageDto {
    private String roomId;   // 구독 토픽의 {workplaceId}
    private String sender;
    private String content;
    private long   sentAt;   // epoch millis

    public static ChatMessageDto fromEntity(Long workplaceId, ChatMessage e) {
        long ts = e.getSentTime() != null
                ? e.getSentTime().atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
                : System.currentTimeMillis();
        return ChatMessageDto.builder()
                .roomId(String.valueOf(workplaceId))
                .sender(e.getSender())
                .content(e.getContent() != null ? e.getContent() : e.getMessage())
                .sentAt(ts)
                .build();
    }
}
