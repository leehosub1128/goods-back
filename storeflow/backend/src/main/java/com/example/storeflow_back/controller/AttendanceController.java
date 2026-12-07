package com.example.storeflow_back.controller;

import com.example.storeflow_back.common.ApiResponse;
import com.example.storeflow_back.dto.AttendanceDto.AttendanceRequest;
import com.example.storeflow_back.dto.AttendanceDto.AttendanceResponse;
import com.example.storeflow_back.service.AttendanceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/stores/{storeId}/attendances")
@RequiredArgsConstructor
public class AttendanceController {

    private final AttendanceService attendanceService;

    public record LocationRequest(@jakarta.validation.constraints.NotNull Double latitude,
                                  @jakarta.validation.constraints.NotNull Double longitude) {}

    @PutMapping("/location")
    public ResponseEntity<ApiResponse<Void>> setLocation(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @Valid @RequestBody LocationRequest request) {
        attendanceService.setLocation(memberId, storeId, request.latitude(), request.longitude());
        return ResponseEntity.ok(ApiResponse.success(null, "매장 출퇴근 위치가 설정되었습니다."));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<AttendanceResponse>>> getAttendances(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(attendanceService.getAttendances(memberId, storeId)));
    }

    @GetMapping("/{attendanceId}")
    public ResponseEntity<ApiResponse<AttendanceResponse>> getAttendance(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long attendanceId
    ) {
        return ResponseEntity.ok(ApiResponse.success(attendanceService.getAttendance(memberId, storeId, attendanceId)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<AttendanceResponse>> createAttendance(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @Valid @RequestBody AttendanceRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(attendanceService.createAttendance(memberId, storeId, request), "근태 기록이 등록되었습니다."));
    }

    @PutMapping("/{attendanceId}")
    public ResponseEntity<ApiResponse<AttendanceResponse>> updateAttendance(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long attendanceId,
            @Valid @RequestBody AttendanceRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(attendanceService.updateAttendance(memberId, storeId, attendanceId, request), "근태 기록이 수정되었습니다."));
    }

    @DeleteMapping("/{attendanceId}")
    public ResponseEntity<ApiResponse<Void>> deleteAttendance(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long attendanceId
    ) {
        attendanceService.deleteAttendance(memberId, storeId, attendanceId);
        return ResponseEntity.ok(ApiResponse.success(null, "근태 기록이 삭제되었습니다."));
    }
}
