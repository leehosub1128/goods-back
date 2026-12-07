package com.example.storeflow_back.controller;

import com.example.storeflow_back.common.ApiResponse;
import com.example.storeflow_back.dto.StoreDto.JoinStoreRequest;
import com.example.storeflow_back.dto.StoreDto.JoinRequestResponse;
import com.example.storeflow_back.dto.StoreDto.StaffResponse;
import com.example.storeflow_back.dto.StoreDto.StoreRequest;
import com.example.storeflow_back.dto.StoreDto.StoreResponse;
import com.example.storeflow_back.service.StoreService;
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
@RequestMapping("/stores")
@RequiredArgsConstructor
public class StoreController {

    private final StoreService storeService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<StoreResponse>>> getStores(
            @AuthenticationPrincipal(expression = "memberId") Long memberId
    ) {
        return ResponseEntity.ok(ApiResponse.success(storeService.getStores(memberId)));
    }

    @GetMapping("/{storeId}")
    public ResponseEntity<ApiResponse<StoreResponse>> getStore(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(storeService.getStore(memberId, storeId)));
    }

    @GetMapping("/{storeId}/staff")
    public ResponseEntity<ApiResponse<List<StaffResponse>>> getStaff(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(storeService.getStaff(memberId, storeId)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<StoreResponse>> createStore(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @Valid @RequestBody StoreRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(storeService.createStore(memberId, request), "매장을 등록했습니다."));
    }

    @PostMapping("/join")
    public ResponseEntity<ApiResponse<JoinRequestResponse>> joinStore(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @Valid @RequestBody JoinStoreRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(storeService.joinStore(memberId, request), "매장 합류 요청을 보냈습니다."));
    }

    @GetMapping("/join-requests")
    public ResponseEntity<ApiResponse<List<JoinRequestResponse>>> getMyJoinRequests(
            @AuthenticationPrincipal(expression = "memberId") Long memberId
    ) {
        return ResponseEntity.ok(ApiResponse.success(storeService.getMyJoinRequests(memberId)));
    }

    @GetMapping("/{storeId}/join-requests")
    public ResponseEntity<ApiResponse<List<JoinRequestResponse>>> getPendingJoinRequests(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(storeService.getPendingJoinRequests(memberId, storeId)));
    }

    @PostMapping("/{storeId}/join-requests/{requestId}/approve")
    public ResponseEntity<ApiResponse<Void>> approveJoinRequest(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long requestId
    ) {
        storeService.approveJoinRequest(memberId, storeId, requestId);
        return ResponseEntity.ok(ApiResponse.success(null, "합류 요청을 승인했습니다."));
    }

    @PostMapping("/{storeId}/join-requests/{requestId}/reject")
    public ResponseEntity<ApiResponse<Void>> rejectJoinRequest(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable Long requestId
    ) {
        storeService.rejectJoinRequest(memberId, storeId, requestId);
        return ResponseEntity.ok(ApiResponse.success(null, "합류 요청을 거부했습니다."));
    }

    @PostMapping("/{storeId}/join-code")
    public ResponseEntity<ApiResponse<StoreResponse>> rotateJoinCode(
            @AuthenticationPrincipal(expression = "memberId") Long memberId, @PathVariable Long storeId) {
        return ResponseEntity.ok(ApiResponse.success(storeService.rotateJoinCode(memberId, storeId)));
    }

    @DeleteMapping("/{storeId}/staff/{staffId}")
    public ResponseEntity<ApiResponse<Void>> removeStaff(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long staffId) {
        storeService.removeStaff(memberId, storeId, staffId);
        return ResponseEntity.ok(ApiResponse.success(null, "직원의 매장 접근을 해제하고 합류 코드를 변경했습니다."));
    }

    @DeleteMapping("/{storeId}/membership")
    public ResponseEntity<ApiResponse<Void>> leaveStore(
            @AuthenticationPrincipal(expression = "memberId") Long memberId, @PathVariable Long storeId) {
        storeService.leaveStore(memberId, storeId);
        return ResponseEntity.ok(ApiResponse.success(null, "매장에서 탈퇴했습니다."));
    }

    @PutMapping("/{storeId}")
    public ResponseEntity<ApiResponse<StoreResponse>> updateStore(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @Valid @RequestBody StoreRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(storeService.updateStore(memberId, storeId, request), "매장 정보를 수정했습니다."));
    }

    @DeleteMapping("/{storeId}")
    public ResponseEntity<ApiResponse<Void>> deleteStore(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId
    ) {
        storeService.deleteStore(memberId, storeId);
        return ResponseEntity.ok(ApiResponse.success(null, "매장을 삭제했습니다."));
    }
}
