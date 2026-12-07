package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.dto.CartDto;
import org.kyungmin.goodsboys.commerce.entity.Cart;
import org.kyungmin.goodsboys.commerce.entity.CartItem;
import org.kyungmin.goodsboys.commerce.entity.CustomProduct;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.repository.CartItemRepository;
import org.kyungmin.goodsboys.commerce.repository.CartRepository;
import org.kyungmin.goodsboys.commerce.repository.CustomProductRepository;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductRepository;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CartService {

    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final MemberRepository memberRepository;
    private final ProductRepository productRepository;
    private final CustomProductRepository customProductRepository;

    @Transactional
    public CartDto.CartResponse getCart(Long memberId) {
        Cart cart = getOrCreateCart(memberId);
        List<CartDto.CartItemResponse> items = cartItemRepository.findByCartCartIdOrderByUpdatedAtDesc(cart.getCartId())
                .stream()
                .map(CartDto.CartItemResponse::from)
                .toList();
        return CartDto.CartResponse.from(cart, items);
    }

    @Transactional
    public CartDto.CartResponse addItem(Long memberId, CartDto.AddItemRequest request) {
        validateExclusiveTarget(request.getProductId(), request.getCustomProductId());

        Cart cart = getOrCreateCart(memberId);
        Product product = request.getProductId() != null ? productRepository.findById(request.getProductId())
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND)) : null;
        CustomProduct customProduct = request.getCustomProductId() != null ? customProductRepository.findById(request.getCustomProductId())
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND)) : null;
        if (customProduct != null && !customProduct.getMember().getMemberId().equals(memberId)) {
            throw new CustomException(ErrorCode.ACCESS_DENIED);
        }
        if (product != null) PurchaseEligibility.requireSale(product);
        if (customProduct != null) PurchaseEligibility.requireApproved(customProduct);
        BigDecimal unitPrice = product != null
                ? product.getSalePrice()
                : customProduct.getFinalPrice() != null
                    ? customProduct.getFinalPrice()
                    : customProduct.getProduct().getSalePrice();

        CartItem item = CartItem.builder()
                .cart(cart)
                .product(product)
                .customProduct(customProduct)
                .quantity(request.getQuantity())
                .unitPrice(unitPrice)
                .optionSummaryJson(request.getOptionSummaryJson())
                .build();

        cartItemRepository.save(item);
        return getCart(memberId);
    }

    @Transactional
    public CartDto.CartResponse updateItem(Long memberId, Long cartItemId, CartDto.UpdateItemRequest request) {
        Cart cart = getOrCreateCart(memberId);
        CartItem item = cartItemRepository.findByCartCartIdAndCartItemId(cart.getCartId(), cartItemId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        item.updateQuantity(request.getQuantity());
        return getCart(memberId);
    }

    @Transactional
    public void removeItem(Long memberId, Long cartItemId) {
        Cart cart = getOrCreateCart(memberId);
        CartItem item = cartItemRepository.findByCartCartIdAndCartItemId(cart.getCartId(), cartItemId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        cartItemRepository.delete(item);
    }

    private Cart getOrCreateCart(Long memberId) {
        return cartRepository.findByMemberMemberId(memberId)
                .orElseGet(() -> {
                    Member member = memberRepository.findByIdForUpdate(memberId)
                            .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
                    // Another request may have created the cart while this request waited for the member lock.
                    return cartRepository.findByMemberMemberId(memberId)
                            .orElseGet(() -> cartRepository.save(Cart.builder().member(member).build()));
                });
    }

    private void validateExclusiveTarget(Long productId, Long customProductId) {
        if ((productId == null && customProductId == null) || (productId != null && customProductId != null)) {
            throw new IllegalArgumentException("productId 또는 customProductId 중 하나만 입력해야 합니다.");
        }
    }
}
