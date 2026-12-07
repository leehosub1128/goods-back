package com.example.storeflow_back.dto;

import com.example.storeflow_back.entity.*;
import jakarta.validation.constraints.*;

import java.time.LocalDateTime;
import java.util.List;

public final class IssueDto {
    private IssueDto() {
    }

    public record IssueRequest(
            @NotBlank @Size(max = 120) String title,
            @NotBlank @Size(max = 300) String content,
            @NotNull IssueType issueType,
            @Size(max = 100) String location,
            @Size(max = 30) String priority,
            @Positive Long inventoryItemId
    ) {
        public IssueRequest(String title, String content, IssueType issueType, String location, String priority) {
            this(title, content, issueType, location, priority, null);
        }
    }

    public record UpdateRequest(
            @NotBlank @Size(max = 120) String title,
            @NotBlank @Size(max = 300) String content,
            @NotNull IssueType issueType,
            @Size(max = 100) String location,
            @Size(max = 30) String priority,
            @NotNull @PositiveOrZero Long version
    ) {
    }

    public record AssignRequest(@NotNull Long assigneeId, @NotNull @PositiveOrZero Long version) {
    }

    public record StatusRequest(
            @NotNull IssueStatus status,
            String processingResult,
            @NotNull @PositiveOrZero Long version
    ) {
    }

    public record ArchiveRequest(@NotNull @PositiveOrZero Long version) {
    }

    public record UrgentRequest(@NotNull Boolean urgent, @NotNull @PositiveOrZero Long version) {
    }

    public record InventoryLinkRequest(@Positive Long inventoryItemId,
                                       @NotNull @PositiveOrZero Long version) {
    }

    public record CategoryLinkRequest(Long categoryId,
                                      @NotNull @PositiveOrZero Long version) {
    }

    public record CategoryRequest(@NotBlank @Size(max = 40) String name) {
    }

    public record CommentRequest(@NotBlank @Size(max = 2000) String content) {
    }

    public record PresetRequest(
            @NotBlank @Size(max = 80) String name,
            @NotBlank @Size(max = 120) String title,
            @NotBlank String content,
            @NotNull IssueType issueType,
            @Size(max = 100) String location
    ) {
    }

    public record AttachmentResponse(
            Long attachmentId, String originalName, String contentType, long size, LocalDateTime createdAt
    ) {
        public static AttachmentResponse from(IssueAttachment attachment) {
            return new AttachmentResponse(attachment.getAttachmentId(), attachment.getOriginalName(),
                    attachment.getContentType(), attachment.getSize(), attachment.getCreatedAt());
        }
    }

    public record IssueResponse(
            Long issueId, Long storeId, Long reporterId, Long assigneeId, String assigneeName,
            Long inventoryItemId, String inventoryItemName, Long categoryId, String categoryName,
            String title, String content, IssueType issueType, String location, IssueStatus status,
            String priority, String processingResult, LocalDateTime resolvedAt, LocalDateTime closedAt,
            Long version, List<AttachmentResponse> attachments, LocalDateTime createdAt, LocalDateTime updatedAt
    ) {
        public static IssueResponse from(Issue issue, List<IssueAttachment> attachments) {
            Member assignee = issue.getAssignee();
            InventoryItem inventoryItem = issue.getInventoryItem();
            IssueCategory category = issue.getCategory();
            return new IssueResponse(issue.getIssueId(), issue.getStore().getStoreId(),
                    issue.getReporter().getMemberId(), assignee == null ? null : assignee.getMemberId(),
                    assignee == null ? null : assignee.getName(),
                    inventoryItem == null ? null : inventoryItem.getInventoryItemId(),
                    inventoryItem == null ? null : inventoryItem.getName(),
                    category == null ? null : category.getCategoryId(),
                    category == null ? null : category.getName(),
                    issue.getTitle(), issue.getContent(),
                    issue.getIssueType(), issue.getLocation(), issue.getStatus(), issue.getPriority(),
                    issue.getProcessingResult(), issue.getResolvedAt(), issue.getClosedAt(), issue.getVersion(),
                    attachments.stream().map(AttachmentResponse::from).toList(),
                    issue.getCreatedAt(), issue.getUpdatedAt());
        }
    }

    public record CategoryResponse(Long categoryId, String name) {
        public static CategoryResponse from(IssueCategory category) {
            return new CategoryResponse(category.getCategoryId(), category.getName());
        }
    }

    public record CommentResponse(Long commentId, Long actorId, String actorName, String content,
                                  LocalDateTime createdAt) {
        public static CommentResponse from(IssueComment comment) {
            return new CommentResponse(comment.getCommentId(), comment.getActor().getMemberId(),
                    comment.getActor().getName(), comment.getContent(), comment.getCreatedAt());
        }
    }

    public record TimelineResponse(Long historyId, IssueHistoryAction action, Long actorId, String actorName,
                                   IssueStatus fromStatus, IssueStatus toStatus, String detail,
                                   LocalDateTime createdAt) {
        public static TimelineResponse from(IssueHistory history) {
            return new TimelineResponse(history.getHistoryId(), history.getAction(),
                    history.getActor().getMemberId(), history.getActor().getName(), history.getFromStatus(),
                    history.getToStatus(), history.getDetail(), history.getCreatedAt());
        }
    }

    public record PresetResponse(Long presetId, String name, String title, String content,
                                 IssueType issueType, String location) {
        public static PresetResponse from(IssuePreset preset) {
            return new PresetResponse(preset.getPresetId(), preset.getName(), preset.getTitle(),
                    preset.getContent(), preset.getIssueType(), preset.getLocation());
        }
    }
}
