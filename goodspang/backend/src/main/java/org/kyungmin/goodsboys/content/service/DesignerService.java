package org.kyungmin.goodsboys.content.service;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.dto.DesignerDto;
import org.kyungmin.goodsboys.commerce.entity.CustomProduct;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.repository.CustomProductRepository;
import org.kyungmin.goodsboys.commerce.repository.DesignerFollowRepository;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductRepository;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.kyungmin.goodsboys.content.entity.AiDesignDocument;
import org.kyungmin.goodsboys.content.entity.AiDesignVersion;
import org.kyungmin.goodsboys.content.entity.DesignReviewStatus;
import org.kyungmin.goodsboys.content.repository.AiDesignDocumentRepository;
import org.kyungmin.goodsboys.content.repository.AiDesignVersionRepository;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DesignerService {

    private final AiDesignDocumentRepository aiDesignDocumentRepository;
    private final AiDesignVersionRepository aiDesignVersionRepository;
    private final MemberRepository memberRepository;
    private final ProductRepository productRepository;
    private final DesignerFollowRepository designerFollowRepository;
    private final CustomProductRepository customProductRepository;
    private final org.kyungmin.goodsboys.commerce.repository.CustomProductLikeRepository customProductLikeRepository;

    public org.kyungmin.goodsboys.common.response.PagedResult<DesignerDto.DesignerCardResponse> getPage(int page, int size, String keyword) {
        if (keyword.length() > 100) throw new IllegalArgumentException("검색어가 너무 깁니다.");
        var pageable = org.kyungmin.goodsboys.common.response.PagedResult.request(page, size);
        var ids = rankedDesignerIds(pageable, keyword.trim());
        var cards = toDesignerCards(ids.getContent());
        return new org.kyungmin.goodsboys.common.response.PagedResult<>(cards, page, ids.getTotalPages(), ids.getTotalElements());
    }

    public List<DesignerDto.DesignerCardResponse> getDesignerCards() {
        return toDesignerCards(rankedDesignerIds(org.springframework.data.domain.Pageable.unpaged(), "").getContent());
    }

    private org.springframework.data.domain.Page<Long> rankedDesignerIds(org.springframework.data.domain.Pageable pageable, String keyword) {
        var ids = aiDesignDocumentRepository.findDesignerIds(DesignReviewStatus.APPROVED);
        return ids.isEmpty() ? org.springframework.data.domain.Page.empty(pageable)
                : designerFollowRepository.rankDesignerIds(ids, keyword,
                    org.kyungmin.goodsboys.commerce.entity.MemberStatus.ACTIVE, pageable);
    }

    public DesignerDto.DesignerDetailResponse getDesignerDetail(Long memberId) {
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
        if (member.getStatus() != org.kyungmin.goodsboys.commerce.entity.MemberStatus.ACTIVE)
            throw new CustomException(ErrorCode.CONTENT_NOT_FOUND);

        List<AiDesignDocument> documents = aiDesignDocumentRepository.findByMemberIdAndReviewStatusOrderByUpdatedAtDesc(memberId, DesignReviewStatus.APPROVED);
        if (documents.isEmpty()) {
            throw new CustomException(ErrorCode.CONTENT_NOT_FOUND);
        }

        Map<Long, Product> productsById = productRepository.findPublicByIds(
                        documents.stream()
                                .map(AiDesignDocument::getProductId)
                                .collect(Collectors.toSet())
                ).stream()
                .collect(Collectors.toMap(Product::getProductId, product -> product));

        List<AiDesignDocument> visibleDocuments = member.isDesignerShowDesignsSection()
                ? documents.stream().filter(d -> productsById.containsKey(d.getProductId())).toList() : List.of();
        var designResponses = designResponses(visibleDocuments, productsById);
        List<DesignerDto.DesignerDesignResponse> designs = visibleDocuments.stream()
                .map(d -> designResponses.get(d.getAiDesignId())).toList();

        List<DesignerDto.DesignerProductResponse> products = documents.stream()
                .map(document -> productsById.get(document.getProductId()))
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toMap(
                        Product::getProductId,
                        this::toDesignerProductResponse,
                        (existing, ignored) -> existing,
                        LinkedHashMap::new
                ))
                .values()
                .stream()
                .sorted(Comparator.comparing(DesignerDto.DesignerProductResponse::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();

        Set<Long> publishedIds = customProductRepository.findByMemberMemberIdAndPublishedProductIdIsNotNull(memberId).stream()
                .map(CustomProduct::getPublishedProductId).collect(Collectors.toSet());
        Map<Long, DesignerDto.DesignerProductResponse> allProducts = new LinkedHashMap<>();
        (publishedIds.isEmpty() ? List.<Product>of() : productRepository.findPublicByIds(publishedIds)).stream().map(this::toDesignerProductResponse)
                .sorted(Comparator.comparing(DesignerDto.DesignerProductResponse::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .forEach(p -> allProducts.put(p.getProductId(), p));
        products.forEach(p -> allProducts.putIfAbsent(p.getProductId(), p));
        products = member.isDesignerShowProductsSection() ? List.copyOf(allProducts.values()) : List.of();

        return DesignerDto.DesignerDetailResponse.builder()
                .memberId(member.getMemberId())
                .nickname(resolveDesignerName(member))
                .profileImageUrl(member.getProfileImageUrl())
                .bannerImageUrl(member.getDesignerBannerImageUrl())
                .bannerPosition(member.getDesignerBannerPosition())
                .accentColor(member.getDesignerAccentColor())
                .showProducts(member.isDesignerShowProductsSection())
                .showDesigns(member.isDesignerShowDesignsSection())
                .bio(member.getDesignerBio())
                .headline(buildHeadline(products, designs))
                .designCount(designs.size())
                .goodsCount(products.size())
                .followerCount(designerFollowRepository.countByFollowingMemberMemberId(memberId))
                .products(products)
                .designs(designs)
                .build();
    }

    private List<DesignerDto.DesignerCardResponse> toDesignerCards(List<Long> memberIds) {
        if (memberIds.isEmpty()) return List.of();
        var members = memberRepository.findAllById(memberIds).stream()
                .filter(m -> m.getStatus() == org.kyungmin.goodsboys.commerce.entity.MemberStatus.ACTIVE)
                .collect(Collectors.toMap(Member::getMemberId, m -> m));
        var documents = aiDesignDocumentRepository.findByMemberIdInAndReviewStatusOrderByUpdatedAtDesc(
                memberIds, DesignReviewStatus.APPROVED);
        Set<Long> productIds = documents.stream().map(AiDesignDocument::getProductId).collect(Collectors.toSet());
        Map<Long, Product> productsById = (productIds.isEmpty() ? List.<Product>of() : productRepository.findPublicByIds(productIds))
                .stream().collect(Collectors.toMap(Product::getProductId, p -> p));
        var publicDocuments = documents.stream().filter(d -> productsById.containsKey(d.getProductId())).toList();
        var byMember = publicDocuments.stream().collect(Collectors.groupingBy(AiDesignDocument::getMemberId));
        var visibleDesigns = publicDocuments.stream().filter(d -> members.containsKey(d.getMemberId())
                && members.get(d.getMemberId()).isDesignerShowDesignsSection()).toList();
        var designIds = visibleDesigns.stream().map(AiDesignDocument::getAiDesignId).toList();
        Map<Long, Map<String, Long>> likesByMember = new HashMap<>();
        if (!designIds.isEmpty()) {
            java.util.stream.Stream.concat(customProductLikeRepository.countForDesigns(designIds).stream(),
                    customProductLikeRepository.countPublishedLikesForDesigns(designIds).stream())
                    .forEach(row -> likesByMember.computeIfAbsent(((Number) row[0]).longValue(), ignored -> new HashMap<>())
                            .merge((String) row[1], ((Number) row[2]).longValue(), Long::sum));
        }
        var followers = designerFollowRepository.countForDesigners(memberIds).stream()
                .collect(Collectors.toMap(row -> ((Number) row[0]).longValue(), row -> ((Number) row[1]).longValue()));
        Map<Long, AiDesignDocument> featuredDocuments = new HashMap<>();
        for (Long memberId : memberIds) {
            Member member = members.get(memberId);
            if (member == null || !member.isDesignerShowDesignsSection()) continue;
            Map<String, Long> likes = likesByMember.getOrDefault(memberId, Map.of());
            byMember.getOrDefault(memberId, List.of()).stream().min(
                    Comparator.<AiDesignDocument>comparingLong(d -> likes.getOrDefault(d.getAiDesignId(), 0L)).reversed()
                            .thenComparing(AiDesignDocument::getUpdatedAt, Comparator.nullsLast(Comparator.reverseOrder()))
                            .thenComparing(AiDesignDocument::getAiDesignId))
                    .ifPresent(d -> featuredDocuments.put(memberId, d));
        }
        var featuredResponses = designResponses(List.copyOf(featuredDocuments.values()), productsById);
        return memberIds.stream().filter(members::containsKey).map(memberId -> {
            Member member = members.get(memberId);
            var memberDocuments = byMember.getOrDefault(memberId, List.of());
            long designCount = member.isDesignerShowDesignsSection() ? memberDocuments.size() : 0;
            var products = member.isDesignerShowProductsSection() ? memberDocuments.stream()
                    .map(AiDesignDocument::getProductId).distinct().map(productsById::get)
                    .map(this::toDesignerProductResponse).toList() : List.<DesignerDto.DesignerProductResponse>of();
            var featuredDocument = featuredDocuments.get(memberId);
            var featured = featuredDocument == null ? null : featuredResponses.get(featuredDocument.getAiDesignId());
            return DesignerDto.DesignerCardResponse.builder()
                    .memberId(member.getMemberId())
                    .nickname(resolveDesignerName(member))
                    .profileImageUrl(member.getProfileImageUrl())
                    .bannerImageUrl(member.getDesignerBannerImageUrl())
                    .bannerPosition(member.getDesignerBannerPosition())
                    .headline(buildHeadline(products, designCount))
                    .designCount(designCount)
                    .goodsCount(products.size())
                    .followerCount(followers.getOrDefault(memberId, 0L))
                    .featuredDesign(featured)
                    .featuredDesignLikeCount(featured == null ? 0 : likesByMember.getOrDefault(memberId, Map.of()).getOrDefault(featured.getAiDesignId(), 0L))
                    .latestDesignThumbnailUrl(featured == null ? null : firstNonBlank(featured.getThumbnailUrl(), featured.getPreviewImageUrl()))
                    .build();
        }).toList();
    }

    private DesignerDto.DesignerProductResponse toDesignerProductResponse(Product product) {
        return DesignerDto.DesignerProductResponse.builder()
                .productId(product.getProductId())
                .name(product.getName())
                .description(product.getDescription())
                .categoryName(product.getCategory() != null ? product.getCategory().getName() : null)
                .thumbnailUrl(product.getThumbnailUrl())
                .createdAt(product.getCreatedAt())
                .build();
    }

    private Map<String, DesignerDto.DesignerDesignResponse> designResponses(
            List<AiDesignDocument> documents, Map<Long, Product> productsById) {
        if (documents.isEmpty()) return Map.of();
        var ids = documents.stream().map(AiDesignDocument::getAiDesignId).toList();
        var versions = aiDesignVersionRepository.findLatestForDesigns(ids).stream()
                .collect(Collectors.toMap(v -> v.getAiDesignDocument().getAiDesignId(), v -> v));
        var customs = customProductRepository.findLatestForDesigns(ids).stream()
                .collect(Collectors.toMap(CustomProductRepository.DesignSummary::getAiDesignId, c -> c));
        return documents.stream().collect(Collectors.toMap(AiDesignDocument::getAiDesignId,
                d -> toDesignerDesignResponse(d, productsById.get(d.getProductId()),
                        versions.get(d.getAiDesignId()), customs.get(d.getAiDesignId()))));
    }

    private DesignerDto.DesignerDesignResponse toDesignerDesignResponse(AiDesignDocument document, Product product,
            AiDesignVersion latestVersion, CustomProductRepository.DesignSummary customProduct) {
        return DesignerDto.DesignerDesignResponse.builder()
                .aiDesignId(document.getAiDesignId())
                .customProductId(customProduct != null ? customProduct.getCustomProductId() : null)
                .productId(document.getProductId())
                .productName(product != null ? product.getName() : null)
                .categoryName(product != null && product.getCategory() != null ? product.getCategory().getName() : null)
                .previewImageUrl(latestVersion != null ? latestVersion.getPreviewImageUrl() : null)
                .thumbnailUrl(latestVersion != null ? latestVersion.getThumbnailUrl() : null)
                .detailDescription(customProduct != null ? customProduct.getDetailDescription() : null)
                .latestVersionNo(document.getLatestVersionNo())
                .updatedAt(document.getUpdatedAt())
                .build();
    }

    private String resolveDesignerName(Member member) {
        return firstNonBlank(member.getNickname(), member.getName(), "Designer");
    }

    private String buildHeadline(List<DesignerDto.DesignerProductResponse> products, long designCount) {
        String categoryName = products.stream()
                .map(DesignerDto.DesignerProductResponse::getCategoryName)
                .filter(value -> value != null && !value.isBlank())
                .findFirst()
                .orElse("Custom");

        return categoryName + " design portfolio with " + designCount + " works";
    }

    private String buildHeadline(List<DesignerDto.DesignerProductResponse> products,
                                 List<DesignerDto.DesignerDesignResponse> designs) {
        return buildHeadline(products, designs.size());
    }

    private String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return null;
    }
}
