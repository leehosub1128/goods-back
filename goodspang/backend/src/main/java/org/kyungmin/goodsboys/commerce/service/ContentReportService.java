package org.kyungmin.goodsboys.commerce.service;

import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.ContentReport;
import org.kyungmin.goodsboys.commerce.entity.ContentReport.*;
import org.kyungmin.goodsboys.commerce.entity.MemberStatus;
import org.kyungmin.goodsboys.commerce.entity.RoleName;
import org.kyungmin.goodsboys.commerce.entity.AccountModeration;
import org.kyungmin.goodsboys.commerce.repository.*;
import org.kyungmin.goodsboys.content.repository.AiDesignDocumentRepository;
import org.kyungmin.goodsboys.content.repository.AiDesignVersionRepository;
import org.kyungmin.goodsboys.common.exception.*;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @RequiredArgsConstructor
@Transactional("commerceTransactionManager")
public class ContentReportService {
    private final ContentReportRepository reports;
    private final ProductRepository products;
    private final CustomProductRepository customProducts;
    private final MemberRepository members;
    private final AiDesignDocumentRepository designs;
    private final AiDesignVersionRepository designVersions;
    private final MemberRoleRepository roles;
    private final AccountModerationRepository moderation;
    public record Create(@NotNull TargetType targetType, @NotBlank @Size(max=255) String targetId,
                         @NotNull Reason reason, @Size(max=2000) String detail) {}
    public record Process(@NotNull Status status, @NotBlank @Size(max=2000) String note, @NotNull Long version, Action action) {}
    public record ReportView(Long id, Long reporterId, String reporterNickname, TargetType targetType, String targetId,
                             Reason reason, String detail, Status status, String processingNote, Long processedBy,
                             java.time.LocalDateTime createdAt, long version, Long ownerId, String ownerNickname,
                             MemberStatus ownerStatus, boolean canModerate, java.util.List<AccountModeration> actions,
                             String evidenceSnapshot) {}

    private Long owner(ContentReport report) {
        if (report.getOwnerIdSnapshot() != null) return report.getOwnerIdSnapshot();
        // Only a legacy designer target identifies an account without mutable ownership lookup.
        if (report.getEvidenceSnapshot() == null && report.getTargetType() == TargetType.DESIGNER) {
            try { return Long.valueOf(report.getTargetId()); }
            catch (NumberFormatException ignored) { return null; }
        }
        return null;
    }

    private String evidence(Object... fields) {
        var snapshot = new java.util.LinkedHashMap<String, Object>();
        for (int i = 0; i < fields.length; i += 2) snapshot.put((String) fields[i], fields[i + 1]);
        try { return new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(snapshot); }
        catch (com.fasterxml.jackson.core.JsonProcessingException e) { throw new IllegalStateException("Cannot capture report evidence", e); }
    }

    public Long create(Long reporter, Create request) {
        members.findByIdForUpdate(reporter).orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
        String target = request.targetId().trim();
        Long owner;
        String snapshot;
        if (request.targetType() == TargetType.DESIGN) {
            var design = designs.findById(target).orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
            owner = design.getMemberId();
            var version = designVersions.findByAiDesignDocumentAiDesignIdAndVersionNo(target, design.getLatestVersionNo()).orElse(null);
            snapshot = evidence("designId", target, "productId", design.getProductId(), "versionNo", design.getLatestVersionNo(),
                    "name", version == null ? null : version.getDesignName(),
                    "description", version == null ? null : version.getDesignDescription(),
                    "designJson", version == null ? null : version.getDesignJson(),
                    "canvasJson", version == null ? null : version.getCanvasJson(),
                    "previewImageUrl", version == null ? null : version.getPreviewImageUrl(),
                    "thumbnailUrl", version == null ? null : version.getThumbnailUrl());
        } else {
            long id;
            try { id = Long.parseLong(target); } catch (NumberFormatException e) { throw new IllegalArgumentException("대상 ID가 올바르지 않습니다."); }
            target = Long.toString(id);
            if (request.targetType() == TargetType.DESIGNER) {
                var designer = members.findById(id).orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
                owner = designer.getMemberId();
                snapshot = evidence("nickname", designer.getNickname(), "bio", designer.getDesignerBio(), "profileImageUrl", designer.getProfileImageUrl());
            } else {
                var product = products.findById(id).orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
                owner = customProducts.findByPublishedProductId(id).map(p -> p.getMember().getMemberId()).orElse(null);
                snapshot = evidence("name", product.getName(), "description", product.getDescription(),
                        "hashtags", product.getHashtags(), "thumbnailUrl", product.getThumbnailUrl());
            }
        }
        if (reporter.equals(owner)) throw new IllegalArgumentException("자신의 콘텐츠는 신고할 수 없습니다.");
        if (reports.existsByReporterIdAndTargetTypeAndTargetId(reporter, request.targetType(), target))
            throw new IllegalArgumentException("이미 신고한 콘텐츠입니다.");
        return reports.save(new ContentReport(reporter, request.targetType(), target, request.reason(), request.detail(), owner, snapshot)).getId();
    }
    @Transactional(value = "commerceTransactionManager", readOnly = true)
    public Page<ReportView> list(Status status, int page) {
        if (page < 0) throw new IllegalArgumentException("페이지가 올바르지 않습니다.");
        Pageable pageable = PageRequest.of(page, 20, Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        return (status == null ? reports.findAll(pageable) : reports.findByStatus(status, pageable)).map(r -> {
            Long ownerId = owner(r);
            var member = ownerId == null ? null : members.findById(ownerId).orElse(null);
            return new ReportView(r.getId(), r.getReporterId(), members.findById(r.getReporterId()).map(m -> m.getNickname()).orElse("탈퇴한 회원"),
                    r.getTargetType(), r.getTargetId(), r.getReason(), r.getDetail(), r.getStatus(), r.getProcessingNote(),
                    r.getProcessedBy(), r.getCreatedAt(), r.getVersion(), ownerId, member == null ? null : member.getNickname(),
                    member == null ? null : member.getStatus(), member != null && !roles.existsByMemberMemberIdAndRoleRoleName(ownerId, RoleName.ADMIN),
                    moderation.findByReportIdOrderByIdDesc(r.getId()), r.getEvidenceSnapshot());
        });
    }
    public void process(Long admin, Long id, Process request) {
        if (!roles.findRoleNamesForMemberStatus(admin, MemberStatus.ACTIVE).contains(RoleName.ADMIN))
            throw new CustomException(ErrorCode.ACCESS_DENIED);
        ContentReport report = reports.findById(id).orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        if (report.getVersion() != request.version()) throw new IllegalArgumentException("다른 관리자가 수정했습니다. 새로고침해 주세요.");
        Action action = request.action() == null ? Action.NONE : request.action();
        if (action != Action.NONE) {
            if (request.status() != Status.RESOLVED) throw new IllegalArgumentException("계정 조치는 처리 완료 상태에서만 가능합니다.");
            Long ownerId = owner(report);
            if (ownerId == null) throw new IllegalArgumentException("신고 대상의 계정을 확인할 수 없습니다.");
            var member = members.findByIdForUpdate(ownerId).orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
            if (admin.equals(ownerId) || roles.existsByMemberMemberIdAndRoleRoleName(ownerId, RoleName.ADMIN))
                throw new IllegalArgumentException("관리자 계정은 이 화면에서 제재할 수 없습니다.");
            if (member.getStatus() == MemberStatus.WITHDRAWN) throw new IllegalArgumentException("이미 탈퇴한 계정입니다.");
            if (action == Action.SUSPEND && member.getStatus() != MemberStatus.ACTIVE)
                throw new IllegalArgumentException("활성 계정만 정지할 수 있습니다.");
            if (action == Action.RESTORE && member.getStatus() != MemberStatus.INACTIVE)
                throw new IllegalArgumentException("정지된 계정만 해제할 수 있습니다.");
            member.changeStatus(switch (action) {
                case SUSPEND -> MemberStatus.INACTIVE;
                case RESTORE -> MemberStatus.ACTIVE;
                case DELETE -> MemberStatus.WITHDRAWN;
                default -> member.getStatus();
            });
            moderation.save(new AccountModeration(id, ownerId, admin, action, request.note().trim()));
        }
        report.process(request.status(), request.note().trim(), admin);
        reports.flush();
    }
}
