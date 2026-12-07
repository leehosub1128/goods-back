package com.example.storeflow_back.improvement;

import jakarta.persistence.EntityNotFoundException;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

@Tag("postgresql")
class ImprovementMigrationPostgresqlTests {
    private static final String DATABASE_URL = com.example.storeflow_back.support.PostgresqlTestSchema.create();
    @Test
    void v1ThroughV24PersistOwnerTemplateAssignmentAndCompletionAudit() {
        // Given
        String url = DATABASE_URL;
        String username = required("TEST_DATABASE_USERNAME");
        String password = System.getenv().getOrDefault("TEST_DATABASE_PASSWORD", "");
        Flyway.configure().dataSource(url, username, password).load().migrate();
        JdbcClient jdbc = JdbcClient.create(new DriverManagerDataSource(url, username, password));
        jdbc.sql("""
                        INSERT INTO member(login_id,email,password,name,role,deleted,created_at,updated_at)
                        VALUES
                          ('owner','owner@test','hash','Owner','OWNER',false,now(),now()),
                          ('staff','staff@test','hash','Staff','STAFF',false,now(),now()),
                          ('foreign','foreign@test','hash','Foreign','STAFF',false,now(),now());
                        INSERT INTO store(owner_id,name,deleted,created_at,updated_at)
                        VALUES (1,'Main',false,now(),now());
                        INSERT INTO store_member(store_id,member_id,joined_at)
                        VALUES (1,2,now());
                        """)
                .update();
        ImprovementRepository repository = new ImprovementRepository(jdbc);
        Clock clock = Clock.fixed(Instant.parse("2026-08-01T00:00:00Z"), ZoneOffset.UTC);

        // When
        ImprovementChecklist.Template template = repository.createTemplate(
                1L, 1L, "주방 개선", List.of("오븐 점검", "환기 점검"), clock);
        ImprovementChecklist.Assignment assignment = repository.assign(
                1L, template.templateId(), 2L, 1L, ImprovementChecklist.Repeat.ONCE, clock);
        ImprovementChecklist.Assignment completed = repository.complete(
                1L, assignment.assignmentId(), template.tasks().getFirst().taskId(), 2L, clock);

        // Then
        assertEquals(1L, template.createdByMemberId());
        assertEquals(List.of(1, 2),
                template.tasks().stream().map(ImprovementChecklist.TemplateTask::position).toList());
        assertEquals(1L, assignment.assignedByMemberId());
        assertEquals(2L, assignment.assigneeMemberId());
        assertEquals(2L, completed.tasks().getFirst().completedByMemberId());
        assertEquals(Instant.parse("2026-08-01T00:00:00Z"),
                completed.tasks().getFirst().completedAt());
        assertThrows(EntityNotFoundException.class,
                () -> repository.assign(1L, template.templateId(), 3L, 1L, ImprovementChecklist.Repeat.ONCE, clock));
        assertEquals("25", Flyway.configure().dataSource(url, username, password).load()
                .info().current().getVersion().getMajor().toString());
    }

    private String required(String name) {
        return java.util.Objects.requireNonNull(System.getenv(name), name + " is required");
    }
}
