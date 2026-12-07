package com.example.storeflow_back.notification;

import com.example.storeflow_back.common.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/stores/{storeId}/notification-preferences")
@RequiredArgsConstructor
public class NotificationPreferenceController {

    private final NotificationPreferenceService service;

    @GetMapping
    public ResponseEntity<ApiResponse<List<NotificationPreferenceResponse>>> list(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(service.list(memberId, storeId)));
    }

    @PutMapping("/{type}")
    public ResponseEntity<ApiResponse<NotificationPreferenceResponse>> update(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @PathVariable Long storeId,
            @PathVariable String type,
            @Valid @RequestBody NotificationPreferenceRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(service.update(memberId, storeId, type, request)));
    }
}
