package rema.albaapp.service;

import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rema.albaapp.dto.AnnouncementDto;
import rema.albaapp.entity.Announcement;
import rema.albaapp.entity.WorkPlace;
import rema.albaapp.repository.AnnouncementRepository;
import rema.albaapp.repository.WorkPlaceRepository;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
@Transactional
@RequiredArgsConstructor
public class AnnouncementService {

    private final AnnouncementRepository announcementRepository;
    private final WorkPlaceRepository workPlaceRepository;
    private final SimpMessagingTemplate messagingTemplate;

    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private String nowStr() { return LocalDateTime.now().format(FMT); }

    /** 컨트롤러에서 기존에 쓰던 시그니처 그대로 유지 */
    public String addAnnouncement(AnnouncementDto request) {
        Long workplaceId = Objects.requireNonNull(request.getWorkplaceId(), "workplaceId is required");
        Announcement saved = createAnnouncement(workplaceId, request);
        return "공지 등록 성공 (id=" + saved.getId() + ")";
    }

    /** 내부 공용: 저장 + 실시간 브로드캐스트(created) */
    public Announcement createAnnouncement(Long workplaceId, AnnouncementDto request) {
        WorkPlace wp = workPlaceRepository.findById(workplaceId)
                .orElseThrow(() -> new IllegalArgumentException("workplace not found: " + workplaceId));

        Announcement saved = announcementRepository.save(
                Announcement.builder()
                        .title(request.getTitle())
                        .content(request.getContent())
                        .createdtime(nowStr()) // 생성 시각 서버에서 보장
                        .workPlace(wp)
                        .build()
        );

        AnnouncementDto out = AnnouncementDto.fromEntity(saved);
        out.setEvent("created");
        messagingTemplate.convertAndSend("/topic/notice.store." + workplaceId, out);

        return saved;
    }

    /** 수정 + 실시간 브로드캐스트(updated) — 수정 시각으로 갱신 */
    public String updateAnnouncement(Long id, AnnouncementDto request) {
        Announcement a = announcementRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("해당 공지사항이 없습니다"));

        a.setTitle(request.getTitle());
        a.setContent(request.getContent());
        a.setCreatedtime(nowStr()); // ✅ 수정 시각으로 갱신 (클라이언트 값 무시)

        Announcement updated = announcementRepository.save(a);

        Long wpId = (updated.getWorkPlace() != null) ? updated.getWorkPlace().getId() : null;
        if (wpId != null) {
            AnnouncementDto out = AnnouncementDto.fromEntity(updated);
            out.setEvent("updated");
            messagingTemplate.convertAndSend("/topic/notice.store." + wpId, out);
        }
        return "공지 수정 성공";
    }

    public List<AnnouncementDto> getAnnouncementsByWorkPlaceId(Long workplaceId) {
        return announcementRepository.findAllByWorkPlaceId(workplaceId).stream()
                .map(AnnouncementDto::fromEntity)
                .collect(Collectors.toList());
    }

    /** 삭제 + 실시간 브로드캐스트(deleted) */
    public void deleteAnnouncement(Long id) {
        Announcement a = announcementRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("공지사항이 존재하지 않습니다"));

        Long workplaceId = (a.getWorkPlace() != null) ? a.getWorkPlace().getId() : null;
        announcementRepository.delete(a);

        if (workplaceId != null) {
            AnnouncementDto out = AnnouncementDto.builder()
                    .id(id)
                    .workplaceId(workplaceId)
                    .event("deleted")
                    .build();
            messagingTemplate.convertAndSend("/topic/notice.store." + workplaceId, out);
        }
    }
}
