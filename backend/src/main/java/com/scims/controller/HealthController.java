package com.scims.controller;

import com.scims.dto.response.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/** Public liveness/readiness probe. Reveals only up/down, the database product name and the migration version. */
@RestController
@RequestMapping("/public/health")
@RequiredArgsConstructor
public class HealthController {
    private final JdbcTemplate jdbc;

    @GetMapping
    public ResponseEntity<ApiResponse<Map<String, Object>>> health() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("application", "UP");
        try {
            jdbc.queryForObject("SELECT 1", Integer.class);
            out.put("database", "UP");
            out.put("databaseProduct", jdbc.queryForObject("SELECT split_part(version(), ' ', 1)", String.class));
            try {
                out.put("schemaVersion", jdbc.queryForObject(
                        "SELECT version FROM flyway_schema_history WHERE success = true ORDER BY installed_rank DESC LIMIT 1", String.class));
            } catch (Exception e) { out.put("schemaVersion", "unknown"); }
            return ResponseEntity.ok(ApiResponse.success("OK", out));
        } catch (Exception e) {
            out.put("database", "DOWN");
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(ApiResponse.success("Database unavailable", out));
        }
    }
}
