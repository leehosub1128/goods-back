package org.kyungmin.goodsboys.content.service;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.common.file.DesignImageStorageService.StoredCompletedDesign;
import org.kyungmin.goodsboys.content.dto.AdminDesignDto;
import org.kyungmin.goodsboys.content.dto.CustomDesignDto;
import org.kyungmin.goodsboys.content.dto.PublicDesignDto;
import org.kyungmin.goodsboys.content.entity.AiDesignDocument;
import org.kyungmin.goodsboys.content.entity.AiDesignVersion;
import org.kyungmin.goodsboys.content.entity.DesignVersionSaveType;
import org.kyungmin.goodsboys.content.entity.DesignReviewStatus;
import org.kyungmin.goodsboys.content.util.DesignMetadataExtractor;
import org.kyungmin.goodsboys.common.file.DesignImageStorageService;
import org.kyungmin.goodsboys.content.repository.AiDesignDocumentRepository;
import org.kyungmin.goodsboys.content.repository.AiDesignVersionRepository;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.springframework.stereotype.Service;
import org.springframework.data.domain.Sort;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
@Transactional(transactionManager = "contentTransactionManager", readOnly = true)
public class CustomDesignService {

    private final AiDesignDocumentRepository aiDesignDocumentRepository;
    private final AiDesignVersionRepository aiDesignVersionRepository;
    private final DesignImageStorageService designImageStorageService;
    private final DesignMetadataExtractor designMetadataExtractor;
    private final org.kyungmin.goodsboys.commerce.repository.MemberRepository memberRepository;

    @Transactional(transactionManager = "contentTransactionManager")
    public CustomDesignDto.DesignDocumentResponse createDocument(CustomDesignDto.CreateDocumentRequest request, Long memberId) {
        if (request.getParentVersionId() != null) throw new CustomException(ErrorCode.INVALID_INPUT);
        if (aiDesignDocumentRepository.existsById(request.getAiDesignId())) {
            throw new IllegalArgumentException("이미 존재하는 디자인 문서입니다.");
        }

        DesignMetadataExtractor.Metadata metadata = designMetadataExtractor.extract(
                request.getDesignJson(),
                request.getDesignName(),
                request.getDesignDescription()
        );
        assertUniqueDesignName(memberId, metadata.getDesignName(), null);

        AiDesignDocument document = AiDesignDocument.builder()
                .aiDesignId(request.getAiDesignId())
                .memberId(memberId)
                .productId(request.getProductId())
                .latestVersionNo(1)
                .build();

        aiDesignDocumentRepository.save(document);

        AiDesignVersion version = AiDesignVersion.builder()
                .aiDesignDocument(document)
                .versionNo(1)
                .designJson(request.getDesignJson())
                .designName(metadata.getDesignName())
                .designDescription(metadata.getDesignDescription())
                .previewImageUrl(request.getPreviewImageUrl())
                .thumbnailUrl(request.getThumbnailUrl())
                .variantName(request.getVariantName() != null ? request.getVariantName() : "기본 변형")
                .parentVersionId(request.getParentVersionId())
                .canvasWidth(metadata.getCanvasWidth())
                .canvasHeight(metadata.getCanvasHeight())
                .objectCount(metadata.getObjectCount())
                .textObjectCount(metadata.getTextObjectCount())
                .pathObjectCount(metadata.getPathObjectCount())
                .imageObjectCount(metadata.getImageObjectCount())
                .primaryColor(metadata.getPrimaryColor())
                .fontFamilies(metadata.getFontFamilies())
                .mode(metadata.getMode())
                .goodsType(metadata.getGoodsType())
                .designType(metadata.getDesignType())
                .toneAndMood(metadata.getToneAndMood())
                .requestMessage(metadata.getRequestMessage())
                .productName(metadata.getProductName())
                .canvasJson(metadata.getCanvasJson())
                .savedAt(metadata.getSavedAt())
                .layerCount(metadata.getLayerCount())
                .layerNames(metadata.getLayerNames())
                .objectTypes(metadata.getObjectTypes())
                .textContents(metadata.getTextContents())
                .saveType(request.getSaveType() != null ? request.getSaveType() : DesignVersionSaveType.MANUAL)
                .build();

        aiDesignVersionRepository.save(version);
        return getDocument(document.getAiDesignId());
    }

    public CustomDesignDto.DesignDocumentResponse getDocument(String aiDesignId) {
        AiDesignDocument document = aiDesignDocumentRepository.findById(aiDesignId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        List<CustomDesignDto.DesignVersionResponse> versions = aiDesignVersionRepository
                .findByAiDesignDocumentAiDesignIdOrderByVersionNoAsc(aiDesignId)
                .stream()
                .map(CustomDesignDto.DesignVersionResponse::from)
                .toList();

        return CustomDesignDto.DesignDocumentResponse.from(document, versions);
    }

    public CustomDesignDto.DesignDocumentResponse getDocument(String aiDesignId, Long memberId) {
        AiDesignDocument document = requireOwnedDocument(aiDesignId, memberId);

        List<CustomDesignDto.DesignVersionResponse> versions = aiDesignVersionRepository
                .findByAiDesignDocumentAiDesignIdOrderByVersionNoAsc(aiDesignId)
                .stream()
                .map(CustomDesignDto.DesignVersionResponse::from)
                .toList();

        return CustomDesignDto.DesignDocumentResponse.from(document, versions);
    }

    public List<CustomDesignDto.DesignDocumentResponse> getDocumentsByMember(Long memberId) {
        return aiDesignDocumentRepository.findByMemberIdOrderByUpdatedAtDesc(memberId)
                .stream()
                .map(document -> getDocument(document.getAiDesignId()))
                .toList();
    }

    public List<AdminDesignDto.DesignSummaryResponse> getAllDocumentsForAdmin() {
        var documents = aiDesignDocumentRepository.findAll(Sort.by(Sort.Direction.DESC, "updatedAt", "aiDesignId"));
        if (documents.isEmpty()) return List.of();
        var versions = aiDesignVersionRepository.findLatestForDesigns(documents.stream().map(AiDesignDocument::getAiDesignId).toList())
                .stream().collect(java.util.stream.Collectors.toMap(v -> v.getAiDesignDocument().getAiDesignId(), v -> v));
        return documents.stream().map(d -> AdminDesignDto.DesignSummaryResponse.from(d, versions.get(d.getAiDesignId()))).toList();
    }

    public org.kyungmin.goodsboys.common.response.PagedResult<PublicDesignDto.DesignCardResponse> getApprovedDesigns(int page, int size) {
        var pageable = org.kyungmin.goodsboys.common.response.PagedResult.request(page, size);
        var activeIds = memberRepository.findActiveMemberIds();
        org.springframework.data.domain.Page<AiDesignDocument> approved = activeIds.isEmpty()
                ? org.springframework.data.domain.Page.empty(pageable)
                : aiDesignDocumentRepository.findByMemberIdInAndReviewStatusOrderByUpdatedAtDescAiDesignIdDesc(
                        activeIds, DesignReviewStatus.APPROVED, pageable);
        var latestVersions = approved.isEmpty() ? java.util.Map.<String, AiDesignVersion>of()
                : aiDesignVersionRepository.findLatestForDesigns(approved.stream().map(AiDesignDocument::getAiDesignId).toList())
                    .stream().collect(java.util.stream.Collectors.toMap(v -> v.getAiDesignDocument().getAiDesignId(), v -> v));
        return org.kyungmin.goodsboys.common.response.PagedResult.from(approved.map(document -> {
            AiDesignVersion latest = latestVersions.get(document.getAiDesignId());
            return PublicDesignDto.DesignCardResponse.from(document, latest);
        }));
    }

    @Transactional(transactionManager = "contentTransactionManager")
    public void updateReviewStatus(String aiDesignId, DesignReviewStatus reviewStatus) {
        if (reviewStatus == null || reviewStatus == DesignReviewStatus.PENDING) {
            throw new IllegalArgumentException("승인 또는 반려 상태를 선택해 주세요.");
        }
        AiDesignDocument document = aiDesignDocumentRepository.findForUpdate(aiDesignId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        document.updateReviewStatus(reviewStatus);
    }

    @Transactional(transactionManager = "contentTransactionManager")
    public CustomDesignDto.DesignVersionResponse saveVersion(String aiDesignId, CustomDesignDto.SaveVersionRequest request, Long memberId) {
        AiDesignDocument document = aiDesignDocumentRepository.findForUpdate(aiDesignId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        if (!document.getMemberId().equals(memberId)) throw new CustomException(ErrorCode.ACCESS_DENIED);
        AiDesignVersion parent = request.getParentVersionId() == null ? null : aiDesignVersionRepository
                .findById(request.getParentVersionId()).orElseThrow(() -> new CustomException(ErrorCode.INVALID_INPUT));
        if (parent != null && !parent.getAiDesignDocument().getAiDesignId().equals(aiDesignId)) {
            throw new CustomException(ErrorCode.INVALID_INPUT);
        }

        int nextVersionNo = aiDesignVersionRepository.findTopByAiDesignDocumentAiDesignIdOrderByVersionNoDesc(aiDesignId)
                .map(version -> version.getVersionNo() + 1)
                .orElse(document.getLatestVersionNo() + 1);

        DesignMetadataExtractor.Metadata metadata = designMetadataExtractor.extract(
                request.getDesignJson(),
                request.getDesignName(),
                request.getDesignDescription()
        );
        assertUniqueDesignName(document.getMemberId(), metadata.getDesignName(), aiDesignId);

        AiDesignVersion version = AiDesignVersion.builder()
                .aiDesignDocument(document)
                .versionNo(nextVersionNo)
                .designJson(request.getDesignJson())
                .designName(metadata.getDesignName())
                .designDescription(metadata.getDesignDescription())
                .previewImageUrl(request.getPreviewImageUrl())
                .thumbnailUrl(request.getThumbnailUrl())
                .variantName(request.getVariantName() != null ? request.getVariantName() : parent != null ? parent.getVariantName() : "기본 변형")
                .parentVersionId(request.getParentVersionId())
                .canvasWidth(metadata.getCanvasWidth())
                .canvasHeight(metadata.getCanvasHeight())
                .objectCount(metadata.getObjectCount())
                .textObjectCount(metadata.getTextObjectCount())
                .pathObjectCount(metadata.getPathObjectCount())
                .imageObjectCount(metadata.getImageObjectCount())
                .primaryColor(metadata.getPrimaryColor())
                .fontFamilies(metadata.getFontFamilies())
                .mode(metadata.getMode())
                .goodsType(metadata.getGoodsType())
                .designType(metadata.getDesignType())
                .toneAndMood(metadata.getToneAndMood())
                .requestMessage(metadata.getRequestMessage())
                .productName(metadata.getProductName())
                .canvasJson(metadata.getCanvasJson())
                .savedAt(metadata.getSavedAt())
                .layerCount(metadata.getLayerCount())
                .layerNames(metadata.getLayerNames())
                .objectTypes(metadata.getObjectTypes())
                .textContents(metadata.getTextContents())
                .saveType(request.getSaveType() != null ? request.getSaveType() : DesignVersionSaveType.MANUAL)
                .build();

        document.updateLatestVersionNo(nextVersionNo);
        document.updateReviewStatus(DesignReviewStatus.PENDING);
        aiDesignVersionRepository.save(version);

        return CustomDesignDto.DesignVersionResponse.from(version);
    }

    public List<CustomDesignDto.DesignVersionResponse> getVersions(String aiDesignId, Long memberId) {
        requireOwnedDocument(aiDesignId, memberId);

        return aiDesignVersionRepository.findByAiDesignDocumentAiDesignIdOrderByVersionNoAsc(aiDesignId)
                .stream()
                .map(CustomDesignDto.DesignVersionResponse::from)
                .toList();
    }

    public CustomDesignDto.DesignImageUploadResponse uploadDesignImage(MultipartFile file, String oldImageUrl) {
        // Uploaded URLs may already belong to immutable versions or another member.
        String imageUrl = designImageStorageService.store(file, null);
        return CustomDesignDto.DesignImageUploadResponse.builder()
                .imageUrl(imageUrl)
                .build();
    }

    public CustomDesignDto.CompletedDesignSaveResponse saveCompletedDesign(
            String aiDesignId,
            MultipartFile file,
            String designJson,
            Long memberId
    ) {
        requireOwnedDocument(aiDesignId, memberId);

        StoredCompletedDesign stored = designImageStorageService.storeCompletedDesign(
                aiDesignId,
                file,
                designJson
        );

        return CustomDesignDto.CompletedDesignSaveResponse.builder()
                .imageUrl(stored.imageUrl())
                .jsonUrl(stored.jsonUrl())
                .build();
    }

    @Transactional(transactionManager = "contentTransactionManager")
    public void deleteDocument(String aiDesignId, Long memberId) {
        AiDesignDocument document = requireOwnedDocument(aiDesignId, memberId);

        aiDesignVersionRepository.deleteByAiDesignDocumentAiDesignId(aiDesignId);
        aiDesignDocumentRepository.delete(document);
        designImageStorageService.deleteCompletedDesign(aiDesignId);
    }

    private AiDesignDocument requireOwnedDocument(String aiDesignId, Long memberId) {
        AiDesignDocument document = aiDesignDocumentRepository.findById(aiDesignId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        if (!document.getMemberId().equals(memberId)) {
            throw new CustomException(ErrorCode.ACCESS_DENIED);
        }

        return document;
    }

    private void assertUniqueDesignName(Long memberId, String designName, String excludeAiDesignId) {
        String normalized = normalizeDesignName(designName);
        if (normalized.isBlank()) {
            return;
        }

        boolean duplicated = aiDesignVersionRepository.existsLatestDesignNameByMemberId(
                memberId,
                normalized,
                excludeAiDesignId
        );
        if (duplicated) {
            throw new IllegalArgumentException("이미 사용중인 디자인 이름입니다. 다른 이름으로 저장해주세요.");
        }
    }

    private String normalizeDesignName(String value) {
        if (value == null) {
            return "";
        }
        return value.trim().toLowerCase(Locale.ROOT);
    }
}
