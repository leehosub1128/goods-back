package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.dto.AdminDto;
import org.kyungmin.goodsboys.commerce.dto.CustomProductCreateDto;
import org.kyungmin.goodsboys.commerce.dto.CustomProductSyncDto;
import org.kyungmin.goodsboys.commerce.entity.CustomProduct;
import org.kyungmin.goodsboys.commerce.entity.CustomProductStatus;
import org.kyungmin.goodsboys.commerce.entity.DesignDraft;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.repository.CustomProductRepository;
import org.kyungmin.goodsboys.commerce.repository.CustomProgressRepository;
import org.kyungmin.goodsboys.commerce.repository.DesignDraftRepository;
import org.kyungmin.goodsboys.commerce.repository.DesignPricingRepository;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductInspectionRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductRepository;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.kyungmin.goodsboys.content.repository.AiDesignDocumentRepository;
import org.kyungmin.goodsboys.content.repository.AiDesignVersionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class CustomProductSyncService {

    private final MemberRepository memberRepository;
    private final ProductRepository productRepository;
    private final DesignDraftRepository designDraftRepository;
    private final CustomProductRepository customProductRepository;
    private final ProductInspectionRepository productInspectionRepository;
    private final DesignPricingRepository designPricingRepository;
    private final CustomProgressRepository customProgressRepository;
    private final AiDesignDocumentRepository aiDesignDocumentRepository;
    private final AiDesignVersionRepository aiDesignVersionRepository;

    @Transactional(readOnly = true)
    public List<AdminDto.CustomProductSummaryResponse> getMyCustomProducts(Long memberId) {
        return customProductRepository.findByMemberMemberIdOrderByCreatedAtDesc(memberId)
                .stream()
                .map(AdminDto.CustomProductSummaryResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AdminDto.InspectionResponse> getMyCustomProductInspections(Long memberId, Long customProductId) {
        requireOwnedCustomProduct(memberId, customProductId);
        return productInspectionRepository.findByCustomProductCustomProductIdOrderByCreatedAtDesc(customProductId)
                .stream()
                .map(AdminDto.InspectionResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AdminDto.PricingResponse> getMyCustomProductPricings(Long memberId, Long customProductId) {
        requireOwnedCustomProduct(memberId, customProductId);
        return designPricingRepository.findByCustomProductCustomProductIdOrderByCreatedAtDesc(customProductId)
                .stream()
                .map(AdminDto.PricingResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AdminDto.ProgressResponse> getMyCustomProductProgresses(Long memberId, Long customProductId) {
        requireOwnedCustomProduct(memberId, customProductId);
        return customProgressRepository.findByCustomProductCustomProductIdOrderByChangedAtDesc(customProductId)
                .stream()
                .map(AdminDto.ProgressResponse::from)
                .toList();
    }

    public void resubmitCustomProduct(Long memberId, Long customProductId) {
        CustomProduct customProduct = requireOwnedCustomProduct(memberId, customProductId);

        if (customProduct.getStatus() != CustomProductStatus.REJECTED) {
            throw new CustomException(ErrorCode.INVALID_INPUT);
        }

        customProduct.submitForInspection();
    }

    public CustomProductSyncDto.SyncFromDesignResponse syncFromDesignSave(
            Long memberId,
            CustomProductSyncDto.SyncFromDesignRequest request
    ) {
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        Product product = resolveProduct(request.getProductId());
        requireOwnedSource(request.getAiDesignId(), memberId, false);

        DesignDraft designDraft = designDraftRepository.findByAiDesignId(request.getAiDesignId())
                .orElseGet(() -> DesignDraft.builder()
                        .aiDesignId(request.getAiDesignId())
                        .member(member)
                        .product(product)
                        .build());

        if (!designDraft.getMember().getMemberId().equals(memberId)) throw new CustomException(ErrorCode.ACCESS_DENIED);
        designDraft.syncFromDesignSave(
                member,
                product,
                request.getDesignName(),
                request.getDesignDescription(),
                request.getCurrentVersionNo(),
                request.getPreviewImageUrl(),
                request.getThumbnailUrl()
        );

        DesignDraft savedDraft = designDraftRepository.save(designDraft);

        CustomProduct customProduct = customProductRepository
                .findTopByDesignDraftAiDesignIdOrderByCustomProductIdDesc(request.getAiDesignId())
                .orElse(null);

        if (customProduct != null && !customProduct.getMember().getMemberId().equals(memberId)) {
            throw new CustomException(ErrorCode.ACCESS_DENIED);
        }
        if (customProduct != null && customProduct.getStatus() != CustomProductStatus.DRAFT) {
            throw new CustomException(ErrorCode.INVALID_INPUT);
        }

        boolean created = customProduct == null;

        if (customProduct == null) {
            customProduct = CustomProduct.builder()
                    .member(member)
                    .product(product)
                    .designDraft(savedDraft)
                    .build();
        }

        customProduct.syncFromDesignSave(
                member,
                product,
                savedDraft,
                request.getPreviewImageUrl(),
                request.getFinalImageUrl()
        );
        setDesignSnapshot(customProduct, request.getAiDesignId(), request.getCurrentVersionNo());

        if (request.getCustomizationJson() != null) {
            customProduct.updateCustomization(CustomizationValidator.validate(request.getCustomizationJson()));
        }
        CustomProduct savedCustomProduct = customProductRepository.save(customProduct);

        return CustomProductSyncDto.SyncFromDesignResponse.builder()
                .customProductId(savedCustomProduct.getCustomProductId())
                .designDraftId(savedDraft.getDesignDraftId())
                .created(created)
                .build();
    }

    public CustomProductCreateDto.CreateFromDesignResponse createCustomProductFromDesign(
            Long memberId,
            CustomProductCreateDto.CreateFromDesignRequest request
    ) {
        if (request.getSubmissionKey() != null) {
            var previous = customProductRepository.findBySubmissionKey(request.getSubmissionKey());
            if (previous.isPresent()) {
                CustomProduct existing = previous.orElseThrow();
                if (!existing.getMember().getMemberId().equals(memberId)
                        || !existing.getDesignDraft().getAiDesignId().equals(request.getAiDesignId())) {
                    throw new CustomException(ErrorCode.ACCESS_DENIED);
                }
                return CustomProductCreateDto.CreateFromDesignResponse.builder()
                        .customProductId(existing.getCustomProductId())
                        .designDraftId(existing.getDesignDraft().getDesignDraftId())
                        .build();
            }
        }
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        Product product = resolveProduct(request.getProductId());
        requireOwnedSource(request.getAiDesignId(), memberId, request.getSubmissionKey() != null);

        DesignDraft designDraft = designDraftRepository.findByAiDesignId(request.getAiDesignId())
                .orElseGet(() -> DesignDraft.builder()
                        .aiDesignId(request.getAiDesignId())
                        .member(member)
                        .product(product)
                        .build());

        if (!designDraft.getMember().getMemberId().equals(memberId)) throw new CustomException(ErrorCode.ACCESS_DENIED);
        designDraft.syncFromDesignSave(
                member,
                product,
                request.getDesignName(),
                request.getDesignDescription(),
                request.getCurrentVersionNo(),
                request.getPreviewImageUrl(),
                request.getThumbnailUrl()
        );

        DesignDraft savedDraft = designDraftRepository.save(designDraft);

        CustomProduct customProduct = CustomProduct.builder()
                .member(member)
                .product(product)
                .designDraft(savedDraft)
                .status(CustomProductStatus.DRAFT)
                .build();

        customProduct.syncFromDesignSave(
                member,
                product,
                savedDraft,
                request.getPreviewImageUrl(),
                request.getFinalImageUrl()
        );
        setDesignSnapshot(customProduct, request.getAiDesignId(), request.getCurrentVersionNo());
        customProduct.setSubmissionKey(request.getSubmissionKey());
        customProduct.submitForInspection();

        customProduct.updateCustomization(CustomizationValidator.validate(request.getCustomizationJson()));
        CustomProduct savedCustomProduct = customProductRepository.save(customProduct);

        return CustomProductCreateDto.CreateFromDesignResponse.builder()
                .customProductId(savedCustomProduct.getCustomProductId())
                .designDraftId(savedDraft.getDesignDraftId())
                .build();
    }

    public CustomProductSyncDto.UpdateDetailDescriptionResponse updateDetailDescription(
            Long memberId,
            Long customProductId,
            CustomProductSyncDto.UpdateDetailDescriptionRequest request
    ) {
        CustomProduct customProduct = requireOwnedCustomProduct(memberId, customProductId);

        customProduct.updateDetailDescription(request.getDetailDescription());

        return CustomProductSyncDto.UpdateDetailDescriptionResponse.builder()
                .customProductId(customProduct.getCustomProductId())
                .detailDescription(customProduct.getDetailDescription())
                .build();
    }

    private CustomProduct requireOwnedCustomProduct(Long memberId, Long customProductId) {
        CustomProduct customProduct = customProductRepository.findById(customProductId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        if (!customProduct.getMember().getMemberId().equals(memberId)) {
            throw new CustomException(ErrorCode.ACCESS_DENIED);
        }

        return customProduct;
    }

    private void requireOwnedSource(String aiDesignId, Long memberId, boolean requireDocument) {
        var document = aiDesignDocumentRepository.findById(aiDesignId);
        if (requireDocument && document.isEmpty()) {
            throw new CustomException(ErrorCode.CONTENT_NOT_FOUND);
        }
        document.ifPresent(source -> {
            if (!source.getMemberId().equals(memberId)) {
                throw new CustomException(ErrorCode.ACCESS_DENIED);
            }
        });
        designDraftRepository.findByAiDesignId(aiDesignId).ifPresent(draft -> {
            if (!draft.getMember().getMemberId().equals(memberId)) {
                throw new CustomException(ErrorCode.ACCESS_DENIED);
            }
        });
    }

    private void setDesignSnapshot(CustomProduct product, String aiDesignId, Integer versionNo) {
        var document = aiDesignDocumentRepository.findById(aiDesignId);
        if (document.isEmpty()) {
            return; // Legacy commerce-only drafts have no content document.
        }
        int resolvedVersionNo = versionNo != null ? versionNo : document.orElseThrow().getLatestVersionNo();
        if (resolvedVersionNo < 1) {
            throw new CustomException(ErrorCode.INVALID_INPUT);
        }
        String designJson = aiDesignVersionRepository
                .findByAiDesignDocumentAiDesignIdAndVersionNo(aiDesignId, resolvedVersionNo)
                .orElseThrow(() -> new CustomException(ErrorCode.INVALID_INPUT))
                .getDesignJson();
        product.setDesignSnapshot(designJson, resolvedVersionNo);
    }

    private Product resolveProduct(Long productId) {
        if (productId == null || productId <= 0) {
            throw new CustomException(ErrorCode.INVALID_INPUT);
        }
        return productRepository.findById(productId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
    }
}
