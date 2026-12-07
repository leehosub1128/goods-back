package com.example.storeflow_back.analytics;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import java.sql.DriverManager;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

@Tag("postgresql")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class AnalyticsMigrationPostgresqlTests {
    private static final String DATABASE_URL = com.example.storeflow_back.support.PostgresqlTestSchema.create();
    @Test
    @Order(1)
    void v7PreservesExistingIssuesAsNullAndEnforcesTheInventoryForeignKey() throws Exception {
        String url = DATABASE_URL;
        String username = required("TEST_DATABASE_USERNAME");
        String password = password();
        Flyway.configure().dataSource(url, username, password).target(MigrationVersion.fromVersion("6")).load().migrate();
        try (var connection = DriverManager.getConnection(url, username, password);
             var statement = connection.createStatement()) {
            statement.executeUpdate("""
                    INSERT INTO member(login_id,email,password,name,role,deleted,created_at,updated_at)
                    VALUES ('owner','owner@test','hash','Owner','OWNER',false,now(),now());
                    INSERT INTO store(owner_id,name,deleted,created_at,updated_at)
                    VALUES (1,'Main',false,now(),now());
                    INSERT INTO issue(store_id,reporter_id,title,content,issue_type,status,priority,version,created_at,updated_at)
                    VALUES (1,1,'Legacy','Before V7','FAILURE','OPEN','NORMAL',0,'2020-01-01','2020-01-01');
                    """);
        }

        Flyway.configure().dataSource(url, username, password).load().migrate();

        try (var connection = DriverManager.getConnection(url, username, password);
             var statement = connection.createStatement()) {
            try (var result = statement.executeQuery("SELECT inventory_item_id FROM issue WHERE title='Legacy'")) {
                assertTrue(result.next());
                assertNull(result.getObject(1));
            }
            assertThrows(Exception.class,
                    () -> statement.executeUpdate("UPDATE issue SET inventory_item_id=999 WHERE title='Legacy'"));
        }
    }

    @Test
    @Order(2)
    void realPostgresqlReturnsExactDailyWeeklyMonthlyAndCustomAnalytics() throws Exception {
        String url = DATABASE_URL;
        String username = required("TEST_DATABASE_USERNAME");
        String password = password();
        try (var connection = DriverManager.getConnection(url, username, password);
             var statement = connection.createStatement()) {
            statement.executeUpdate("""
                    INSERT INTO inventory_item(store_id,name,current_quantity,target_quantity,reorder_point,version,created_at,updated_at)
                    VALUES (1,'Oven',1,2,1,0,'2026-06-01','2026-06-01');
                    INSERT INTO issue(store_id,reporter_id,title,content,issue_type,location,status,priority,version,inventory_item_id,created_at,updated_at)
                    VALUES
                    (1,1,'Before','x','FAILURE','Kitchen','OPEN','NORMAL',0,1,'2026-06-30 23:59','2026-06-30 23:59'),
                    (1,1,'A','x','FAILURE','Kitchen','OPEN','NORMAL',0,1,'2026-07-01 00:00','2026-07-01 00:00'),
                    (1,1,'B','x','FAILURE','Kitchen','RESOLVED','NORMAL',0,1,'2026-07-01 01:00','2026-07-01 01:00'),
                    (1,1,'C','x','FAILURE','Kitchen','OPEN','NORMAL',0,1,'2026-07-01 03:00','2026-07-01 03:00'),
                    (1,1,'D','x','DAMAGE','Hall','CLOSED','NORMAL',0,NULL,'2026-07-02 23:59:59','2026-07-02 23:59:59'),
                    (1,1,'After','x','DAMAGE','Hall','OPEN','NORMAL',0,NULL,'2026-08-01 00:00','2026-08-01 00:00');
                    """);
        }
        var dataSource = new DriverManagerDataSource(url, username, password);
        var service = new AnalyticsService(new AnalyticsRepository(JdbcClient.create(dataSource)),
                mock(com.example.storeflow_back.service.StoreService.class));

        AnalyticsResponse daily = service.getIssueAnalytics(1L, 1L,
                LocalDate.of(2026, 7, 1), LocalDate.of(2026, 7, 1));
        AnalyticsResponse weekly = service.getIssueAnalytics(1L, 1L,
                LocalDate.of(2026, 6, 29), LocalDate.of(2026, 7, 5));
        AnalyticsResponse monthly = service.getIssueAnalytics(1L, 1L,
                LocalDate.of(2026, 7, 1), LocalDate.of(2026, 7, 31));
        AnalyticsResponse custom = service.getIssueAnalytics(1L, 1L,
                LocalDate.of(2026, 7, 2), LocalDate.of(2026, 7, 2));

        assertEquals(3, daily.totalCount());
        assertEquals(1, daily.previousTotalCount());
        assertEquals(5, weekly.totalCount());
        assertEquals(4, monthly.totalCount());
        assertEquals(1, monthly.previousTotalCount());
        assertEquals(1, custom.totalCount());
        assertEquals(0.75, monthly.typeRatios().stream()
                .filter(value -> value.type() == com.example.storeflow_back.entity.IssueType.FAILURE)
                .findFirst().orElseThrow().ratio());
        assertEquals(2, monthly.statusCounts().stream()
                .filter(value -> value.status() == com.example.storeflow_back.entity.IssueStatus.OPEN)
                .findFirst().orElseThrow().count());
        assertEquals(java.util.List.of(0, 1, 3), daily.hourly().stream()
                .map(AnalyticsResponse.HourCount::hour).toList());
        assertEquals(3, daily.items().getFirst().count());
        assertEquals(4, monthly.stores().getFirst().count());
        assertEquals(2, monthly.repeats().size());
        assertEquals(3, monthly.topFourHourWindow().count());
    }

    private String required(String name) {
        return java.util.Objects.requireNonNull(System.getenv(name), name + " is required");
    }

    private String password() {
        return System.getenv().getOrDefault("TEST_DATABASE_PASSWORD", "");
    }
}
