package org.kyungmin.goodsboys.commerce.restcontroller;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.commerce.entity.DesignerDailyStat.EventType;
import org.kyungmin.goodsboys.commerce.service.DesignerAnalyticsService;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/designer-analytics")
@RequiredArgsConstructor
public class DesignerAnalyticsRestController {
    private final DesignerAnalyticsService service;
    public record Event(Long designerId, EventType type, String targetId) {}
    @PostMapping("/events")
    public ApiResponse<String> record(@RequestBody Event event, @AuthenticationPrincipal JwtUserPrincipal principal) {
        if (event.designerId() == null) throw new IllegalArgumentException("디자이너가 필요합니다.");
        service.record(event.designerId(), event.type(), event.targetId(), principal == null ? null : JwtUserPrincipal.requireMemberId(principal));
        return ApiResponse.success("집계했습니다.");
    }
    @GetMapping("/my")
    public ApiResponse<DesignerAnalyticsService.Summary> summary(@AuthenticationPrincipal JwtUserPrincipal principal,
            @RequestParam(defaultValue = "30") int days) {
        return ApiResponse.success(service.summary(JwtUserPrincipal.requireMemberId(principal), days));
    }
}
