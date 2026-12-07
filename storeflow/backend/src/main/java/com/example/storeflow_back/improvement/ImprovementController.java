package com.example.storeflow_back.improvement;

import com.example.storeflow_back.common.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/stores/{storeId}/improvements")
@RequiredArgsConstructor
public class ImprovementController {
    private static final MediaType CSV_UTF8 =
            new MediaType("text", "csv", StandardCharsets.UTF_8);

    private final ImprovementService service;

    @GetMapping("/recommendations")
    public ResponseEntity<ApiResponse<ImprovementReport>> recommendations(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                service.recommendations(memberId, storeId, from, to)));
    }

    @GetMapping("/checklists/assignments")
    public ResponseEntity<ApiResponse<List<ImprovementChecklist.Assignment>>> assignments(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(service.assignments(memberId, storeId)));
    }

    @PostMapping("/checklists/templates")
    public ResponseEntity<ApiResponse<ImprovementChecklist.Template>> createTemplate(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @Valid @RequestBody ImprovementChecklist.CreateTemplateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                service.createTemplate(memberId, storeId, request)));
    }

    @PostMapping("/checklists/templates/{templateId}/assignments")
    public ResponseEntity<ApiResponse<ImprovementChecklist.Assignment>> assign(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long templateId,
            @Valid @RequestBody ImprovementChecklist.AssignRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                service.assign(memberId, storeId, templateId, request)));
    }

    @PatchMapping("/checklists/assignments/{assignmentId}/tasks/{taskId}/complete")
    public ResponseEntity<ApiResponse<ImprovementChecklist.Assignment>> complete(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long assignmentId,
            @PathVariable Long taskId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                service.complete(memberId, storeId, assignmentId, taskId)));
    }

    @GetMapping("/report.csv")
    public ResponseEntity<byte[]> csv(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        String filename = "improvement-report-%s-%s.csv".formatted(from, to);
        return ResponseEntity.ok()
                .contentType(CSV_UTF8)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(filename).build().toString())
                .body(service.csv(memberId, storeId, from, to));
    }
}
