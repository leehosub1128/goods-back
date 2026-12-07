package com.example.storeflow_back.improvement;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class ImprovementChecklist {
    private ImprovementChecklist() {
    }

    public record CreateTemplateRequest(
            @NotBlank @Size(max = 120) String title,
            @NotEmpty @Size(max = 50) List<@NotBlank @Size(max = 200) String> tasks
    ) {
    }

    /** ONCE assignments finish once; DAILY assignments start over every day (Asia/Seoul). */
    public enum Repeat {
        ONCE,
        DAILY
    }

    public record AssignRequest(@NotNull Long assigneeMemberId, Repeat repeat) {
        public AssignRequest(Long assigneeMemberId) {
            this(assigneeMemberId, Repeat.ONCE);
        }

        public Repeat repeatOrDefault() {
            return repeat == null ? Repeat.ONCE : repeat;
        }
    }

    public record Template(
            Long templateId,
            String title,
            Long createdByMemberId,
            Instant createdAt,
            List<TemplateTask> tasks
    ) {
    }

    public record TemplateTask(Long taskId, String title, int position) {
    }

    public record Assignment(
            Long assignmentId,
            Long templateId,
            String templateTitle,
            Long assigneeMemberId,
            Long assignedByMemberId,
            Instant assignedAt,
            Repeat repeat,
            /** For DAILY, only today's completions; for ONCE, the single completion. */
            List<AssignedTask> tasks,
            /** Every completion ever recorded, newest first, for per-day history. */
            List<Completion> completions
    ) {
    }

    public record Completion(Long taskId, Long completedByMemberId, Instant completedAt, LocalDate completedOn) {
    }

    public record AssignedTask(
            Long taskId,
            String title,
            int position,
            Long completedByMemberId,
            Instant completedAt
    ) {
    }
}
