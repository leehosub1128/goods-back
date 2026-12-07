package rema.albaapp.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rema.albaapp.entity.ChatRoom;
import rema.albaapp.entity.WorkPlace;
import rema.albaapp.repository.ChatRoomRepository;
import rema.albaapp.repository.WorkPlaceRepository;

@Service
@RequiredArgsConstructor
public class ChatRoomService {

    private final ChatRoomRepository chatRoomRepository;
    private final WorkPlaceRepository workPlaceRepository;

    @Transactional
    public ChatRoom getOrCreateByWorkplaceId(Long workplaceId) {
        return chatRoomRepository.findByWorkplace_Id(workplaceId)
                .orElseGet(() -> {
                    WorkPlace wp = workPlaceRepository.findById(workplaceId)
                            .orElseThrow(() -> new IllegalArgumentException("WorkPlace not found: " + workplaceId));
                    ChatRoom room = new ChatRoom();
                    room.setWorkplace(wp); // ✅ 필드명 = workplace
                    return chatRoomRepository.save(room);
                });
    }
}
