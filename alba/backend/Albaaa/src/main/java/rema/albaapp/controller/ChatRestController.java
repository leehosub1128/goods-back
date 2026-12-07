package rema.albaapp.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import rema.albaapp.dto.ChatMessageDto;
import rema.albaapp.entity.ChatMessage;
import rema.albaapp.repository.ChatMessageRepository;

import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/chat")
@RequiredArgsConstructor
public class ChatRestController {

    private final ChatMessageRepository chatMessageRepository;

    /**
     * 지정한 workplace의 최근 N개 채팅 이력을 반환한다.
     * 프론트 요구 포맷에 맞춰 (roomId, sender, content, sentAt(epochMillis))로 매핑.
     * DB는 보통 id DESC로 가져오므로 여기서 오름차순(과거→현재)으로 정렬해 준다.
     */
    @GetMapping("/history/{workplaceId}")
    public ResponseEntity<List<ChatMessageDto>> history(
            @PathVariable Long workplaceId,
            @RequestParam(defaultValue = "50") int size
    ) {
        // 최근 N개 가져오기 (로그에 찍힌 native 쿼리처럼 DESC+LIMIT)
        List<ChatMessage> rows = chatMessageRepository.findRecentByWorkplaceId(workplaceId, size);

        // ⚠️ Stream.toList()는 불변 → 가변 리스트로 수집(collect(Collectors.toList())) 또는 new ArrayList<>(...)
        List<ChatMessageDto> list = rows.stream()
                .map(cm -> {
                    // content 컬럼/필드가 비어 있으면 message 필드 대체 (SQL 로그에 content, message 둘 다 존재)
                    String content = (cm.getContent() != null && !cm.getContent().isBlank())
                            ? cm.getContent()
                            : (cm.getMessage() != null ? cm.getMessage() : "");

                    long sentAt = (cm.getSentTime() != null)
                            ? cm.getSentTime().atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
                            : System.currentTimeMillis();

                    Long roomWorkplaceId = (cm.getChatRoom() != null && cm.getChatRoom().getWorkplace() != null)
                            ? cm.getChatRoom().getWorkplace().getId()
                            : workplaceId;

                    return ChatMessageDto.builder()
                            .roomId(String.valueOf(roomWorkplaceId))
                            .sender(cm.getSender() != null ? cm.getSender() : "unknown")
                            .content(content)
                            .sentAt(sentAt)
                            .build();
                })
                .collect(Collectors.toCollection(ArrayList::new)); // ✅ 가변 리스트

        // 프론트 표시용: 과거 → 현재
        list.sort(Comparator.comparing(ChatMessageDto::getSentAt));

        return ResponseEntity.ok(list);
    }
}
