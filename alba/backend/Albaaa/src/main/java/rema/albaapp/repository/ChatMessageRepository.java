package rema.albaapp.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import rema.albaapp.entity.ChatMessage;

import java.util.List;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {
    @Query(value = """
    SELECT cm.*
    FROM chat_message cm
    LEFT JOIN chat_room cr ON cr.id = cm.chat_room_id
    LEFT JOIN workplace w  ON w.id = cr.workplace_id
    WHERE w.id = :workplaceId
    ORDER BY cm.id DESC
    LIMIT :size
    """, nativeQuery = true)
    List<ChatMessage> findRecentByWorkplaceId(@Param("workplaceId") Long workplaceId,
                                              @Param("size") int size);
    // 최신순 페이지네이션
    Page<ChatMessage> findByChatRoom_Workplace_IdOrderByIdDesc(Long workplaceId, Pageable pageable);

    // 커서 기반 (이전 메시지 더보기)
    Page<ChatMessage> findByChatRoom_Workplace_IdAndIdLessThanOrderByIdDesc(Long workplaceId, Long beforeId, Pageable pageable);
}
