package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.kyungmin.goodsboys.commerce.dto.AdminDto;
import org.kyungmin.goodsboys.commerce.entity.CustomProduct;
import org.kyungmin.goodsboys.commerce.entity.CustomProductStatus;
import org.kyungmin.goodsboys.commerce.entity.CustomProgress;
import org.kyungmin.goodsboys.commerce.entity.DesignPricing;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.MemberRole;
import org.kyungmin.goodsboys.commerce.entity.OrderStatus;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.entity.ProductInspection;
import org.kyungmin.goodsboys.commerce.entity.ProductStatus;
import org.kyungmin.goodsboys.commerce.entity.Role;
import org.kyungmin.goodsboys.commerce.entity.RoleName;
import org.kyungmin.goodsboys.commerce.repository.CustomProductRepository;
import org.kyungmin.goodsboys.commerce.repository.CustomProgressRepository;
import org.kyungmin.goodsboys.commerce.repository.DesignPricingRepository;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.kyungmin.goodsboys.commerce.repository.MemberRoleRepository;
import org.kyungmin.goodsboys.commerce.repository.OrdersRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductInspectionRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductRepository;
import org.kyungmin.goodsboys.commerce.repository.RoleRepository;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminService {

    private final ProductInspectionRepository productInspectionRepository;
    private final DesignPricingRepository designPricingRepository;
    private final CustomProgressRepository customProgressRepository;
    private final MemberRepository memberRepository;
    private final MemberRoleRepository memberRoleRepository;
    private final RoleRepository roleRepository;
    private final ProductRepository productRepository;
    private final CustomProductRepository customProductRepository;
    private final CustomProductNotificationService customProductNotificationService;
    private final NotificationService notificationService;
    private final OrdersRepository ordersRepository;

    public org.kyungmin.goodsboys.common.response.PagedResult<AdminDto.MemberSummaryResponse> getMembersPage(int page, int size) {
        var result = memberRepository.findAll(org.kyungmin.goodsboys.common.response.PagedResult.request(page, size).withSort(org.springframework.data.domain.Sort.by("memberId").descending()));
        java.util.Map<Long, List<String>> roles = new java.util.HashMap<>();
        if (!result.isEmpty()) memberRoleRepository.findRolesForMembers(result.stream().map(Member::getMemberId).toList())
                .forEach(r -> roles.computeIfAbsent((Long) r[0], ignored -> new java.util.ArrayList<>()).add(r[1].toString()));
        return org.kyungmin.goodsboys.common.response.PagedResult.from(result.map(m -> AdminDto.MemberSummaryResponse.from(m, roles.getOrDefault(m.getMemberId(), List.of("USER")))));
    }
    public org.kyungmin.goodsboys.common.response.PagedResult<AdminDto.CustomProductSummaryResponse> getCustomProductsPage(CustomProductStatus status, int page, int size) {
        var request = org.kyungmin.goodsboys.common.response.PagedResult.request(page, size).withSort(org.springframework.data.domain.Sort.by("createdAt", "customProductId").descending());
        var result = status == null ? customProductRepository.findAll(request) : customProductRepository.findByStatus(status, request);
        return org.kyungmin.goodsboys.common.response.PagedResult.from(result.map(AdminDto.CustomProductSummaryResponse::from));
    }

    private static final List<OrderStatus> SALES_STATUSES = List.of(
            OrderStatus.PAID, OrderStatus.PREPARING, OrderStatus.PRODUCING, OrderStatus.SHIPPED, OrderStatus.DELIVERED);

    @Transactional
    public AdminDto.InspectionResponse createInspection(AdminDto.CreateInspectionRequest request, Long adminMemberId) {
        validateExclusiveTarget(request.getProductId(), request.getCustomProductId());

        Product product = request.getProductId() != null ? productRepository.findById(request.getProductId())
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND)) : null;
        CustomProduct customProduct = request.getCustomProductId() != null ? customProductRepository.findById(request.getCustomProductId())
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND)) : null;
        Member adminMember = memberRepository.findById(adminMemberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        ProductInspection inspection = productInspectionRepository.save(ProductInspection.builder()
                .product(product)
                .customProduct(customProduct)
                .adminMember(adminMember)
                .inspectionStatus(request.getInspectionStatus())
                .comment(request.getComment())
                .build());

        return AdminDto.InspectionResponse.from(inspection);
    }

    @Transactional
    public AdminDto.PricingResponse createPricing(AdminDto.CreatePricingRequest request, Long adminMemberId) {
        CustomProduct customProduct = customProductRepository.findForUpdate(request.getCustomProductId())
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        Member adminMember = memberRepository.findById(adminMemberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        DesignPricing pricing = designPricingRepository.save(DesignPricing.builder()
                .customProduct(customProduct)
                .adminMember(adminMember)
                .baseProductPrice(request.getBaseProductPrice())
                .designWorkPrice(request.getDesignWorkPrice())
                .extraOptionPrice(request.getExtraOptionPrice())
                .finalPrice(request.getFinalPrice())
                .pricingStatus(request.getPricingStatus())
                .comment(request.getComment())
                .build());

        if (request.getPricingStatus() == org.kyungmin.goodsboys.commerce.entity.PricingStatus.COMPLETED) {
            customProduct.confirmPrice(request.getFinalPrice());
            if (customProduct.getPublishedProductId() != null) {
                productRepository.findById(customProduct.getPublishedProductId())
                        .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND))
                        .changeSalePrice(request.getFinalPrice());
            }
        }
        return AdminDto.PricingResponse.from(pricing);
    }

    @Transactional
    public AdminDto.ProgressResponse createProgress(AdminDto.CreateProgressRequest request) {
        CustomProduct customProduct = customProductRepository.findById(request.getCustomProductId())
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        CustomProgress progress = customProgressRepository.save(CustomProgress.builder()
                .customProduct(customProduct)
                .stepName(request.getStepName())
                .stepStatus(request.getStepStatus())
                .memo(request.getMemo())
                .build());

        // 알림 저장 실패가 제작 진행 기록 본 흐름을 깨면 안 되므로 전체를 감싼다.
        try {
            String productName = customProduct.getProduct().getName();
            String message = "'%s' 제작 진행: %s (%s)".formatted(productName, request.getStepName(), request.getStepStatus());
            notificationService.record(customProduct.getMember().getMemberId(), message,
                    "/mypage?application=" + customProduct.getCustomProductId());
        } catch (RuntimeException e) {
            log.warn("Custom product progress notification failed. customProductId={}", customProduct.getCustomProductId(), e);
        }

        return AdminDto.ProgressResponse.from(progress);
    }

    public List<AdminDto.InspectionResponse> getInspections(Long customProductId) {
        return productInspectionRepository.findByCustomProductCustomProductIdOrderByCreatedAtDesc(customProductId)
                .stream()
                .map(AdminDto.InspectionResponse::from)
                .toList();
    }

    public List<AdminDto.PricingResponse> getPricings(Long customProductId) {
        return designPricingRepository.findByCustomProductCustomProductIdOrderByCreatedAtDesc(customProductId)
                .stream()
                .map(AdminDto.PricingResponse::from)
                .toList();
    }

    public List<AdminDto.ProgressResponse> getProgresses(Long customProductId) {
        return customProgressRepository.findByCustomProductCustomProductIdOrderByChangedAtDesc(customProductId)
                .stream()
                .map(AdminDto.ProgressResponse::from)
                .toList();
    }

    public List<AdminDto.CustomProductSummaryResponse> getCustomProducts() {
        return customProductRepository.findAll()
                .stream()
                .sorted((a, b) -> {
                    if (a.getCreatedAt() == null && b.getCreatedAt() == null) {
                        return Long.compare(
                                b.getCustomProductId() == null ? 0L : b.getCustomProductId(),
                                a.getCustomProductId() == null ? 0L : a.getCustomProductId()
                        );
                    }
                    if (a.getCreatedAt() == null) return 1;
                    if (b.getCreatedAt() == null) return -1;
                    return b.getCreatedAt().compareTo(a.getCreatedAt());
                })
                .map(AdminDto.CustomProductSummaryResponse::from)
                .toList();
    }

    public List<AdminDto.CustomProductSummaryResponse> getCustomProductsByStatus(CustomProductStatus status) {
        return customProductRepository.findByStatusOrderByCreatedAtDesc(status)
                .stream()
                .map(AdminDto.CustomProductSummaryResponse::from)
                .toList();
    }

    public List<AdminDto.MemberSummaryResponse> getMembers() {
        return memberRepository.findAll()
                .stream()
                .map(member -> {
                    List<String> roles = memberRoleRepository.findRoleNamesByMemberId(member.getMemberId())
                            .stream()
                            .map(RoleName::name)
                            .distinct()
                            .toList();
                    List<String> resolvedRoles = roles.isEmpty() ? List.of(RoleName.USER.name()) : roles;
                    return AdminDto.MemberSummaryResponse.from(member, resolvedRoles);
                })
                .toList();
    }

    @Transactional
    public void updateMemberRole(Long memberId, RoleName roleName) {
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        if (roleName == RoleName.ADMIN) {
            ensureRoleAssigned(member, RoleName.USER);
            ensureRoleAssigned(member, RoleName.ADMIN);
            return;
        }

        ensureRoleAssigned(member, RoleName.USER);
        memberRoleRepository.deleteByMemberMemberIdAndRoleRoleName(memberId, RoleName.ADMIN);
    }

    @Transactional
    public void grantAdminRole(Long memberId) {
        updateMemberRole(memberId, RoleName.ADMIN);
    }

    @Transactional
    public AdminDto.CustomProductApprovalResponse approveCustomProduct(
            Long customProductId,
            AdminDto.ApproveCustomProductRequest request
    ) {
        CustomProduct customProduct = customProductRepository.findForUpdate(customProductId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        // Hold the request lock through publication so concurrent reviews cannot both pass this check.
        requireInspectionPending(customProduct);

        BigDecimal price = customProduct.getFinalPrice() != null
                ? customProduct.getFinalPrice()
                : customProduct.getProduct().getSalePrice();
        if (price == null) {
            price = customProduct.getProduct().getBasePrice();
        }
        if (price == null) {
            price = BigDecimal.ZERO;
        }

        Product source = customProduct.getProduct();
        String designTitle = customProduct.getDesignDraft() != null ? customProduct.getDesignDraft().getTitle() : null;
        String productName = designTitle != null && !designTitle.isBlank()
                ? designTitle.trim()
                : String.format("%s 커스텀 #%d", source.getName(), customProduct.getCustomProductId());
        String productDescription = String.format("사용자 커스텀 신청 #%d 승인 등록 상품", customProduct.getCustomProductId());
        String thumbnailUrl = customProduct.getFinalImageUrl();
        if (thumbnailUrl == null || thumbnailUrl.isBlank()) {
            thumbnailUrl = customProduct.getPreviewImageUrl();
        }
        if ((thumbnailUrl == null || thumbnailUrl.isBlank()) && customProduct.getDesignDraft() != null) {
            thumbnailUrl = customProduct.getDesignDraft().getThumbnailUrl();
        }
        if ((thumbnailUrl == null || thumbnailUrl.isBlank()) && customProduct.getDesignDraft() != null) {
            thumbnailUrl = customProduct.getDesignDraft().getPreviewImageUrl();
        }
        if (thumbnailUrl != null && thumbnailUrl.isBlank()) {
            thumbnailUrl = null;
        }

        Product created = productRepository.save(Product.builder()
                .name(productName)
                .description(productDescription)
                .hashtags(ProductService.normalizeHashtags(request != null ? request.getHashtags() : null))
                .category(source.getCategory())
                .basePrice(price)
                .salePrice(price)
                .status(ProductStatus.SALE)
                .thumbnailUrl(thumbnailUrl)
                .build());

        customProduct.publish(created.getProductId());

        customProductNotificationService.notifyInspectionResult(customProduct, true);

        return AdminDto.CustomProductApprovalResponse.builder()
                .customProductId(customProduct.getCustomProductId())
                .productId(created.getProductId())
                .customProductStatus(customProduct.getStatus().name())
                .productStatus(created.getStatus())
                .build();
    }

    @Transactional
    public void rejectCustomProduct(Long customProductId) {
        CustomProduct customProduct = customProductRepository.findForUpdate(customProductId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        // 반려도 심사 대기 상태에서만 — 이미 승인돼 Product가 생성된 항목의 상태 오염 방지
        requireInspectionPending(customProduct);

        customProduct.reject();

        customProductNotificationService.notifyInspectionResult(customProduct, false);
    }

    public AdminDto.DashboardResponse getDashboard() {
        long inspectionPendingCount = customProductRepository.countByStatus(CustomProductStatus.INSPECTION_PENDING);

        return AdminDto.DashboardResponse.builder()
                .totalMembers(memberRepository.count())
                .totalOrders(ordersRepository.count())
                .totalSales(ordersRepository.sumTotalPriceByStatuses(SALES_STATUSES))
                .inspectionPendingCount(inspectionPendingCount)
                .deliveredOrders(ordersRepository.countByOrderStatus(OrderStatus.DELIVERED))
                .build();
    }

    private void requireInspectionPending(CustomProduct customProduct) {
        if (customProduct.getStatus() != CustomProductStatus.INSPECTION_PENDING
                || customProduct.getPublishedProductId() != null) {
            throw new CustomException(ErrorCode.INVALID_INPUT);
        }
    }

    private void validateExclusiveTarget(Long productId, Long customProductId) {
        if ((productId == null && customProductId == null) || (productId != null && customProductId != null)) {
            throw new IllegalArgumentException("Either productId or customProductId must be provided.");
        }
    }

    private void ensureRoleAssigned(Member member, RoleName roleName) {
        if (memberRoleRepository.existsByMemberMemberIdAndRoleRoleName(member.getMemberId(), roleName)) {
            return;
        }

        Role role = roleRepository.findByRoleName(roleName)
                .orElseGet(() -> roleRepository.save(Role.builder().roleName(roleName).build()));

        memberRoleRepository.save(
                MemberRole.builder()
                        .member(member)
                        .role(role)
                        .build()
        );
    }
}
