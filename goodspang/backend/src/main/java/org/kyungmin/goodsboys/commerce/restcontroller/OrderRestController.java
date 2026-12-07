package org.kyungmin.goodsboys.commerce.restcontroller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.commerce.dto.OrderDto;
import org.kyungmin.goodsboys.commerce.service.OrderService;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/orders")
@RequiredArgsConstructor
public class OrderRestController {

    private final OrderService orderService;

    @PostMapping("/characters/{slug}")
    public ResponseEntity<ApiResponse<OrderDto.OrderResponse>> orderCharacter(@AuthenticationPrincipal JwtUserPrincipal principal,
            @PathVariable String slug) {
        return ResponseEntity.ok(ApiResponse.success(orderService.createCharacterOrder(JwtUserPrincipal.requireMemberId(principal), slug)));
    }

    @GetMapping(value = "/characters/{slug}/artwork", produces = "image/png")
    public ResponseEntity<org.springframework.core.io.Resource> characterArtwork(@AuthenticationPrincipal JwtUserPrincipal principal,
            @PathVariable String slug) {
        orderService.requireCharacterPurchase(JwtUserPrincipal.requireMemberId(principal), slug);
        return ResponseEntity.ok().cacheControl(org.springframework.http.CacheControl.noStore())
                .body(new org.springframework.core.io.ClassPathResource("character-prints/" + slug + ".png"));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<OrderDto.OrderResponse>>> getOrders(
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(orderService.getOrdersByMember(memberId)));
    }

    @GetMapping("/{orderId}")
    public ResponseEntity<ApiResponse<OrderDto.OrderResponse>> getOrder(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @PathVariable Long orderId
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(orderService.getOrder(memberId, orderId)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<OrderDto.OrderResponse>> createOrder(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @Valid @RequestBody OrderDto.CreateOrderRequest request
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(orderService.createOrder(memberId, request)));
    }

    @PostMapping("/{orderNumber}/confirm-payment")
    public ResponseEntity<ApiResponse<OrderDto.OrderResponse>> confirmPayment(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @PathVariable String orderNumber,
            @Valid @RequestBody OrderDto.ConfirmPaymentRequest request
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(
                orderService.confirmPayment(memberId, orderNumber, request.getPaymentKey(), request.getAmount())));
    }

    @PostMapping("/{orderId}/cancel")
    public ResponseEntity<ApiResponse<String>> cancelOrder(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @PathVariable Long orderId
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        orderService.cancelMyOrder(memberId, orderId);
        return ResponseEntity.ok(ApiResponse.success("주문이 취소되었습니다."));
    }
}
