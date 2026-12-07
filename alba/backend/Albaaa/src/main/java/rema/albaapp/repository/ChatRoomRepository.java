package rema.albaapp.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import rema.albaapp.entity.ChatRoom;

import java.util.List;
import java.util.Optional;

public interface ChatRoomRepository extends JpaRepository<ChatRoom, Long> {

    // ✅ 연관키(workplace.id)로 조회 — 메서드 명에는 언더스코어로 단계 구분

    List<ChatRoom> findAllByWorkplace_Id(Long workplaceId);
    List<ChatRoom> findAllByWorkplaceId(Long workplaceId);
    Optional<ChatRoom> findByWorkplace_Id(Long workplaceId);
}
