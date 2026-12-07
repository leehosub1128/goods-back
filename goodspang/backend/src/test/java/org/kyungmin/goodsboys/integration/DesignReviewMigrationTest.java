package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;

import static org.junit.jupiter.api.Assertions.*;

class DesignReviewMigrationTest {
    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void preservesExistingDesignsAndCanRunTwice(boolean existingColumn) throws Exception {
        String url = System.getenv().getOrDefault("TEST_CONTENT_URL",
                "jdbc:postgresql://localhost:55439/goodsboys_test_content");
        if (!url.matches("jdbc:postgresql://[^/]+/goodsboys_test_content(?:\\?.*)?")) {
            throw new IllegalStateException("Migration tests require the dedicated content test DB");
        }
        try (var connection = DriverManager.getConnection(url,
                System.getenv().getOrDefault("TEST_DB_USER", "goodsboys_test"),
                System.getenv().getOrDefault("TEST_DB_PASSWORD", "goodsboys_test"));
             var statement = connection.createStatement()) {
            // A session-local table shadows the application table without changing its data.
            statement.execute("CREATE TEMP TABLE ai_design_document (id integer PRIMARY KEY, payload text" +
                    (existingColumn ? ", review_status varchar(20)" : "") + ")");
            statement.execute("INSERT INTO ai_design_document (id, payload) VALUES (1, 'original')");
            if (existingColumn) {
                statement.execute("INSERT INTO ai_design_document VALUES (2, 'approved', 'APPROVED'), (3, 'rejected', 'REJECTED')");
            }
            String sql = Files.readString(Path.of("db/migrations/content/V20261105__design_review_status.sql"));
            statement.execute(sql);
            statement.execute(sql);
            try (var rows = statement.executeQuery("SELECT payload, review_status FROM ai_design_document ORDER BY id")) {
                assertTrue(rows.next());
                assertEquals("original", rows.getString(1));
                assertEquals("PENDING", rows.getString(2));
                if (existingColumn) {
                    assertTrue(rows.next());
                    assertEquals("APPROVED", rows.getString(2));
                    assertTrue(rows.next());
                    assertEquals("REJECTED", rows.getString(2));
                }
                assertFalse(rows.next());
            }
            assertThrows(java.sql.SQLException.class, () -> statement.execute(
                    "INSERT INTO ai_design_document VALUES (4, 'invalid', NULL)"));
            assertThrows(java.sql.SQLException.class, () -> statement.execute(
                    "INSERT INTO ai_design_document VALUES (4, 'invalid', 'UNKNOWN')"));
        }
    }
}
