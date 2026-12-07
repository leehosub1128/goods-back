package rema.albaapp.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import rema.albaapp.dto.EmploymentLookupDto;
import rema.albaapp.dto.JoinWorkplaceRequest;
import rema.albaapp.entity.Employment;
import rema.albaapp.entity.Member;
import rema.albaapp.service.EmploymentService;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/employment")
@RequiredArgsConstructor
public class EmploymentController {

    private final EmploymentService employmentService;

    @PostMapping("/join")
    public ResponseEntity<?> join(@Valid @RequestBody JoinWorkplaceRequest request,
                                  Authentication auth) {
        if (auth == null || !auth.isAuthenticated()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "인증 정보가 없습니다."));
        }

        Object principal = auth.getPrincipal();
        String userId = (principal instanceof Member) ? ((Member) principal).getUserId() : auth.getName();

        Employment saved = employmentService.joinByCode(userId, request.getCode());

        return ResponseEntity.ok(Map.of(
                "success", true,
                "workplaceId", saved.getWorkPlace().getId(),
                "workplaceName", saved.getWorkPlace().getName()
        ));
    }

    @GetMapping("/workplace/{id}")
    public ResponseEntity<List<Employment>> getEmploymentsByWorkPlace(@PathVariable("id") Long workPlaceId) {
        List<Employment> employments = employmentService.getEmploymentsByWorkPlace(workPlaceId);
        return ResponseEntity.ok(employments);
    }

    /** 🔎 이름 포함 얇은 조회: 알바만 노출(사장 제외) */
    @GetMapping("/lookup/{workplaceId}")
    public ResponseEntity<List<EmploymentLookupDto>> lookupByWorkplace(@PathVariable Long workplaceId) {
        List<EmploymentLookupDto> out = employmentService.getEmploymentsByWorkPlace(workplaceId)
                .stream()
                .filter(e -> e.getMember() != null && e.getMember().getRole() != null
                        && "ALBA".equalsIgnoreCase(e.getMember().getRole().name()))
                .map(e -> EmploymentLookupDto.builder()
                        .employmentId(e.getId())
                        .memberId(e.getMember().getId())
                        .memberName(e.getMember().getName())
                        .build())
                .collect(Collectors.toList());
        return ResponseEntity.ok(out);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<?> handleIllegalArgument(IllegalArgumentException e) {
        return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
    }
}
