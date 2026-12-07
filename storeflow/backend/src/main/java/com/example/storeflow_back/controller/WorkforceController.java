package com.example.storeflow_back.controller;

import com.example.storeflow_back.common.ApiResponse;
import com.example.storeflow_back.dto.WorkforceDto.ApprovalResponse;
import com.example.storeflow_back.dto.WorkforceDto.HourlyWageCommand;
import com.example.storeflow_back.dto.WorkforceDto.MonthlyPayrollResponse;
import com.example.storeflow_back.dto.WorkforceDto.RequestDecision;
import com.example.storeflow_back.dto.WorkforceDto.ShiftCreateCommand;
import com.example.storeflow_back.dto.WorkforceDto.ShiftResponse;
import com.example.storeflow_back.dto.WorkforceDto.StaffRequestCommand;
import com.example.storeflow_back.dto.WorkforceDto.SubstituteAssignCommand;
import com.example.storeflow_back.dto.WorkforceDto.SubstituteClaimCommand;
import com.example.storeflow_back.dto.WorkforceDto.SubstituteRequestCommand;
import com.example.storeflow_back.dto.WorkforceDto.WorkforceProfileResponse;
import com.example.storeflow_back.dto.WorkforceDto.WorkforceRequestResponse;
import com.example.storeflow_back.service.WorkforceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

@RestController
@RequestMapping("/stores/{storeId}/workforce")
@RequiredArgsConstructor
public class WorkforceController {

    private final WorkforceService workforceService;

    @PutMapping("/members/{staffId}/wage")
    public ResponseEntity<ApiResponse<WorkforceProfileResponse>> setHourlyWage(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long staffId,
            @Valid @RequestBody HourlyWageCommand command
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                workforceService.setHourlyWage(memberId, storeId, staffId, command)
        ));
    }

    @GetMapping("/profiles")
    public ResponseEntity<ApiResponse<List<WorkforceProfileResponse>>> getProfiles(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(workforceService.getProfiles(memberId, storeId)));
    }

    @PostMapping("/requests")
    public ResponseEntity<ApiResponse<WorkforceRequestResponse>> createRequest(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @Valid @RequestBody StaffRequestCommand command
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(workforceService.createRequest(memberId, storeId, command)));
    }

    @GetMapping("/requests")
    public ResponseEntity<ApiResponse<List<WorkforceRequestResponse>>> getRequests(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(workforceService.getRequests(memberId, storeId)));
    }

    @PutMapping("/requests/{requestId}/decision")
    public ResponseEntity<ApiResponse<WorkforceRequestResponse>> decideRequest(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long requestId,
            @Valid @RequestBody RequestDecision decision
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                workforceService.decideRequest(memberId, storeId, requestId, decision)
        ));
    }

    @PostMapping("/approvals/{staffId}/{workDate}")
    public ResponseEntity<ApiResponse<ApprovalResponse>> approveDay(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long staffId,
            @PathVariable LocalDate workDate
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(workforceService.approveDay(memberId, storeId, staffId, workDate)));
    }

    @GetMapping("/shifts")
    public ResponseEntity<ApiResponse<List<ShiftResponse>>> getShifts(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @RequestParam LocalDate from,
            @RequestParam LocalDate to
    ) {
        return ResponseEntity.ok(ApiResponse.success(workforceService.getShifts(memberId, storeId, from, to)));
    }

    @PostMapping("/shifts")
    public ResponseEntity<ApiResponse<ShiftResponse>> createShift(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @Valid @RequestBody ShiftCreateCommand command
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(workforceService.createShift(memberId, storeId, command)));
    }

    @DeleteMapping("/shifts/{shiftId}")
    public ResponseEntity<ApiResponse<Void>> deleteShift(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long shiftId
    ) {
        workforceService.deleteShift(memberId, storeId, shiftId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    public record CopyWeekRequest(@jakarta.validation.constraints.NotNull LocalDate targetStart) {}

    @PostMapping("/shifts/copy-week")
    public ResponseEntity<ApiResponse<List<ShiftResponse>>> copyWeek(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @Valid @RequestBody CopyWeekRequest request) {
        return ResponseEntity.ok(ApiResponse.success(workforceService.copyWeek(memberId, storeId, request.targetStart())));
    }

    @PutMapping("/shifts/{shiftId}/substitute-request")
    public ResponseEntity<ApiResponse<ShiftResponse>> requestSubstitute(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long shiftId,
            @Valid @RequestBody SubstituteRequestCommand command
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                workforceService.requestSubstitute(memberId, storeId, shiftId, command)
        ));
    }

    @PutMapping("/shifts/{shiftId}/substitute-assign")
    public ResponseEntity<ApiResponse<ShiftResponse>> assignSubstitute(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long shiftId,
            @Valid @RequestBody SubstituteAssignCommand command
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                workforceService.assignSubstitute(memberId, storeId, shiftId, command)
        ));
    }

    @PutMapping("/shifts/{shiftId}/substitute-claim")
    public ResponseEntity<ApiResponse<ShiftResponse>> claimSubstitute(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long shiftId,
            @Valid @RequestBody SubstituteClaimCommand command
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                workforceService.claimSubstitute(memberId, storeId, shiftId, command)
        ));
    }

    @GetMapping("/shifts.xlsx")
    public ResponseEntity<byte[]> exportShiftsExcel(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @RequestParam YearMonth month
    ) {
        String filename = "shifts-%d-%s.xlsx".formatted(storeId, month);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(filename).build().toString())
                .body(workforceService.exportShiftsExcel(memberId, storeId, month));
    }

    @GetMapping("/payroll")
    public ResponseEntity<ApiResponse<MonthlyPayrollResponse>> getMonthlyPayroll(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @RequestParam YearMonth month
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                workforceService.getMonthlyPayroll(memberId, storeId, month)
        ));
    }
}
