package com.example.storeflow_back.controller;

import com.example.storeflow_back.common.ApiResponse;
import com.example.storeflow_back.dto.NoticeDto.NoticeRequest;
import com.example.storeflow_back.dto.NoticeDto.NoticeReadResponse;
import com.example.storeflow_back.dto.NoticeDto.NoticeReceiptResponse;
import com.example.storeflow_back.dto.NoticeDto.NoticeResponse;
import com.example.storeflow_back.service.NoticeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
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
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/stores/{storeId}/notices")
@RequiredArgsConstructor
public class NoticeController {

    private final NoticeService noticeService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<NoticeResponse>>> getNotices(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(noticeService.getNotices(memberId, storeId)));
    }

    @GetMapping("/{noticeId}")
    public ResponseEntity<ApiResponse<NoticeResponse>> getNotice(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long noticeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(noticeService.getNotice(memberId, storeId, noticeId)));
    }

    @PostMapping("/{noticeId}/read")
    public ResponseEntity<ApiResponse<NoticeReadResponse>> markRead(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long noticeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(noticeService.markRead(memberId, storeId, noticeId)));
    }

    @GetMapping("/{noticeId}/receipts")
    public ResponseEntity<ApiResponse<List<NoticeReceiptResponse>>> getReceiptDetails(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long noticeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(noticeService.getReceiptDetails(memberId, storeId, noticeId)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<NoticeResponse>> createNotice(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @Valid @RequestBody NoticeRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(noticeService.createNotice(memberId, storeId, request), "공지가 등록되었습니다."));
    }

    @PutMapping("/{noticeId}")
    public ResponseEntity<ApiResponse<NoticeResponse>> updateNotice(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long noticeId,
            @Valid @RequestBody NoticeRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(noticeService.updateNotice(memberId, storeId, noticeId, request), "공지가 수정되었습니다."));
    }

    @DeleteMapping("/{noticeId}")
    public ResponseEntity<ApiResponse<Void>> deleteNotice(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long noticeId
    ) {
        noticeService.deleteNotice(memberId, storeId, noticeId);
        return ResponseEntity.ok(ApiResponse.success(null, "공지가 삭제되었습니다."));
    }

    @PutMapping(value = "/{noticeId}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<NoticeResponse>> uploadPhoto(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long noticeId,
            @RequestPart("photo") MultipartFile photo
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                noticeService.uploadPhoto(memberId, storeId, noticeId, photo), "공지 사진이 등록되었습니다."));
    }

    @GetMapping("/{noticeId}/photo")
    public ResponseEntity<Resource> downloadPhoto(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long noticeId
    ) {
        NoticeService.PhotoDownload download = noticeService.downloadPhoto(memberId, storeId, noticeId);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(download.contentType())).body(download.resource());
    }

    @DeleteMapping("/{noticeId}/photo")
    public ResponseEntity<ApiResponse<NoticeResponse>> deletePhoto(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long noticeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                noticeService.deletePhoto(memberId, storeId, noticeId), "공지 사진이 삭제되었습니다."));
    }
}
