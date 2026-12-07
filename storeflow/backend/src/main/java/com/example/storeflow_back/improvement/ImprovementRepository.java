package com.example.storeflow_back.improvement;

import lombok.RequiredArgsConstructor;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@Repository
@RequiredArgsConstructor
public class ImprovementRepository {
    /** Daily checklists roll over at midnight in the stores' local time. */
    static final ZoneId STORE_ZONE = ZoneId.of("Asia/Seoul");

    private final JdbcClient jdbc;

    public ImprovementChecklist.Template createTemplate(
            Long storeId,
            Long creatorId,
            String title,
            List<String> tasks,
            Clock clock
    ) {
        Timestamp now = Timestamp.from(clock.instant());
        KeyHolder templateKey = new GeneratedKeyHolder();
        jdbc.sql("""
                        INSERT INTO improvement_checklist_template(store_id, title, created_by, created_at)
                        VALUES (:storeId, :title, :creatorId, :now)
                        """)
                .param("storeId", storeId)
                .param("title", title)
                .param("creatorId", creatorId)
                .param("now", now)
                .update(templateKey, "template_id");
        Long templateId = templateKey.getKey().longValue();
        for (int index = 0; index < tasks.size(); index++) {
            jdbc.sql("""
                            INSERT INTO improvement_checklist_task(template_id, title, position)
                            VALUES (:templateId, :title, :position)
                            """)
                    .param("templateId", templateId)
                    .param("title", tasks.get(index))
                    .param("position", index + 1)
                    .update();
        }
        return findTemplate(storeId, templateId);
    }

    public ImprovementChecklist.Assignment assign(
            Long storeId,
            Long templateId,
            Long assigneeId,
            Long assignerId,
            ImprovementChecklist.Repeat repeat,
            Clock clock
    ) {
        requireTemplate(storeId, templateId);
        if (!isAssignableMember(storeId, assigneeId)) {
            throw new EntityNotFoundException("체크리스트 담당자를 찾을 수 없습니다.");
        }
        KeyHolder assignmentKey = new GeneratedKeyHolder();
        jdbc.sql("""
                        INSERT INTO improvement_checklist_assignment(
                            template_id, assignee_member_id, assigned_by, assigned_at, repeat_rule)
                        VALUES (:templateId, :assigneeId, :assignerId, :assignedAt, :repeat)
                        """)
                .param("templateId", templateId)
                .param("assigneeId", assigneeId)
                .param("assignerId", assignerId)
                .param("assignedAt", Timestamp.from(clock.instant()))
                .param("repeat", repeat.name())
                .update(assignmentKey, "assignment_id");
        Long assignmentId = assignmentKey.getKey().longValue();
        return findAssignment(storeId, assignmentId, today(clock));
    }

    public List<ImprovementChecklist.Assignment> findAssignments(Long storeId, Long assigneeId, Clock clock) {
        LocalDate today = today(clock);
        return jdbc.sql("""
                        SELECT a.assignment_id
                        FROM improvement_checklist_assignment a
                        JOIN improvement_checklist_template t ON t.template_id = a.template_id
                        WHERE t.store_id = :storeId
                          AND (CAST(:assigneeId AS BIGINT) IS NULL OR a.assignee_member_id = :assigneeId)
                        ORDER BY a.assigned_at DESC, a.assignment_id DESC
                        """)
                .param("storeId", storeId)
                .param("assigneeId", assigneeId, java.sql.Types.BIGINT)
                .query(Long.class)
                .list()
                .stream()
                .map(assignmentId -> findAssignment(storeId, assignmentId, today))
                .toList();
    }

    public TaskAccess taskAccess(Long storeId, Long assignmentId, Long taskId) {
        return jdbc.sql("""
                        SELECT a.assignee_member_id, s.owner_id
                        FROM improvement_checklist_assignment a
                        JOIN improvement_checklist_template t ON t.template_id = a.template_id
                        JOIN improvement_checklist_task task ON task.template_id = t.template_id
                        JOIN store s ON s.store_id = t.store_id
                        WHERE t.store_id = :storeId
                          AND a.assignment_id = :assignmentId
                          AND task.task_id = :taskId
                        """)
                .param("storeId", storeId)
                .param("assignmentId", assignmentId)
                .param("taskId", taskId)
                .query((result, row) -> new TaskAccess(
                        result.getLong("assignee_member_id"),
                        result.getLong("owner_id")))
                .optional()
                .orElseThrow(() -> new EntityNotFoundException("체크리스트 작업을 찾을 수 없습니다."));
    }

    public ImprovementChecklist.Assignment complete(
            Long storeId,
            Long assignmentId,
            Long taskId,
            Long completedBy,
            Clock clock
    ) {
        LocalDate today = today(clock);
        // ONCE: any completion finishes the task. DAILY: only today's completion counts.
        boolean alreadyCompleted = jdbc.sql("""
                        SELECT EXISTS(
                            SELECT 1
                            FROM improvement_checklist_completion c
                            JOIN improvement_checklist_assignment a ON a.assignment_id = c.assignment_id
                            WHERE c.assignment_id = :assignmentId AND c.task_id = :taskId
                              AND (a.repeat_rule = 'ONCE' OR c.completed_on = :today))
                        """)
                .param("assignmentId", assignmentId)
                .param("taskId", taskId)
                .param("today", today)
                .query(Boolean.class)
                .single();
        if (!alreadyCompleted) {
            try {
                jdbc.sql("""
                                INSERT INTO improvement_checklist_completion(
                                    assignment_id, task_id, completed_by, completed_at, completed_on)
                                VALUES (:assignmentId, :taskId, :completedBy, :completedAt, :today)
                                """)
                        .param("assignmentId", assignmentId)
                        .param("taskId", taskId)
                        .param("completedBy", completedBy)
                        .param("completedAt", Timestamp.from(clock.instant()))
                        .param("today", today)
                        .update();
            } catch (DataIntegrityViolationException ignored) {
                // Another request completed the same task concurrently; treat as already done.
            }
        }
        return findAssignment(storeId, assignmentId, today);
    }

    private static LocalDate today(Clock clock) {
        return LocalDate.ofInstant(clock.instant(), STORE_ZONE);
    }

    private ImprovementChecklist.Template findTemplate(Long storeId, Long templateId) {
        TemplateHeader header = jdbc.sql("""
                        SELECT template_id, title, created_by, created_at
                        FROM improvement_checklist_template
                        WHERE store_id = :storeId AND template_id = :templateId
                        """)
                .param("storeId", storeId)
                .param("templateId", templateId)
                .query((result, row) -> new TemplateHeader(
                        result.getLong("template_id"),
                        result.getString("title"),
                        result.getLong("created_by"),
                        result.getTimestamp("created_at").toInstant()))
                .optional()
                .orElseThrow(() -> new EntityNotFoundException("체크리스트 템플릿을 찾을 수 없습니다."));
        List<ImprovementChecklist.TemplateTask> tasks = jdbc.sql("""
                        SELECT task_id, title, position
                        FROM improvement_checklist_task
                        WHERE template_id = :templateId
                        ORDER BY position, task_id
                        """)
                .param("templateId", templateId)
                .query((result, row) -> new ImprovementChecklist.TemplateTask(
                        result.getLong("task_id"),
                        result.getString("title"),
                        result.getInt("position")))
                .list();
        return new ImprovementChecklist.Template(
                header.templateId(), header.title(), header.createdBy(), header.createdAt(), tasks);
    }

    private ImprovementChecklist.Assignment findAssignment(Long storeId, Long assignmentId, LocalDate today) {
        AssignmentHeader header = jdbc.sql("""
                        SELECT a.assignment_id, t.template_id, t.title, a.assignee_member_id,
                               a.assigned_by, a.assigned_at, a.repeat_rule
                        FROM improvement_checklist_assignment a
                        JOIN improvement_checklist_template t ON t.template_id = a.template_id
                        WHERE t.store_id = :storeId AND a.assignment_id = :assignmentId
                        """)
                .param("storeId", storeId)
                .param("assignmentId", assignmentId)
                .query((result, row) -> new AssignmentHeader(
                        result.getLong("assignment_id"),
                        result.getLong("template_id"),
                        result.getString("title"),
                        result.getLong("assignee_member_id"),
                        result.getLong("assigned_by"),
                        result.getTimestamp("assigned_at").toInstant(),
                        ImprovementChecklist.Repeat.valueOf(result.getString("repeat_rule"))))
                .optional()
                .orElseThrow(() -> new EntityNotFoundException("체크리스트 배정을 찾을 수 없습니다."));
        boolean daily = header.repeat() == ImprovementChecklist.Repeat.DAILY;
        List<ImprovementChecklist.AssignedTask> tasks = jdbc.sql("""
                        SELECT task.task_id, task.title, task.position,
                               completion.completed_by, completion.completed_at
                        FROM improvement_checklist_task task
                        LEFT JOIN improvement_checklist_completion completion
                          ON completion.task_id = task.task_id
                         AND completion.assignment_id = :assignmentId
                         AND (CAST(:daily AS BOOLEAN) = FALSE OR completion.completed_on = :today)
                        WHERE task.template_id = :templateId
                        ORDER BY task.position, task.task_id
                        """)
                .param("assignmentId", assignmentId)
                .param("daily", daily)
                .param("today", today)
                .param("templateId", header.templateId())
                .query((result, row) -> {
                    Long completedBy = result.getObject("completed_by", Long.class);
                    Timestamp completedAt = result.getTimestamp("completed_at");
                    return new ImprovementChecklist.AssignedTask(
                            result.getLong("task_id"),
                            result.getString("title"),
                            result.getInt("position"),
                            completedBy,
                            completedAt == null ? null : completedAt.toInstant());
                })
                .list();
        List<ImprovementChecklist.Completion> completions = jdbc.sql("""
                        SELECT task_id, completed_by, completed_at, completed_on
                        FROM improvement_checklist_completion
                        WHERE assignment_id = :assignmentId
                        ORDER BY completed_at DESC, completion_id DESC
                        """)
                .param("assignmentId", assignmentId)
                .query((result, row) -> new ImprovementChecklist.Completion(
                        result.getLong("task_id"),
                        result.getLong("completed_by"),
                        result.getTimestamp("completed_at").toInstant(),
                        result.getObject("completed_on", LocalDate.class)))
                .list();
        return new ImprovementChecklist.Assignment(
                header.assignmentId(), header.templateId(), header.title(),
                header.assigneeId(), header.assignedBy(), header.assignedAt(), header.repeat(),
                tasks, completions);
    }

    private void requireTemplate(Long storeId, Long templateId) {
        if (!jdbc.sql("""
                        SELECT EXISTS(
                            SELECT 1 FROM improvement_checklist_template
                            WHERE store_id = :storeId AND template_id = :templateId)
                        """)
                .param("storeId", storeId)
                .param("templateId", templateId)
                .query(Boolean.class)
                .single()) {
            throw new EntityNotFoundException("체크리스트 템플릿을 찾을 수 없습니다.");
        }
    }

    private boolean isAssignableMember(Long storeId, Long memberId) {
        return jdbc.sql("""
                        SELECT EXISTS(
                            SELECT 1
                            FROM member m
                            JOIN store s ON s.store_id = :storeId
                            WHERE m.member_id = :memberId AND m.deleted = false
                              AND (s.owner_id = m.member_id OR EXISTS(
                                  SELECT 1 FROM store_member sm
                                  WHERE sm.store_id = s.store_id AND sm.member_id = m.member_id)))
                        """)
                .param("storeId", storeId)
                .param("memberId", memberId)
                .query(Boolean.class)
                .single();
    }

    public record TaskAccess(Long assigneeMemberId, Long ownerMemberId) {
    }

    private record TemplateHeader(Long templateId, String title, Long createdBy, java.time.Instant createdAt) {
    }

    private record AssignmentHeader(
            Long assignmentId,
            Long templateId,
            String title,
            Long assigneeId,
            Long assignedBy,
            java.time.Instant assignedAt,
            ImprovementChecklist.Repeat repeat
    ) {
    }
}
