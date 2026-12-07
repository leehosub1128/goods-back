package com.example.storeflow_back.assistance;

import com.example.storeflow_back.entity.IssueStatus;
import com.example.storeflow_back.entity.IssueType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;
import java.util.List;

public final class AssistanceDto {
    private AssistanceDto() {}
    public record DraftRequest(@NotBlank @Size(max = 300) String content) {}
    public record Draft(String title, IssueType issueType, String priority, List<String> questions) {}
    public record Result<T>(String mode, String message, T data) {}
    public record Source(Long issueId, String title, String content, IssueType issueType,
                         IssueStatus status, String priority, Long assigneeId, String assigneeName,
                         String processingResult, LocalDateTime createdAt) {}
    public record Brief(Long issueId, String note) {}
    public record Handover(long totalOpen, long urgent, long unassigned, boolean truncated,
                           List<Source> sources, List<Brief> notes) {}
    public record Proposal(Long proposalId, String title, String task, List<Long> issueIds,
                           int count, Long templateId) {}
    public record Review(LocalDateTime from, LocalDateTime to, boolean truncated,
                         List<Source> sources, List<Proposal> proposals) {}
}
