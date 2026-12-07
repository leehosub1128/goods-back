package org.kyungmin.goodsboys.commerce.restcontroller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.commerce.dto.AdminDto;
import org.kyungmin.goodsboys.commerce.dto.CustomProductCreateDto;
import org.kyungmin.goodsboys.commerce.dto.CustomProductSyncDto;
import org.kyungmin.goodsboys.commerce.service.CustomProductSyncService;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/custom-products")
@RequiredArgsConstructor
public class CustomProductSyncRestController {

    private final CustomProductSyncService customProductSyncService;

    @GetMapping("/my")
    public ResponseEntity<ApiResponse<List<AdminDto.CustomProductSummaryResponse>>> getMyCustomProducts(
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(
                ApiResponse.success(customProductSyncService.getMyCustomProducts(memberId))
        );
    }

    @GetMapping("/{customProductId}/inspections")
    public ResponseEntity<ApiResponse<List<AdminDto.InspectionResponse>>> getMyInspections(
            @PathVariable Long customProductId,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(
                ApiResponse.success(customProductSyncService.getMyCustomProductInspections(memberId, customProductId))
        );
    }

    @GetMapping("/{customProductId}/pricings")
    public ResponseEntity<ApiResponse<List<AdminDto.PricingResponse>>> getMyPricings(
            @PathVariable Long customProductId,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(
                ApiResponse.success(customProductSyncService.getMyCustomProductPricings(memberId, customProductId))
        );
    }

    @GetMapping("/{customProductId}/progresses")
    public ResponseEntity<ApiResponse<List<AdminDto.ProgressResponse>>> getMyProgresses(
            @PathVariable Long customProductId,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(
                ApiResponse.success(customProductSyncService.getMyCustomProductProgresses(memberId, customProductId))
        );
    }

    @PostMapping("/{customProductId}/resubmit")
    public ResponseEntity<ApiResponse<String>> resubmit(
            @PathVariable Long customProductId,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        customProductSyncService.resubmitCustomProduct(memberId, customProductId);
        return ResponseEntity.ok(ApiResponse.success("재신청이 접수되었습니다."));
    }

    @PostMapping("/sync-from-design")
    public ResponseEntity<ApiResponse<CustomProductSyncDto.SyncFromDesignResponse>> syncFromDesign(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @Valid @RequestBody CustomProductSyncDto.SyncFromDesignRequest request
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(
                ApiResponse.success(customProductSyncService.syncFromDesignSave(memberId, request))
        );
    }

    @PostMapping("/from-design")
    public ResponseEntity<ApiResponse<CustomProductCreateDto.CreateFromDesignResponse>> createFromDesign(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @Valid @RequestBody CustomProductCreateDto.CreateFromDesignRequest request
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(
                ApiResponse.success(customProductSyncService.createCustomProductFromDesign(memberId, request))
        );
    }

    @PatchMapping("/{customProductId}/detail-description")
    public ResponseEntity<ApiResponse<CustomProductSyncDto.UpdateDetailDescriptionResponse>> updateDetailDescription(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @PathVariable Long customProductId,
            @Valid @RequestBody CustomProductSyncDto.UpdateDetailDescriptionRequest request
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(
                ApiResponse.success(customProductSyncService.updateDetailDescription(memberId, customProductId, request))
        );
    }
}
