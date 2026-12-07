package org.kyungmin.goodsboys.commerce.restcontroller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.commerce.dto.InteractionDto;
import org.kyungmin.goodsboys.commerce.service.InteractionService;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/interactions")
@RequiredArgsConstructor
public class InteractionRestController {

    private final InteractionService interactionService;

    @GetMapping("/products/{productId}/reviews")
    public ResponseEntity<ApiResponse<InteractionDto.ReviewListResponse>> getReviews(@PathVariable Long productId) {
        return ResponseEntity.ok(ApiResponse.success(interactionService.getReviews(productId)));
    }

    @GetMapping("/reviews/mine")
    public ResponseEntity<ApiResponse<List<Long>>> getMyReviewedOrderItemIds(
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(interactionService.getMyReviewedOrderItemIds(memberId)));
    }

    @PostMapping("/reviews")
    public ResponseEntity<ApiResponse<InteractionDto.ReviewResponse>> createReview(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @Valid @RequestBody InteractionDto.CreateReviewRequest request
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(interactionService.createReview(request, memberId)));
    }

    @PostMapping("/product-likes/toggle")
    public ResponseEntity<ApiResponse<InteractionDto.ToggleResponse>> toggleProductLike(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @Valid @RequestBody InteractionDto.ToggleProductLikeRequest request
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(interactionService.toggleProductLike(request, memberId)));
    }

    @GetMapping("/product-likes/mine")
    public ResponseEntity<ApiResponse<List<Long>>> getMyProductLikes(
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(interactionService.getMyProductLikes(memberId)));
    }

    @GetMapping("/custom-product-likes/mine")
    public ResponseEntity<ApiResponse<List<Long>>> getMyCustomProductLikes(
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(interactionService.getMyCustomProductLikes(memberId)));
    }

    @PostMapping("/custom-product-likes/toggle")
    public ResponseEntity<ApiResponse<InteractionDto.ToggleResponse>> toggleCustomProductLike(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @Valid @RequestBody InteractionDto.ToggleCustomProductLikeRequest request
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(interactionService.toggleCustomProductLike(request, memberId)));
    }

    @GetMapping("/follows/mine")
    public ResponseEntity<ApiResponse<List<Long>>> getMyFollows(
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(interactionService.getMyFollows(memberId)));
    }

    @PostMapping("/follows/toggle")
    public ResponseEntity<ApiResponse<InteractionDto.ToggleResponse>> toggleFollow(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @Valid @RequestBody InteractionDto.ToggleFollowRequest request
    ) {
        Long followerMemberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(interactionService.toggleFollow(request, followerMemberId)));
    }

    @GetMapping("/follows/connections")
    public ResponseEntity<ApiResponse<InteractionDto.FollowConnectionsResponse>> getMyConnections(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @RequestParam(defaultValue = "following") String type,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(interactionService.getMyConnections(memberId, type, page, size)));
    }
}
