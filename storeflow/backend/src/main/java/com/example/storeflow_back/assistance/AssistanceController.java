package com.example.storeflow_back.assistance;

import com.example.storeflow_back.common.ApiResponse;
import com.example.storeflow_back.assistance.AssistanceDto.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/stores/{storeId}/assistance")
@RequiredArgsConstructor
public class AssistanceController {
    private final AssistanceService service;

    @PostMapping("/draft")
    public ApiResponse<Result<Draft>> draft(@AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @Valid @RequestBody DraftRequest request) {
        return ApiResponse.success(service.draft(memberId, storeId, request));
    }
    @PostMapping("/handover")
    public ApiResponse<Result<Handover>> handover(@AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId) {
        return ApiResponse.success(service.handover(memberId, storeId));
    }
    @PostMapping("/review")
    public ApiResponse<Result<Review>> review(@AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId) {
        return ApiResponse.success(service.review(memberId, storeId));
    }
    @GetMapping("/proposals")
    public ApiResponse<List<Proposal>> saved(@AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId) {
        return ApiResponse.success(service.saved(memberId, storeId));
    }
    @PostMapping("/proposals/{proposalId}/approve")
    public ApiResponse<Proposal> approve(@AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId, @PathVariable Long proposalId) {
        return ApiResponse.success(service.approve(memberId, storeId, proposalId));
    }
}
