package com.example.storeflow_back.notification;

import com.example.storeflow_back.common.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/push-subscriptions")
@RequiredArgsConstructor
public class PushSubscriptionController {

    private final PushSubscriptionService service;

    @GetMapping("/vapid-public-key")
    public ResponseEntity<ApiResponse<VapidPublicKeyResponse>> vapidPublicKey() {
        return ResponseEntity.ok(ApiResponse.success(service.vapidPublicKey()));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<Void>> register(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @Valid @RequestBody PushSubscriptionRequest request
    ) {
        service.register(memberId, request);
        return ResponseEntity.ok(ApiResponse.success(null, "구독이 등록되었습니다."));
    }

    @DeleteMapping
    public ResponseEntity<ApiResponse<Void>> unregister(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @RequestParam String endpoint
    ) {
        service.unregister(memberId, endpoint);
        return ResponseEntity.ok(ApiResponse.success(null, "구독이 해제되었습니다."));
    }
}
