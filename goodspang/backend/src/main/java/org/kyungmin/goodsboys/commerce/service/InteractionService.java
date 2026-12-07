package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.dto.InteractionDto;
import org.kyungmin.goodsboys.commerce.entity.CustomProduct;
import org.kyungmin.goodsboys.commerce.entity.CustomProductLike;
import org.kyungmin.goodsboys.commerce.entity.DesignerFollow;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.MemberStatus;
import org.kyungmin.goodsboys.commerce.entity.OrderItem;
import org.kyungmin.goodsboys.commerce.entity.OrderStatus;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.entity.ProductLike;
import org.kyungmin.goodsboys.commerce.entity.ProductReview;
import org.kyungmin.goodsboys.commerce.repository.CustomProductLikeRepository;
import org.kyungmin.goodsboys.commerce.repository.CustomProductRepository;
import org.kyungmin.goodsboys.commerce.repository.DesignerFollowRepository;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.kyungmin.goodsboys.commerce.repository.OrderItemRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductLikeRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductReviewRepository;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.kyungmin.goodsboys.common.response.PagedResult;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class InteractionService {
    private final DesignerAnalyticsService designerAnalyticsService;

    private final ProductReviewRepository productReviewRepository;
    private final ProductRepository productRepository;
    private final MemberRepository memberRepository;
    private final OrderItemRepository orderItemRepository;
    private final ProductLikeRepository productLikeRepository;
    private final CustomProductLikeRepository customProductLikeRepository;
    private final CustomProductRepository customProductRepository;
    private final DesignerFollowRepository designerFollowRepository;
    private final MemberBlockService memberBlockService;

    public InteractionDto.ReviewListResponse getReviews(Long productId) {
        if (!productRepository.existsById(productId)) {
            throw new CustomException(ErrorCode.CONTENT_NOT_FOUND);
        }

        List<InteractionDto.ReviewResponse> reviews = productReviewRepository.findByProductProductIdOrderByCreatedAtDesc(productId)
                .stream()
                .map(InteractionDto.ReviewResponse::from)
                .toList();

        return InteractionDto.ReviewListResponse.builder()
                .productId(productId)
                .reviews(reviews)
                .build();
    }

    public List<Long> getMyReviewedOrderItemIds(Long memberId) {
        return productReviewRepository.findOrderItemIdsByMemberMemberId(memberId);
    }

    @Transactional
    public InteractionDto.ReviewResponse createReview(InteractionDto.CreateReviewRequest request, Long memberId) {
        Product product = productRepository.findById(request.getProductId())
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
        OrderItem orderItem = orderItemRepository.findById(request.getOrderItemId())
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        // 리뷰는 본인 주문의, 배송 완료된, 해당 상품 항목에만 — 셋 중 하나라도 어긋나면
        // 타인 주문 항목이나 미배송 건에 임의 상품 리뷰를 붙이는 위조가 가능해진다.
        if (!orderItem.getOrder().getMember().getMemberId().equals(memberId)) {
            throw new CustomException(ErrorCode.ACCESS_DENIED);
        }
        if (orderItem.getOrder().getOrderStatus() != OrderStatus.DELIVERED) {
            throw new CustomException(ErrorCode.INVALID_INPUT);
        }
        if (orderItem.getProduct() == null
                || !orderItem.getProduct().getProductId().equals(product.getProductId())) {
            throw new CustomException(ErrorCode.INVALID_INPUT);
        }

        ProductReview review = productReviewRepository.save(ProductReview.builder()
                .product(product)
                .member(member)
                .orderItem(orderItem)
                .rating(request.getRating())
                .content(request.getContent())
                .imageUrl(request.getImageUrl())
                .build());

        return InteractionDto.ReviewResponse.from(review);
    }

    public List<Long> getMyProductLikes(Long memberId) {
        return productLikeRepository.findProductIdsByMemberMemberId(memberId);
    }

    public List<Long> getMyCustomProductLikes(Long memberId) {
        return customProductLikeRepository.findCustomProductIdsByMemberMemberId(memberId);
    }

    @Transactional
    public InteractionDto.ToggleResponse toggleProductLike(InteractionDto.ToggleProductLikeRequest request, Long memberId) {
        memberRepository.findByIdForUpdate(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
        Product product = productRepository.findById(request.getProductId())
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        return productLikeRepository.findByProductProductIdAndMemberMemberId(product.getProductId(), member.getMemberId())
                .map(existing -> {
                    productLikeRepository.delete(existing);
                    return InteractionDto.ToggleResponse.builder()
                            .active(false)
                            .targetId(product.getProductId())
                            .targetType("PRODUCT")
                            .build();
                })
                .orElseGet(() -> {
                    productLikeRepository.saveAndFlush(ProductLike.builder().product(product).member(member).build());
                    return InteractionDto.ToggleResponse.builder()
                            .active(true)
                            .targetId(product.getProductId())
                            .targetType("PRODUCT")
                            .build();
                });
    }

    @Transactional
    public InteractionDto.ToggleResponse toggleCustomProductLike(InteractionDto.ToggleCustomProductLikeRequest request, Long memberId) {
        memberRepository.findByIdForUpdate(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
        CustomProduct customProduct = customProductRepository.findById(request.getCustomProductId())
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        return customProductLikeRepository.findByCustomProductCustomProductIdAndMemberMemberId(customProduct.getCustomProductId(), member.getMemberId())
                .map(existing -> {
                    customProductLikeRepository.delete(existing);
                    return InteractionDto.ToggleResponse.builder()
                            .active(false)
                            .targetId(customProduct.getCustomProductId())
                            .targetType("CUSTOM_PRODUCT")
                            .build();
                })
                .orElseGet(() -> {
                    customProductLikeRepository.saveAndFlush(CustomProductLike.builder().customProduct(customProduct).member(member).build());
                    return InteractionDto.ToggleResponse.builder()
                            .active(true)
                            .targetId(customProduct.getCustomProductId())
                            .targetType("CUSTOM_PRODUCT")
                            .build();
                });
    }

    public List<Long> getMyFollows(Long followerMemberId) {
        return designerFollowRepository.findFollowingMemberIdsByFollowerMemberId(followerMemberId);
    }

    public InteractionDto.FollowConnectionsResponse getMyConnections(Long memberId, String type, int page, int size) {
        if (!type.equals("following") && !type.equals("followers")) {
            throw new IllegalArgumentException("팔로우 목록 종류가 올바르지 않습니다.");
        }
        var pageable = PagedResult.request(page, size);
        var active = MemberStatus.ACTIVE;
        var sorted = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(),
                Sort.by("createdAt", "designerFollowId").descending());
        var connections = type.equals("following")
                ? designerFollowRepository.findByFollowerMemberMemberIdAndFollowingMemberStatus(memberId, active, sorted)
                : designerFollowRepository.findByFollowingMemberMemberIdAndFollowerMemberStatus(memberId, active, sorted);
        var members = connections.map(follow -> {
            Member member = type.equals("following") ? follow.getFollowingMember() : follow.getFollowerMember();
            return new InteractionDto.FollowMemberResponse(member.getMemberId(), member.getNickname(), member.getProfileImageUrl());
        }).getContent();
        return new InteractionDto.FollowConnectionsResponse(members,
                designerFollowRepository.countByFollowerMemberMemberIdAndFollowingMemberStatus(memberId, active),
                designerFollowRepository.countByFollowingMemberMemberIdAndFollowerMemberStatus(memberId, active),
                page, connections.getTotalPages());
    }

    @Transactional
    public InteractionDto.ToggleResponse toggleFollow(InteractionDto.ToggleFollowRequest request, Long followerMemberId) {
        memberBlockService.lockPair(followerMemberId, request.getFollowingMemberId());
        memberBlockService.requireUnblocked(followerMemberId, request.getFollowingMemberId());
        if (followerMemberId.equals(request.getFollowingMemberId())) {
            throw new IllegalArgumentException("자기 자신은 팔로우할 수 없습니다.");
        }

        Member follower = memberRepository.findById(followerMemberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
        Member following = memberRepository.findById(request.getFollowingMemberId())
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        if (following.getStatus() != MemberStatus.ACTIVE) {
            throw new IllegalArgumentException("팔로우할 수 없는 회원입니다.");
        }

        return designerFollowRepository.findByFollowerMemberMemberIdAndFollowingMemberMemberId(
                        follower.getMemberId(),
                        following.getMemberId()
                )
                .map(existing -> {
                    designerFollowRepository.delete(existing);
                    return InteractionDto.ToggleResponse.builder()
                            .active(false)
                            .targetId(following.getMemberId())
                            .targetType("DESIGNER")
                            .build();
                })
                .orElseGet(() -> {
                              designerFollowRepository.saveAndFlush(DesignerFollow.builder()
                                    .followerMember(follower)
                                    .followingMember(following)
                                      .build());
                              designerAnalyticsService.follow(following.getMemberId());
                    return InteractionDto.ToggleResponse.builder()
                            .active(true)
                            .targetId(following.getMemberId())
                            .targetType("DESIGNER")
                            .build();
                });
    }
}
