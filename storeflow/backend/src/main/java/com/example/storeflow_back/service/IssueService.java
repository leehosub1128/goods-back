package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.IssueDto.*;
import com.example.storeflow_back.entity.*;
import com.example.storeflow_back.repository.*;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import com.example.storeflow_back.notification.DomainNotificationEvent;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.io.Resource;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class IssueService {
    private final IssueRepository issues;
    private final IssueAttachmentRepository attachments;
    private final IssueCommentRepository comments;
    private final IssueHistoryRepository histories;
    private final IssuePresetRepository presets;
    private final MemberRepository members;
    private final StoreMemberRepository storeMembers;
    private final StoreService stores;
    private final IssueFileService files;
    private final InventoryItemRepository inventoryItems;
    private final IssueCategoryRepository categories;
    @Autowired
    private ApplicationEventPublisher domainEvents;
    @org.springframework.beans.factory.annotation.Value("${storeflow.issue.urgent-escalation-interval-minutes}")
    private int escalationIntervalMinutes;

    public List<IssueResponse> getIssues(Long memberId, Long storeId, IssueStatus status,
                                         IssueType type, Long categoryId, String query) {
        stores.findAccessibleStore(memberId, storeId);
        return issues.search(storeId, status, type, categoryId, normalize(query)).stream().map(this::response).toList();
    }

    public IssueResponse getIssue(Long memberId, Long storeId, Long issueId) {
        stores.findAccessibleStore(memberId, storeId);
        return response(findIssue(storeId, issueId));
    }

    @Transactional
    public IssueResponse createIssue(Long memberId, Long storeId, IssueRequest request,
                                     List<MultipartFile> uploads) {
        Store store = stores.findAccessibleStore(memberId, storeId);
        Member actor = findMember(memberId);
        InventoryItem inventoryItem = findInventoryItem(storeId, request.inventoryItemId());
        List<IssueFileService.StoredFile> stored = uploads == null || uploads.isEmpty() ? List.of() : files.save(uploads);
        onRollback(stored);
        try {
            Issue issue = issues.save(Issue.builder().store(store).reporter(actor)
                    .inventoryItem(inventoryItem)
                    .title(request.title().trim()).content(request.content().trim())
                    .issueType(request.issueType()).location(normalize(request.location()))
                    .priority(normalizePriority(request.priority())).build());
            List<IssueAttachment> savedAttachments = attachments.saveAll(stored.stream()
                    .map(file -> new IssueAttachment(issue, file.storageKey(), file.originalName(),
                            file.contentType(), file.size())).toList());
            histories.save(new IssueHistory(issue, actor, IssueHistoryAction.CREATED,
                    null, IssueStatus.OPEN, null));
            publishIssueEvent("ISSUE_CREATED", "새 이슈가 등록되었습니다", issue.getTitle(),
                    "issue-created:" + issue.getIssueId(), actor.getMemberId(), issue);
            return IssueResponse.from(issue, savedAttachments);
        } catch (RuntimeException exception) {
            stored.forEach(file -> files.delete(file.storageKey()));
            throw exception;
        }
    }

    @Transactional
    public IssueResponse updateIssue(Long memberId, Long storeId, Long issueId, UpdateRequest request) {
        Store store = stores.findAccessibleStore(memberId, storeId);
        Member actor = findMember(memberId);
        Issue issue = findIssue(storeId, issueId);
        authorizeEdit(store, actor, issue);
        checkVersion(issue, request.version());
        issue.update(request.title().trim(), request.content().trim(), request.issueType(),
                normalize(request.location()), normalizePriority(request.priority()));
        histories.save(new IssueHistory(issue, actor, IssueHistoryAction.UPDATED,
                issue.getStatus(), issue.getStatus(), null));
        issues.flush();
        return response(issue);
    }

    @Transactional
    public IssueResponse addAttachments(Long memberId, Long storeId, Long issueId, List<MultipartFile> uploads) {
        Store store = stores.findAccessibleStore(memberId, storeId);
        Member actor = findMember(memberId);
        Issue issue = findIssue(storeId, issueId);
        authorizeEdit(store, actor, issue);
        long existing = attachments.countByIssueIssueId(issueId);
        if (uploads == null || uploads.isEmpty() || existing + uploads.size() > 5) {
            throw new IllegalArgumentException("An issue may contain at most 5 attachments.");
        }
        List<IssueFileService.StoredFile> stored = files.save(uploads);
        onRollback(stored);
        try {
            attachments.saveAll(stored.stream().map(file -> new IssueAttachment(issue, file.storageKey(),
                    file.originalName(), file.contentType(), file.size())).toList());
            histories.save(new IssueHistory(issue, actor, IssueHistoryAction.ATTACHMENTS_ADDED,
                    issue.getStatus(), issue.getStatus(), null));
            return response(issue);
        } catch (RuntimeException exception) {
            stored.forEach(file -> files.delete(file.storageKey()));
            throw exception;
        }
    }

    @Transactional
    public IssueResponse linkInventoryItem(Long memberId, Long storeId, Long issueId, InventoryLinkRequest request) {
        stores.findAccessibleStore(memberId, storeId);
        Issue issue = findIssue(storeId, issueId);
        checkVersion(issue, request.version());
        issue.linkInventoryItem(findInventoryItem(storeId, request.inventoryItemId()));
        issues.flush();
        return response(issue);
    }

    @Transactional
    public IssueResponse linkCategory(Long memberId, Long storeId, Long issueId, CategoryLinkRequest request) {
        stores.findAccessibleStore(memberId, storeId);
        Issue issue = findIssue(storeId, issueId);
        checkVersion(issue, request.version());
        issue.linkCategory(findCategory(storeId, request.categoryId()));
        issues.flush();
        return response(issue);
    }

    @Transactional
    public IssueResponse assign(Long memberId, Long storeId, Long issueId, AssignRequest request) {
        Store store = findOwnerStore(memberId, storeId);
        Issue issue = findIssue(storeId, issueId);
        checkVersion(issue, request.version());
        Member assignee = findMember(request.assigneeId());
        boolean isStoreOwner = assignee.getMemberId().equals(store.getOwner().getMemberId());
        boolean isStoreStaff = assignee.getRole() == MemberRole.STAFF
                && storeMembers.existsByStoreStoreIdAndMemberMemberId(store.getStoreId(), assignee.getMemberId());
        if (!isStoreOwner && !isStoreStaff) {
            throw new IllegalArgumentException("Assignee must be the store owner or a STAFF member of this store.");
        }
        issue.assign(assignee);
        IssueHistory history = new IssueHistory(issue, store.getOwner(), IssueHistoryAction.ASSIGNED,
                issue.getStatus(), issue.getStatus(), assignee.getName());
        histories.save(history);
        issues.flush();
        publishIssueEvent("ISSUE_ASSIGNED", "이슈가 배정되었습니다", issue.getTitle(),
                "issue-assigned:" + history.getHistoryId(), memberId, issue);
        return response(issue);
    }

    @Transactional
    public IssueResponse transition(Long memberId, Long storeId, Long issueId, StatusRequest request) {
        Store store = stores.findAccessibleStore(memberId, storeId);
        Member actor = findMember(memberId);
        Issue issue = findIssue(storeId, issueId);
        checkVersion(issue, request.version());
        authorizeTransition(store, actor, issue, request.status(), request.processingResult());
        IssueStatus previous = issue.getStatus();
        issue.transitionTo(request.status(), normalize(request.processingResult()), LocalDateTime.now());
        IssueHistory history = new IssueHistory(issue, actor, IssueHistoryAction.STATUS_CHANGED,
                previous, request.status(), normalize(request.processingResult()));
        histories.save(history);
        issues.flush();
        publishIssueEvent("ISSUE_STATUS_CHANGED", "이슈 상태가 변경되었습니다",
                issue.getTitle() + ": " + koreanIssueStatus(request.status()), "issue-status:" + history.getHistoryId(), memberId, issue);
        return response(issue);
    }

    @Transactional
    public IssueResponse archive(Long memberId, Long storeId, Long issueId, ArchiveRequest request) {
        return transition(memberId, storeId, issueId,
                new StatusRequest(IssueStatus.CLOSED, null, request.version()));
    }

    @Transactional
    public IssueResponse setUrgent(Long memberId, Long storeId, Long issueId, UrgentRequest request) {
        Store store = findOwnerStore(memberId, storeId);
        Issue issue = findIssue(storeId, issueId);
        checkVersion(issue, request.version());
        boolean urgent = Boolean.TRUE.equals(request.urgent());
        issue.updatePriority(urgent ? "HIGH" : "NORMAL");
        if (urgent) {
            issue.markUrgentNotified(LocalDateTime.now());
        } else {
            issue.clearUrgentNotified();
        }
        IssueHistory history = new IssueHistory(issue, store.getOwner(), IssueHistoryAction.UPDATED,
                issue.getStatus(), issue.getStatus(), urgent ? "긴급으로 지정했습니다" : "긴급 지정을 해제했습니다");
        histories.save(history);
        issues.flush();
        if (urgent) {
            publishIssueEvent("ISSUE_URGENT_SET", "긴급 이슈로 지정되었습니다", issue.getTitle(),
                    "issue-urgent:" + history.getHistoryId(), memberId, issue);
        }
        return response(issue);
    }

    @org.springframework.scheduling.annotation.Scheduled(
            fixedDelayString = "${storeflow.issue.urgent-escalation-interval-minutes}",
            timeUnit = java.util.concurrent.TimeUnit.MINUTES)
    @Transactional
    public void escalateUrgentIssues() {
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime threshold = now.minusMinutes(escalationIntervalMinutes);
        for (Issue issue : issues.findUrgentIssuesNeedingEscalation(threshold)) {
            publishIssueEvent("ISSUE_URGENT_SET", "긴급 이슈가 계속 처리되지 않고 있습니다", issue.getTitle(),
                    "issue-urgent-escalated:" + issue.getIssueId() + ":" + now,
                    null, issue);
            issue.markUrgentNotified(now);
        }
    }

    @Transactional
    public CommentResponse comment(Long memberId, Long storeId, Long issueId, CommentRequest request) {
        stores.findAccessibleStore(memberId, storeId);
        Member actor = findMember(memberId);
        Issue issue = findIssue(storeId, issueId);
        IssueComment comment = new IssueComment(issue, actor, request.content().trim());
        comments.save(comment);
        histories.save(new IssueHistory(issue, actor, IssueHistoryAction.COMMENTED,
                issue.getStatus(), issue.getStatus(), request.content().trim()));
        publishIssueEvent("ISSUE_COMMENTED", "새 이슈 댓글이 등록되었습니다", issue.getTitle(),
                "issue-comment:" + comment.getCommentId(), memberId, issue);
        return CommentResponse.from(comment);
    }

    public List<TimelineResponse> timeline(Long memberId, Long storeId, Long issueId) {
        stores.findAccessibleStore(memberId, storeId);
        findIssue(storeId, issueId);
        return histories.findByIssueIssueIdOrderByCreatedAtAscHistoryIdAsc(issueId)
                .stream().map(TimelineResponse::from).toList();
    }

    public AttachmentDownload download(Long memberId, Long storeId, Long issueId, Long attachmentId) {
        stores.findAccessibleStore(memberId, storeId);
        findIssue(storeId, issueId);
        IssueAttachment attachment = attachments.findByAttachmentIdAndIssueIssueId(attachmentId, issueId)
                .orElseThrow(() -> new EntityNotFoundException("Attachment not found."));
        return new AttachmentDownload(files.load(attachment.getStorageKey()), attachment.getOriginalName(),
                attachment.getContentType(), attachment.getSize());
    }

    @Transactional
    public void deleteAttachment(Long memberId, Long storeId, Long issueId, Long attachmentId) {
        Store store = stores.findAccessibleStore(memberId, storeId);
        Member actor = findMember(memberId);
        Issue issue = findIssue(storeId, issueId);
        authorizeEdit(store, actor, issue);
        IssueAttachment attachment = attachments.findByAttachmentIdAndIssueIssueId(attachmentId, issueId)
                .orElseThrow(() -> new EntityNotFoundException("Attachment not found."));
        attachments.delete(attachment);
        histories.save(new IssueHistory(issue, actor, IssueHistoryAction.ATTACHMENT_DELETED,
                issue.getStatus(), issue.getStatus(), attachment.getOriginalName()));
        afterCommit(() -> files.delete(attachment.getStorageKey()));
    }

    @Transactional
    public void deleteIssue(Long memberId, Long storeId, Long issueId) {
        findOwnerStore(memberId, storeId);
        Issue issue = findIssue(storeId, issueId);
        List<String> keys = attachments.findStorageKeysByIssueId(issueId);
        histories.deleteAllByIssueId(issueId);
        comments.deleteAllByIssueId(issueId);
        attachments.deleteAllByIssueId(issueId);
        issues.delete(issue);
        afterCommit(() -> keys.forEach(files::delete));
    }

    public List<PresetResponse> getPresets(Long memberId, Long storeId) {
        stores.findAccessibleStore(memberId, storeId);
        return presets.findByStoreStoreIdOrderByCreatedAtAscPresetIdAsc(storeId)
                .stream().map(PresetResponse::from).toList();
    }

    @Transactional
    public PresetResponse createPreset(Long memberId, Long storeId, PresetRequest request) {
        Store store = findOwnerStore(memberId, storeId);
        return PresetResponse.from(presets.save(new IssuePreset(store, request.name().trim(),
                request.title().trim(), request.content().trim(), request.issueType(),
                normalize(request.location()))));
    }

    @Transactional
    public PresetResponse updatePreset(Long memberId, Long storeId, Long presetId, PresetRequest request) {
        findOwnerStore(memberId, storeId);
        IssuePreset preset = presets.findByPresetIdAndStoreStoreId(presetId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("Preset not found."));
        preset.update(request.name().trim(), request.title().trim(), request.content().trim(),
                request.issueType(), normalize(request.location()));
        return PresetResponse.from(preset);
    }

    @Transactional
    public void deletePreset(Long memberId, Long storeId, Long presetId) {
        findOwnerStore(memberId, storeId);
        presets.delete(presets.findByPresetIdAndStoreStoreId(presetId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("Preset not found.")));
    }

    public List<CategoryResponse> getCategories(Long memberId, Long storeId) {
        stores.findAccessibleStore(memberId, storeId);
        return categories.findByStoreStoreIdOrderByCreatedAtAscCategoryIdAsc(storeId)
                .stream().map(CategoryResponse::from).toList();
    }

    @Transactional
    public CategoryResponse createCategory(Long memberId, Long storeId, CategoryRequest request) {
        Store store = findOwnerStore(memberId, storeId);
        return CategoryResponse.from(categories.save(new IssueCategory(store, request.name().trim())));
    }

    @Transactional
    public CategoryResponse updateCategory(Long memberId, Long storeId, Long categoryId, CategoryRequest request) {
        findOwnerStore(memberId, storeId);
        IssueCategory category = categories.findByCategoryIdAndStoreStoreId(categoryId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("Category not found."));
        category.rename(request.name().trim());
        return CategoryResponse.from(category);
    }

    @Transactional
    public void deleteCategory(Long memberId, Long storeId, Long categoryId) {
        findOwnerStore(memberId, storeId);
        categories.delete(categories.findByCategoryIdAndStoreStoreId(categoryId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("Category not found.")));
    }

    private void authorizeTransition(Store store, Member actor, Issue issue, IssueStatus next, String result) {
        boolean owner = store.getOwner().getMemberId().equals(actor.getMemberId());
        boolean assigned = issue.getAssignee() != null
                && issue.getAssignee().getMemberId().equals(actor.getMemberId());
        boolean processingStep = assigned && ((issue.getStatus() == IssueStatus.OPEN && next == IssueStatus.IN_PROGRESS)
                || (issue.getStatus() == IssueStatus.IN_PROGRESS && next == IssueStatus.RESOLVED));
        if (owner) {
            boolean reviewStep = (next == IssueStatus.OPEN
                    && (issue.getStatus() == IssueStatus.RESOLVED || issue.getStatus() == IssueStatus.CLOSED))
                    || (next == IssueStatus.CLOSED && issue.getStatus() == IssueStatus.RESOLVED);
            if (!reviewStep && !processingStep) throw new IllegalArgumentException("Illegal OWNER issue transition.");
        } else if (!processingStep) {
            throw new AccessDeniedException("Only the assigned member may process this issue.");
        }
        if (next == IssueStatus.RESOLVED && (result == null || result.isBlank())) {
            throw new IllegalArgumentException("Processing result is required when resolving an issue.");
        }
    }

    private void authorizeEdit(Store store, Member actor, Issue issue) {
        boolean owner = store.getOwner().getMemberId().equals(actor.getMemberId());
        boolean reporter = issue.getReporter().getMemberId().equals(actor.getMemberId());
        if (issue.getStatus() != IssueStatus.OPEN || (!owner && !reporter)) {
            throw new AccessDeniedException("Only the OWNER or reporter may edit an OPEN issue.");
        }
    }

    private IssueResponse response(Issue issue) {
        return IssueResponse.from(issue,
                attachments.findByIssueIssueIdOrderByAttachmentId(issue.getIssueId()));
    }

    private Issue findIssue(Long storeId, Long issueId) {
        return issues.findByIssueIdAndStoreStoreId(issueId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("Issue not found."));
    }

    private InventoryItem findInventoryItem(Long storeId, Long inventoryItemId) {
        if (inventoryItemId == null) return null;
        return inventoryItems.findByInventoryItemIdAndStoreStoreId(inventoryItemId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("Inventory item not found."));
    }

    private IssueCategory findCategory(Long storeId, Long categoryId) {
        if (categoryId == null) return null;
        return categories.findByCategoryIdAndStoreStoreId(categoryId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("Category not found."));
    }

    private Store findOwnerStore(Long memberId, Long storeId) {
        Store store = stores.findAccessibleStore(memberId, storeId);
        if (!store.getOwner().getMemberId().equals(memberId)) {
            throw new AccessDeniedException("Only the store OWNER may manage this issue.");
        }
        return store;
    }

    private Member findMember(Long memberId) {
        return members.findById(memberId)
                .filter(member -> !member.isDeleted())
                .orElseThrow(() -> new EntityNotFoundException("Member not found."));
    }

    private void checkVersion(Issue issue, Long version) {
        if (!version.equals(issue.getVersion())) {
            throw new ObjectOptimisticLockingFailureException(Issue.class, issue.getIssueId());
        }
    }

    private void publishIssueEvent(String type, String title, String body, String eventKey,
                                   Long actorId, Issue issue) {
        if (domainEvents == null) return;
        domainEvents.publishEvent(new DomainNotificationEvent(type, title, body, eventKey, actorId,
                issue.getStore().getStoreId(),
                java.util.stream.Stream.of(issue.getStore().getOwner(), issue.getAssignee(), issue.getReporter())
                        .filter(java.util.Objects::nonNull)
                        .map(Member::getMemberId)
                        .toList(), issue.getIssueId()));
    }

    private String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private String normalizePriority(String priority) {
        return priority == null || priority.isBlank() ? "NORMAL" : priority.trim().toUpperCase();
    }

    private void onRollback(List<IssueFileService.StoredFile> stored) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED) stored.forEach(file -> files.delete(file.storageKey()));
                }
            });
        }
    }

    private void afterCommit(Runnable action) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                action.run();
            }
        });
    }

    public record AttachmentDownload(Resource resource, String originalName, String contentType, long size) {
    }

    private static String koreanIssueStatus(IssueStatus status) {
        return switch (status) {
            case OPEN -> "접수";
            case IN_PROGRESS -> "처리중";
            case RESOLVED -> "완료";
            case CLOSED -> "종료";
        };
    }
}
