package com.example.storeflow_back.controller;

import com.example.storeflow_back.common.ApiResponse;
import com.example.storeflow_back.dto.IssueDto.*;
import com.example.storeflow_back.entity.IssueStatus;
import com.example.storeflow_back.entity.IssueType;
import com.example.storeflow_back.service.IssueService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/stores/{storeId}/issues")
@RequiredArgsConstructor
public class IssueController {
    private final IssueService issues;

    @GetMapping
    public ResponseEntity<ApiResponse<List<IssueResponse>>> getIssues(
            @AuthenticationPrincipal(expression = "memberId") Long memberId, @PathVariable Long storeId,
            @RequestParam(required = false) IssueStatus status,
            @RequestParam(required = false) IssueType type,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String query) {
        return ResponseEntity.ok(ApiResponse.success(issues.getIssues(memberId, storeId, status, type, categoryId, query)));
    }

    @GetMapping("/{issueId}")
    public ResponseEntity<ApiResponse<IssueResponse>> getIssue(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId) {
        return ResponseEntity.ok(ApiResponse.success(issues.getIssue(memberId, storeId, issueId)));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<IssueResponse>> createIssue(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @Valid @RequestPart("issue") IssueRequest request,
            @RequestPart(value = "files", required = false) List<MultipartFile> files) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(issues.createIssue(memberId, storeId, request, files)));
    }

    @PutMapping("/{issueId}")
    public ResponseEntity<ApiResponse<IssueResponse>> updateIssue(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId,
            @Valid @RequestBody UpdateRequest request) {
        return ResponseEntity.ok(ApiResponse.success(issues.updateIssue(memberId, storeId, issueId, request)));
    }

    @PostMapping(value = "/{issueId}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<IssueResponse>> addAttachments(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId,
            @RequestPart("files") List<MultipartFile> files) {
        return ResponseEntity.ok(ApiResponse.success(issues.addAttachments(memberId, storeId, issueId, files)));
    }

    @PutMapping("/{issueId}/assignee")
    public ResponseEntity<ApiResponse<IssueResponse>> assign(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId,
            @Valid @RequestBody AssignRequest request) {
        return ResponseEntity.ok(ApiResponse.success(issues.assign(memberId, storeId, issueId, request)));
    }

    @PutMapping("/{issueId}/status")
    public ResponseEntity<ApiResponse<IssueResponse>> transition(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId,
            @Valid @RequestBody StatusRequest request) {
        return ResponseEntity.ok(ApiResponse.success(issues.transition(memberId, storeId, issueId, request)));
    }

    @PutMapping("/{issueId}/archive")
    public ResponseEntity<ApiResponse<IssueResponse>> archive(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId,
            @Valid @RequestBody ArchiveRequest request) {
        return ResponseEntity.ok(ApiResponse.success(issues.archive(memberId, storeId, issueId, request)));
    }

    @PutMapping("/{issueId}/urgent")
    public ResponseEntity<ApiResponse<IssueResponse>> setUrgent(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId,
            @Valid @RequestBody UrgentRequest request) {
        return ResponseEntity.ok(ApiResponse.success(issues.setUrgent(memberId, storeId, issueId, request)));
    }

    @PutMapping("/{issueId}/inventory-item")
    public ResponseEntity<ApiResponse<IssueResponse>> linkInventoryItem(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId,
            @Valid @RequestBody InventoryLinkRequest request) {
        return ResponseEntity.ok(ApiResponse.success(
                issues.linkInventoryItem(memberId, storeId, issueId, request)));
    }

    @PutMapping("/{issueId}/category")
    public ResponseEntity<ApiResponse<IssueResponse>> linkCategory(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId,
            @Valid @RequestBody CategoryLinkRequest request) {
        return ResponseEntity.ok(ApiResponse.success(
                issues.linkCategory(memberId, storeId, issueId, request)));
    }

    @PostMapping("/{issueId}/comments")
    public ResponseEntity<ApiResponse<CommentResponse>> comment(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId,
            @Valid @RequestBody CommentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(issues.comment(memberId, storeId, issueId, request)));
    }

    @GetMapping("/{issueId}/timeline")
    public ResponseEntity<ApiResponse<List<TimelineResponse>>> timeline(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId) {
        return ResponseEntity.ok(ApiResponse.success(issues.timeline(memberId, storeId, issueId)));
    }

    @GetMapping("/{issueId}/attachments/{attachmentId}")
    public ResponseEntity<org.springframework.core.io.Resource> download(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId, @PathVariable Long attachmentId) {
        IssueService.AttachmentDownload download = issues.download(memberId, storeId, issueId, attachmentId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(download.contentType()))
                .contentLength(download.size())
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(download.originalName()).build().toString())
                .body(download.resource());
    }

    @DeleteMapping("/{issueId}/attachments/{attachmentId}")
    public ResponseEntity<ApiResponse<Void>> deleteAttachment(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId, @PathVariable Long attachmentId) {
        issues.deleteAttachment(memberId, storeId, issueId, attachmentId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @DeleteMapping("/{issueId}")
    public ResponseEntity<ApiResponse<Void>> deleteIssue(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long issueId) {
        issues.deleteIssue(memberId, storeId, issueId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @GetMapping("/presets")
    public ResponseEntity<ApiResponse<List<PresetResponse>>> getPresets(
            @AuthenticationPrincipal(expression = "memberId") Long memberId, @PathVariable Long storeId) {
        return ResponseEntity.ok(ApiResponse.success(issues.getPresets(memberId, storeId)));
    }

    @PostMapping("/presets")
    public ResponseEntity<ApiResponse<PresetResponse>> createPreset(
            @AuthenticationPrincipal(expression = "memberId") Long memberId, @PathVariable Long storeId,
            @Valid @RequestBody PresetRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(issues.createPreset(memberId, storeId, request)));
    }

    @PutMapping("/presets/{presetId}")
    public ResponseEntity<ApiResponse<PresetResponse>> updatePreset(
            @AuthenticationPrincipal(expression = "memberId") Long memberId, @PathVariable Long storeId,
            @PathVariable Long presetId, @Valid @RequestBody PresetRequest request) {
        return ResponseEntity.ok(ApiResponse.success(
                issues.updatePreset(memberId, storeId, presetId, request)));
    }

    @DeleteMapping("/presets/{presetId}")
    public ResponseEntity<ApiResponse<Void>> deletePreset(
            @AuthenticationPrincipal(expression = "memberId") Long memberId, @PathVariable Long storeId,
            @PathVariable Long presetId) {
        issues.deletePreset(memberId, storeId, presetId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @GetMapping("/categories")
    public ResponseEntity<ApiResponse<List<CategoryResponse>>> getCategories(
            @AuthenticationPrincipal(expression = "memberId") Long memberId, @PathVariable Long storeId) {
        return ResponseEntity.ok(ApiResponse.success(issues.getCategories(memberId, storeId)));
    }

    @PostMapping("/categories")
    public ResponseEntity<ApiResponse<CategoryResponse>> createCategory(
            @AuthenticationPrincipal(expression = "memberId") Long memberId, @PathVariable Long storeId,
            @Valid @RequestBody CategoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(issues.createCategory(memberId, storeId, request)));
    }

    @PutMapping("/categories/{categoryId}")
    public ResponseEntity<ApiResponse<CategoryResponse>> updateCategory(
            @AuthenticationPrincipal(expression = "memberId") Long memberId, @PathVariable Long storeId,
            @PathVariable Long categoryId, @Valid @RequestBody CategoryRequest request) {
        return ResponseEntity.ok(ApiResponse.success(
                issues.updateCategory(memberId, storeId, categoryId, request)));
    }

    @DeleteMapping("/categories/{categoryId}")
    public ResponseEntity<ApiResponse<Void>> deleteCategory(
            @AuthenticationPrincipal(expression = "memberId") Long memberId, @PathVariable Long storeId,
            @PathVariable Long categoryId) {
        issues.deleteCategory(memberId, storeId, categoryId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
