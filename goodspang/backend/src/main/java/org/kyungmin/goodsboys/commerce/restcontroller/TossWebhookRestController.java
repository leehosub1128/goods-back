package org.kyungmin.goodsboys.commerce.restcontroller;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.service.OrderService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequiredArgsConstructor
public class TossWebhookRestController {

    private final OrderService orderService;

    @PostMapping("/webhooks/toss/deposit")
    public ResponseEntity<Void> handleDeposit(@RequestBody Map<String, Object> event) {
        if (!"DEPOSIT_CALLBACK".equals(event.get("eventType"))
                || !(event.get("orderId") instanceof String orderId) || orderId.isBlank()
                || !(event.get("secret") instanceof String secret) || secret.isBlank()
                || !(event.get("status") instanceof String status) || status.isBlank()) {
            throw new IllegalArgumentException("유효하지 않은 가상계좌 웹훅입니다.");
        }
        orderService.handleDepositCallback(orderId, secret, status);
        return ResponseEntity.ok().build();
    }
}
