package org.kyungmin.goodsboys.content.restcontroller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.kyungmin.goodsboys.content.dto.AdminDesignDto;
import org.kyungmin.goodsboys.content.service.CustomDesignService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/admin/designs")
@RequiredArgsConstructor
public class AdminDesignRestController {

    private final CustomDesignService customDesignService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<AdminDesignDto.DesignSummaryResponse>>> getAllDesigns() {
        return ResponseEntity.ok(ApiResponse.success(customDesignService.getAllDocumentsForAdmin()));
    }

    @PatchMapping("/{aiDesignId}/review")
    public ResponseEntity<ApiResponse<Void>> updateReviewStatus(
            @PathVariable String aiDesignId,
            @Valid @RequestBody AdminDesignDto.ReviewStatusRequest request
    ) {
        customDesignService.updateReviewStatus(aiDesignId, request.reviewStatus());
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
