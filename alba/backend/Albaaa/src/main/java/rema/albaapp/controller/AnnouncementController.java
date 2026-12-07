package rema.albaapp.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import rema.albaapp.dto.AnnouncementDto;
import rema.albaapp.service.AnnouncementService;

import java.util.List;

@RestController
@RequestMapping("/announcement")
@RequiredArgsConstructor
public class AnnouncementController {
    private final AnnouncementService announcementService;

    /** ====== 기존 호환 경로 (POST /announcement/add) ====== */
    @PostMapping("/add")
    public ResponseEntity<String> addannouncement(@Valid @RequestBody AnnouncementDto request){
        String message = announcementService.addAnnouncement(request);
        return ResponseEntity.ok(message);
    }

    /** ====== 기존 호환 경로 (GET /announcement/workplace/{workplaceid}) ====== */
    @GetMapping("/workplace/{workplaceid}")
    public ResponseEntity<List<AnnouncementDto>> getAnnouncementsCompat(@PathVariable("workplaceid") Long workplaceId) {
        List<AnnouncementDto> announcements = announcementService.getAnnouncementsByWorkPlaceId(workplaceId);
        return ResponseEntity.ok(announcements);
    }

    /** ====== 신규 경로 (POST /announcement) ====== */
    @PostMapping
    public ResponseEntity<String> addAnnouncementNew(@Valid @RequestBody AnnouncementDto request) {
        String msg = announcementService.addAnnouncement(request);
        return ResponseEntity.ok(msg);
    }

    /** ====== 신규 경로 (GET /announcement/{workplaceId}) ====== */
    @GetMapping("/{workplaceId}")
    public ResponseEntity<List<AnnouncementDto>> getAnnouncements(@PathVariable Long workplaceId) {
        List<AnnouncementDto> announcements = announcementService.getAnnouncementsByWorkPlaceId(workplaceId);
        return ResponseEntity.ok(announcements);
    }

    /** ====== 수정 ====== */
    @PutMapping("/{id}")
    public ResponseEntity<String> updateAnnouncement(@PathVariable Long id, @Valid @RequestBody AnnouncementDto request) {
        String message = announcementService.updateAnnouncement(id, request);
        return ResponseEntity.ok(message);
    }

    /** ====== 삭제: @RequestBody 제거 (버그 픽스) ====== */
    @DeleteMapping("/{id}")
    public ResponseEntity<String> deleteAnnouncement(@PathVariable Long id) {
        announcementService.deleteAnnouncement(id);
        return ResponseEntity.ok("공지사항 삭제 완료");
    }
}
