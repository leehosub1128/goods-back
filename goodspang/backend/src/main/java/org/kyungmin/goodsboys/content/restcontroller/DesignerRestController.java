package org.kyungmin.goodsboys.content.restcontroller;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.dto.DesignerDto;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.kyungmin.goodsboys.content.service.DesignerService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/designers")
@RequiredArgsConstructor
public class DesignerRestController {

    private final DesignerService designerService;
    @GetMapping("/page")
    public ApiResponse<org.kyungmin.goodsboys.common.response.PagedResult<DesignerDto.DesignerCardResponse>> getPage(
            @org.springframework.web.bind.annotation.RequestParam(defaultValue="0") int page,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue="20") int size,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue="") String keyword) {
        return ApiResponse.success(designerService.getPage(page, size, keyword));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<DesignerDto.DesignerCardResponse>>> getDesigners() {
        return ResponseEntity.ok(ApiResponse.success(designerService.getDesignerCards()));
    }

    @GetMapping("/{memberId}")
    public ResponseEntity<ApiResponse<DesignerDto.DesignerDetailResponse>> getDesignerDetail(
            @PathVariable Long memberId
    ) {
        return ResponseEntity.ok(ApiResponse.success(designerService.getDesignerDetail(memberId)));
    }
}
