package com.example.storeflow_back.repository;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

@Tag("postgresql")
@SpringBootTest
@Transactional
class IssueRepositoryPostgresqlTests {
    private static final String DATABASE_URL = com.example.storeflow_back.support.PostgresqlTestSchema.create();
    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> DATABASE_URL);
        registry.add("spring.datasource.username", () -> required("TEST_DATABASE_USERNAME"));
        registry.add("spring.datasource.password", () -> System.getenv().getOrDefault("TEST_DATABASE_PASSWORD", ""));
        registry.add("jwt.secret", () -> "issue-repository-postgresql-secret-32-bytes");
        registry.add("spring.jpa.show-sql", () -> "false");
    }

    @Autowired
    private IssueRepository issues;
    @Autowired
    private JdbcClient jdbc;

    @Test
    void nullQueryFilterDoesNotBindAsByteaForRealPostgresql() {
        String suffix = java.util.UUID.randomUUID().toString().replace("-", "");
        long memberId = jdbc.sql("""
                        INSERT INTO member(login_id,email,password,name,role,deleted,created_at,updated_at)
                        VALUES (:login,:email,'hash','Staff','STAFF',false,now(),now()) RETURNING member_id
                        """).param("login", "staff" + suffix).param("email", suffix + "@test.local")
                .query(Long.class).single();
        long storeId = jdbc.sql("""
                        INSERT INTO store(owner_id,name,join_code,deleted,created_at,updated_at)
                        VALUES (:owner,'Store',:code,false,now(),now()) RETURNING store_id
                        """).param("owner", memberId).param("code", suffix.substring(0, 12))
                .query(Long.class).single();
        jdbc.sql("""
                        INSERT INTO issue(store_id,reporter_id,title,content,issue_type,status,priority,version,created_at,updated_at)
                        VALUES (:store,:member,'Needle title','Body','FAILURE','OPEN','NORMAL',0,now(),now())
                        """).param("store", storeId).param("member", memberId).update();

        assertEquals(1, issues.search(storeId, null, null, null, null).size());
        assertEquals(1, issues.search(storeId, null, null, null, "needle").size());
        assertEquals(List.of(), issues.search(storeId, null, null, null, "absent"));
    }

    private static String required(String name) {
        return java.util.Objects.requireNonNull(System.getenv(name), name + " is required");
    }
}
