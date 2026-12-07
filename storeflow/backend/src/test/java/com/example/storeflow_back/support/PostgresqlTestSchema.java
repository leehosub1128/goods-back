package com.example.storeflow_back.support;

import java.sql.DriverManager;
import java.util.Objects;
import java.util.UUID;

/** Creates isolated test schemas; never truncates or drops caller data. Use a disposable test DB. */
public final class PostgresqlTestSchema {
    private PostgresqlTestSchema() {}

    public static String create() {
        String url = Objects.requireNonNull(System.getenv("TEST_DATABASE_URL"), "TEST_DATABASE_URL is required");
        String username = Objects.requireNonNull(System.getenv("TEST_DATABASE_USERNAME"), "TEST_DATABASE_USERNAME is required");
        String password = System.getenv().getOrDefault("TEST_DATABASE_PASSWORD", "");
        String schema = "test_" + UUID.randomUUID().toString().replace("-", "");
        try (var connection = DriverManager.getConnection(url, username, password);
             var statement = connection.createStatement()) {
            statement.execute("CREATE SCHEMA " + schema);
        } catch (java.sql.SQLException error) {
            throw new IllegalStateException("Could not create isolated PostgreSQL test schema", error);
        }
        return url + (url.contains("?") ? "&" : "?") + "currentSchema=" + schema;
    }
}
