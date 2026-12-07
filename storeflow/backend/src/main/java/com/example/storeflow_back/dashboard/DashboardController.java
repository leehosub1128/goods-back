package com.example.storeflow_back.dashboard;

import com.example.storeflow_back.common.ApiResponse;
import com.example.storeflow_back.config.jwt.JwtUserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.YearMonth;

@RestController
@RequestMapping("/dashboard")
@RequiredArgsConstructor
public class DashboardController {
    private final DashboardService service;

    @GetMapping
    public ResponseEntity<ApiResponse<DashboardResponse>> dashboard(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @RequestParam YearMonth month
    ) {
        return ResponseEntity.ok(ApiResponse.success(service.dashboard(principal.memberId(), month)));
    }
}
