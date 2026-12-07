package org.kyungmin.goodsboys.commerce.restcontroller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.commerce.entity.ContentReport;
import org.kyungmin.goodsboys.commerce.service.ContentReportService;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.springframework.data.domain.Page;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController @RequiredArgsConstructor
public class ContentReportRestController {
    private final ContentReportService service;
    @PostMapping("/reports")
    public ApiResponse<Long> create(@AuthenticationPrincipal JwtUserPrincipal principal,
            @Valid @RequestBody ContentReportService.Create request) {
        return ApiResponse.success(service.create(JwtUserPrincipal.requireMemberId(principal), request));
    }
    @GetMapping("/admin/reports")
    public ApiResponse<Page<ContentReportService.ReportView>> list(@RequestParam(required=false) ContentReport.Status status,
            @RequestParam(defaultValue="0") int page) { return ApiResponse.success(service.list(status, page)); }
    @PatchMapping("/admin/reports/{id}")
    public ApiResponse<String> process(@AuthenticationPrincipal JwtUserPrincipal principal, @PathVariable Long id,
            @Valid @RequestBody ContentReportService.Process request) {
        service.process(JwtUserPrincipal.requireMemberId(principal), id, request);
        return ApiResponse.success("신고 처리 상태를 저장했습니다.");
    }
}
