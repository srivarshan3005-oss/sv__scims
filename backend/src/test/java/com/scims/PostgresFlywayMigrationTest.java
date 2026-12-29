package com.scims;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Applies the PostgreSQL migrations (db/postgresql) through the real Flyway engine to a real PostgreSQL database and starts
 * the full application against it with Hibernate in "validate" mode (entity/schema agreement), then checks key constraints.
 *
 * Skipped unless SCIMS_PG_URL is set, so a plain `mvn verify` still works without PostgreSQL. Use an EMPTY scratch database:
 *   $env:SCIMS_PG_URL = "jdbc:postgresql://localhost:5432/scims_it"
 *   $env:SCIMS_PG_USER = "scims"; $env:SCIMS_PG_PASSWORD = "..."
 *   mvn.cmd -B clean verify
 */
@EnabledIfEnvironmentVariable(named = "SCIMS_PG_URL", matches = ".+")
@SpringBootTest
@TestPropertySource(properties = {
    "spring.datasource.url=${SCIMS_PG_URL}",
    "spring.datasource.username=${SCIMS_PG_USER:scims}",
    "spring.datasource.password=${SCIMS_PG_PASSWORD:}",
    "spring.datasource.driver-class-name=org.postgresql.Driver",
    "spring.flyway.enabled=true",
    "spring.flyway.locations=classpath:db/postgresql",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect",
    "app.ratelimit.enabled=false",
    "app.enrollment.bootstrap-enabled=false",
    "app.jwt.secret=TestSecretKeyForUnitTests1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefg",
    "app.jwt.expiration=3600000",
    "app.cors.allowed-origins=http://localhost:3000",
    "app.upload.dir=uploads"
})
class PostgresFlywayMigrationTest {
    @Autowired JdbcTemplate jdbc;

    @Test void migrationsApplyAndEntitiesMatchTheSchema() {
        // Reaching this point means Flyway applied every migration and Hibernate validated every entity against it.
        assertTrue(jdbc.queryForObject("SELECT COUNT(*) FROM flyway_schema_history WHERE success", Integer.class) >= 2);
    }

    @Test void referenceDataIsSeeded() {
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM roles", Integer.class));
        assertEquals(8, jdbc.queryForObject("SELECT COUNT(*) FROM categories", Integer.class));
    }

    @Test void invalidCoordinatesAreRejectedByTheDatabase() {
        jdbc.update("INSERT INTO users (full_name,email,password,role_id) SELECT 'T','pgtest@example.com','x',id FROM roles WHERE name='ROLE_CITIZEN'");
        Long uid = jdbc.queryForObject("SELECT id FROM users WHERE email='pgtest@example.com'", Long.class);
        Long cid = jdbc.queryForObject("SELECT id FROM categories LIMIT 1", Long.class);
        boolean rejected = false;
        try {
            jdbc.update("INSERT INTO complaints (title,description,location,latitude,longitude,user_id,category_id) VALUES ('t','d','l',95,10,?,?)", uid, cid);
        } catch (Exception e) { rejected = true; }
        assertTrue(rejected, "latitude 95 must violate ck_complaints_lat");
        jdbc.update("DELETE FROM users WHERE id = ?", uid);
    }

    @Test void emailsAreUniqueCaseInsensitively() {
        jdbc.update("INSERT INTO users (full_name,email,password,role_id) SELECT 'A','Case@Example.com','x',id FROM roles WHERE name='ROLE_CITIZEN'");
        boolean rejected = false;
        try { jdbc.update("INSERT INTO users (full_name,email,password,role_id) SELECT 'B','case@example.com','x',id FROM roles WHERE name='ROLE_CITIZEN'"); }
        catch (Exception e) { rejected = true; }
        assertTrue(rejected);
        jdbc.update("DELETE FROM users WHERE LOWER(email)='case@example.com'");
    }
}
