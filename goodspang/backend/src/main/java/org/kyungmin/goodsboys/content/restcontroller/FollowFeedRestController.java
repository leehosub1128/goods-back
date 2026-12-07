package org.kyungmin.goodsboys.content.restcontroller;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.kyungmin.goodsboys.content.service.FollowFeedService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;

@RestController
@RequestMapping("/notifications/follow")
@RequiredArgsConstructor
public class FollowFeedRestController {
    private final FollowFeedService service;
    public record ReadRequest(LocalDateTime checkedAt) {}
    @GetMapping
    public ApiResponse<FollowFeedService.Feed> read(@AuthenticationPrincipal JwtUserPrincipal principal) {
        return ApiResponse.success(service.read(JwtUserPrincipal.requireMemberId(principal)));
    }
    @PatchMapping("/read")
    public ApiResponse<String> markRead(@AuthenticationPrincipal JwtUserPrincipal principal, @RequestBody ReadRequest request) {
        service.markRead(JwtUserPrincipal.requireMemberId(principal), request.checkedAt());
        return ApiResponse.success("팔로우 소식을 읽음 처리했습니다.");
    }
}
