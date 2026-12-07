package rema.albaapp.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;
import rema.albaapp.dto.ChatMessageDto;
import rema.albaapp.dto.AnnouncementDto;
import rema.albaapp.entity.ChatMessage;
import rema.albaapp.entity.ChatRoom;
import rema.albaapp.repository.ChatMessageRepository;
import rema.albaapp.service.ChatRoomService;
import rema.albaapp.service.AnnouncementService;

import java.time.LocalDateTime;

@Controller
@RequiredArgsConstructor
public class WebSocketController {

    private final SimpMessagingTemplate messagingTemplate;
    private final ChatRoomService chatRoomService;
    private final ChatMessageRepository chatMessageRepository;
    private final AnnouncementService announcementService;

    // ====== 채팅 (기존 유지) ======
    // 발행: /pub/chat.send.{workplaceId}
    // 구독: /topic/chat.room.{workplaceId}
    @MessageMapping("/chat.send.{workplaceId}")
    public void sendMessage(@DestinationVariable("workplaceId") Long workplaceId,
                            @Payload ChatMessageDto req) {
        ChatRoom room = chatRoomService.getOrCreateByWorkplaceId(workplaceId);

        ChatMessage entity = new ChatMessage();
        entity.setChatRoom(room);
        entity.setSender(req.getSender());
        entity.setContent(req.getContent());
        try { entity.setMessage(req.getContent()); } catch (Exception ignored) {}
        entity.setSentTime(LocalDateTime.now());

        ChatMessage saved = chatMessageRepository.save(entity);
        ChatMessageDto out = ChatMessageDto.fromEntity(workplaceId, saved);
        messagingTemplate.convertAndSend("/topic/chat.room." + workplaceId, out);
    }

    // ====== 공지 (신규) ======
    // 발행: /pub/notice.new.{workplaceId}
    // 브로드캐스트: /topic/notice.store.{workplaceId} (서비스에서 처리)
    @MessageMapping("/notice.new.{workplaceId}")
    public void publishNotice(@DestinationVariable("workplaceId") Long workplaceId,
                              @Payload AnnouncementDto req) {
        req.setWorkplaceId(workplaceId); // 안전 주입
        announcementService.createAnnouncement(workplaceId, req);
    }
}
