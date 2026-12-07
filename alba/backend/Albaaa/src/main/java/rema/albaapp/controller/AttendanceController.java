package rema.albaapp.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.annotation.*;
import rema.albaapp.dto.QrCheckInRequest;
import rema.albaapp.dto.QrCheckInResponse;
import rema.albaapp.service.AttendanceService;
import java.util.Map;

@RestController
@RequestMapping("/attendance")
@RequiredArgsConstructor
public class AttendanceController {

    private final AttendanceService attendanceService;

    // ✅ JWT 없이도 동작: body.userId + body.qr 로 체크인
    @PostMapping("/checkin")
    public ResponseEntity<QrCheckInResponse> checkIn(@RequestBody QrCheckInRequest req) {
        try {
            QrCheckInResponse res = attendanceService.checkIn(req.getUserId(), req.getQr());
            return ResponseEntity.ok(res);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(new QrCheckInResponse(e.getMessage(), null, null));
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(new QrCheckInResponse(e.getMessage(), null, null));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(new QrCheckInResponse(e.getMessage(), null, null));
        }
    }

    // ✅ 퇴근 처리
    @PostMapping("/clock-out")
    public ResponseEntity<?> clockOut(@RequestBody Map<String, Long> req) {

        Long memberId = req.get("memberId");
        Long workPlaceId = req.get("workPlaceId");

        attendanceService.clockOut(memberId, workPlaceId);

        return ResponseEntity.ok("퇴근 완료");
    }


}
