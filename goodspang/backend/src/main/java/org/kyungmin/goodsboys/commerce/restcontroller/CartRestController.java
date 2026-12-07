package org.kyungmin.goodsboys.commerce.restcontroller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.commerce.dto.CartDto;
import org.kyungmin.goodsboys.commerce.service.CartService;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/cart")
@RequiredArgsConstructor
public class CartRestController {

    private final CartService cartService;

    @GetMapping
    public ResponseEntity<ApiResponse<CartDto.CartResponse>> getCart(
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(cartService.getCart(memberId)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<CartDto.CartResponse>> addItem(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @Valid @RequestBody CartDto.AddItemRequest request
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(cartService.addItem(memberId, request)));
    }

    @PutMapping("/{cartItemId}")
    public ResponseEntity<ApiResponse<CartDto.CartResponse>> updateItem(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @PathVariable Long cartItemId,
            @Valid @RequestBody CartDto.UpdateItemRequest request
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(cartService.updateItem(memberId, cartItemId, request)));
    }

    @DeleteMapping("/{cartItemId}")
    public ResponseEntity<ApiResponse<String>> removeItem(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @PathVariable Long cartItemId
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        cartService.removeItem(memberId, cartItemId);
        return ResponseEntity.ok(ApiResponse.success("장바구니 상품이 삭제되었습니다."));
    }
}
