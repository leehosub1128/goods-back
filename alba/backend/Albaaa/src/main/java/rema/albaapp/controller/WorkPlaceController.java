package rema.albaapp.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import rema.albaapp.dto.WorkPlaceDto;
import rema.albaapp.entity.Member;
import rema.albaapp.service.WorkPlaceService;

import java.util.List;

@RestController
@RequestMapping("/workplace")
@RequiredArgsConstructor
public class WorkPlaceController {

    private final WorkPlaceService workPlaceService;

    // 사장: 매장 등록 (+ 자동 Employment 조인)
    @PostMapping("/add")
    public ResponseEntity<String> addWorkPlace(@Valid @RequestBody WorkPlaceDto request,
                                               @AuthenticationPrincipal Member loginMember) {
        String message = workPlaceService.addWorkPlace(request, loginMember);
        return ResponseEntity.ok(message);
    }

    // 내 대표(현재 선택) 매장 조회
    @GetMapping("/my")
    public ResponseEntity<WorkPlaceDto> getMyWorkPlace(@AuthenticationPrincipal Member loginMember) {
        if (loginMember == null || loginMember.getId() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (loginMember.getWorkPlace() == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }
        WorkPlaceDto wp = workPlaceService.getWorkPlaceById(loginMember.getWorkPlace().getId());
        return ResponseEntity.ok(wp);
    }

    // ✅ 내가 속한 모든 매장 목록
    @GetMapping("/mine")
    public ResponseEntity<List<WorkPlaceDto>> getMyWorkPlaces(@AuthenticationPrincipal Member loginMember) {
        if (loginMember == null || loginMember.getId() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        List<WorkPlaceDto> list = workPlaceService.listMyWorkPlaces(loginMember);
        return ResponseEntity.ok(list);
    }

    // 매장 ID로 매장 정보 조회
    @GetMapping("/{id}")
    public ResponseEntity<WorkPlaceDto> getWorkPlace(@PathVariable Long id) {
        WorkPlaceDto workplace = workPlaceService.getWorkPlaceById(id);
        return ResponseEntity.ok(workplace);
    }

    @PutMapping("/{id}")
    public ResponseEntity<String> updateWorkPlace(@PathVariable Long id,
                                                  @Valid @RequestBody WorkPlaceDto request) {
        String message = workPlaceService.updateWorkPlace(id, request);
        return ResponseEntity.ok(message);
    }

    // ✅ 안전 삭제 (친절 에러 처리)
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteWorkPlace(@PathVariable Long id) {
        try {
            workPlaceService.deleteWorkPlace(id);
            return ResponseEntity.ok("매장 삭제 완료");
        } catch (IllegalStateException ex) {
            // 아직 다른 FK가 남아 있을 때(예: 근태/스케줄 등)
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body("직원/연결 데이터가 남아 있어 삭제할 수 없습니다. 관련 데이터를 먼저 정리해 주세요.");
        }
    }
}
