package com.example.storeflow_back.dashboard;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.time.YearMonth;
import java.time.ZoneId;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

@Tag("postgresql")
@SpringBootTest
class DashboardPostgresqlTests {
    private static final String DATABASE_URL = com.example.storeflow_back.support.PostgresqlTestSchema.create();
    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> DATABASE_URL);
        registry.add("spring.datasource.username", () -> required("TEST_DATABASE_USERNAME"));
        registry.add("spring.datasource.password", DashboardPostgresqlTests::password);
        registry.add("jwt.secret", () -> "dashboard-postgresql-test-secret-32-bytes");
        registry.add("spring.jpa.show-sql", () -> "false");
    }

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private DashboardService service;

    @Test
    void realPostgresqlIncludesTwoOwnedStoresAndExcludesJoinedAndForeignStores() {
        // Given
        String suffix = java.util.UUID.randomUUID().toString().replace("-", "");
        long owner = member("owner" + suffix, "OWNER");
        long otherOwner = member("other" + suffix, "OWNER");
        long staff = member("staff" + suffix, "STAFF");
        long alpha = store(owner, "Alpha " + suffix);
        long beta = store(owner, "Beta " + suffix);
        long joined = store(otherOwner, "Joined " + suffix);
        long foreign = store(otherOwner, "Foreign " + suffix);
        jdbc.sql("INSERT INTO store_member(store_id,member_id,joined_at) VALUES (:store,:member,now())")
                .param("store", joined).param("member", owner).update();
        jdbc.sql("INSERT INTO store_member(store_id,member_id,joined_at) VALUES (:store,:member,now())")
                .param("store", alpha).param("member", staff).update();
        issue(alpha, owner, "OPEN", "8 days");
        issue(alpha, owner, "IN_PROGRESS", "1 day");
        issue(alpha, owner, "RESOLVED", "8 days");
        issue(beta, owner, "OPEN", "8 days");
        issue(joined, otherOwner, "OPEN", "8 days");
        issue(foreign, otherOwner, "OPEN", "8 days");
        inventory(alpha, 2, 10, 3);
        inventory(alpha, 5, 5, 3);
        inventory(beta, 1, 7, 1);
        inventory(joined, 0, 100, 10);
        request(alpha, staff, "PENDING");
        request(alpha, staff, "APPROVED");
        request(beta, staff, "PENDING");
        request(beta, staff, "PENDING");
        request(joined, staff, "PENDING");
        approval(alpha, staff, owner, 120, 20_000);
        approval(beta, staff, owner, 60, 21_000);
        approval(joined, staff, otherOwner, 600, 50_000);
        YearMonth month = YearMonth.now(ZoneId.of("Asia/Seoul"));

        // When
        DashboardResponse result = service.dashboard(owner, month);

        // Then
        assertEquals(Set.of(alpha, beta), result.stores().stream()
                .map(DashboardResponse.StoreSummary::storeId).collect(java.util.stream.Collectors.toSet()));
        assertEquals(new DashboardResponse.Totals(3, 2, 2, 14, 3, 180, 61_000), result.overall());
        assertEquals(result.overall(), result.stores().stream()
                .map(DashboardResponse.StoreSummary::totals)
                .reduce(DashboardResponse.Totals.ZERO, DashboardResponse.Totals::add));
        assertFalse(service.dashboard(otherOwner, month).stores().stream()
                .anyMatch(store -> store.storeId().equals(alpha) || store.storeId().equals(beta)));
        assertThrows(org.springframework.security.access.AccessDeniedException.class,
                () -> service.dashboard(staff, month));
    }

    private long member(String login, String role) {
        return jdbc.sql("""
                        INSERT INTO member(login_id,email,password,name,role,deleted,created_at,updated_at)
                        VALUES (:login,:email,'hash','Fixture',:role,false,now(),now()) RETURNING member_id
                        """)
                .param("login", login).param("email", login + "@test.local").param("role", role)
                .query(Long.class).single();
    }

    private long store(long owner, String name) {
        return jdbc.sql("""
                        INSERT INTO store(owner_id,name,join_code,deleted,created_at,updated_at)
                        VALUES (:owner,:name,:code,false,now(),now()) RETURNING store_id
                        """)
                .param("owner", owner).param("name", name)
                .param("code", name.substring(0, 2).toUpperCase() + java.util.UUID.randomUUID().toString().substring(0, 8))
                .query(Long.class).single();
    }

    private void issue(long store, long reporter, String status, String age) {
        jdbc.sql("""
                        INSERT INTO issue(store_id,reporter_id,title,content,issue_type,status,priority,version,created_at,updated_at)
                        VALUES (:store,:reporter,:title,'Body','FAILURE',:status,'NORMAL',0,
                                now() - CAST(:age AS interval),now() - CAST(:age AS interval))
                        """)
                .param("store", store).param("reporter", reporter)
                .param("title", status + java.util.UUID.randomUUID()).param("status", status).param("age", age)
                .update();
    }

    private void inventory(long store, int current, int target, int reorder) {
        jdbc.sql("""
                        INSERT INTO inventory_item(store_id,name,current_quantity,target_quantity,reorder_point,version,created_at,updated_at)
                        VALUES (:store,:name,:current,:target,:reorder,0,now(),now())
                        """)
                .param("store", store).param("name", "Item " + java.util.UUID.randomUUID())
                .param("current", current).param("target", target).param("reorder", reorder).update();
    }

    private void request(long store, long member, String status) {
        jdbc.sql("""
                        INSERT INTO workforce_request(store_id,member_id,type,requested_date,details,status,
                                                      decided_by,decided_at,created_at)
                        VALUES (:store,:member,'OTHER',current_date,'Details',:status,
                                CASE WHEN :status = 'PENDING' THEN NULL ELSE :member END,
                                CASE WHEN :status = 'PENDING' THEN NULL ELSE now() END,now())
                        """)
                .param("store", store).param("member", member).param("status", status).update();
    }

    private void approval(long store, long member, long owner, int minutes, long wage) {
        jdbc.sql("""
                        INSERT INTO attendance_approval(store_id,member_id,work_date,approved_minutes,
                                                        wage_snapshot,approved_by,approved_at)
                        VALUES (:store,:member,current_date,:minutes,:wage,:owner,now())
                        """)
                .param("store", store).param("member", member).param("minutes", minutes)
                .param("wage", wage).param("owner", owner).update();
    }

    private static String required(String name) {
        return java.util.Objects.requireNonNull(System.getenv(name), name + " is required");
    }

    private static String password() {
        return System.getenv().getOrDefault("TEST_DATABASE_PASSWORD", "");
    }
}
