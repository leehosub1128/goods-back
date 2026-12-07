package org.kyungmin.goodsboys.commerce.restcontroller;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.commerce.service.MemberBlockService;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController @RequiredArgsConstructor @RequestMapping("/interactions/blocks")
public class MemberBlockRestController {
    private final MemberBlockService service;
    @GetMapping("/mine")
    public ApiResponse<?> list(@AuthenticationPrincipal JwtUserPrincipal user, @RequestParam(defaultValue="0") int page) {
        return ApiResponse.success(service.list(JwtUserPrincipal.requireMemberId(user), page));
    }
    @PutMapping("/{id}")
    public ApiResponse<String> block(@AuthenticationPrincipal JwtUserPrincipal user, @PathVariable Long id) {
        service.block(JwtUserPrincipal.requireMemberId(user), id);
        return ApiResponse.success("차단했습니다. 양쪽 팔로우가 해제됩니다.");
    }
    @DeleteMapping("/{id}")
    public ApiResponse<String> unblock(@AuthenticationPrincipal JwtUserPrincipal user, @PathVariable Long id) {
        service.unblock(JwtUserPrincipal.requireMemberId(user), id);
        return ApiResponse.success("차단을 해제했습니다.");
    }
}
