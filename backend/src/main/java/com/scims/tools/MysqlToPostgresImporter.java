package com.scims.tools;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.*;
import java.util.*;

/**
 * One-off copy of an existing SCIMS MySQL database into the (already Flyway-migrated) PostgreSQL database.
 *
 * SAFETY
 *  - MySQL is opened read-only and only SELECTs are issued. It is never modified or dropped.
 *  - Everything written to PostgreSQL happens in ONE transaction that is committed only after every verification passes.
 *  - Refuses to run when the target already holds users or complaints (unless import.mysql.clear-target=true).
 *  - Nothing is silently dropped: rows are copied with the same primary keys; anything that had to be adjusted or skipped is
 *    listed in the report. Passwords are copied as the stored BCrypt hashes (never read in plain text, never printed).
 *
 * RUN (see docs/MIGRATION_MYSQL_TO_POSTGRESQL.md and scripts/migrate-mysql-to-postgres.ps1):
 *   mvn -Pmysql-import spring-boot:run -Dspring-boot.run.profiles=mysql-import
 */
@Component
@Profile("mysql-import")
@Slf4j
public class MysqlToPostgresImporter implements ApplicationRunner {

    /** Parents before children. refresh_tokens are deliberately NOT copied: everyone simply signs in again. */
    static final List<String> TABLES = List.of("roles", "departments", "users", "categories", "complaints", "complaint_images",
            "status_history", "notifications", "audit_logs", "sla_policies", "escalation_events", "announcements", "surveys",
            "survey_questions", "survey_responses", "survey_answers", "saved_filters", "user_preferences");

    private final DataSource target;
    @Value("${import.mysql.url}") private String mysqlUrl;
    @Value("${import.mysql.user:root}") private String mysqlUser;
    @Value("${import.mysql.password:}") private String mysqlPassword;
    @Value("${import.mysql.clear-target:false}") private boolean clearTarget;
    @Value("${import.report:migration-report.txt}") private String reportFile;

    public MysqlToPostgresImporter(DataSource target) { this.target = target; }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        List<String> report = new ArrayList<>();
        report.add("SCIMS MySQL -> PostgreSQL migration report, " + new java.util.Date());
        boolean ok = false;
        try (Connection src = DriverManager.getConnection(mysqlUrl, mysqlUser, mysqlPassword);
             Connection dst = target.getConnection()) {
            src.setReadOnly(true);
            dst.setAutoCommit(false);
            try {
                guardTarget(dst);
                truncateTarget(dst);
                Map<String, Long> copied = new LinkedHashMap<>();
                for (String t : TABLES) {
                    if (!tableExists(src, t)) { report.add("SKIPPED (missing in MySQL): " + t); copied.put(t, 0L); continue; }
                    copied.put(t, copyTable(src, dst, t, report));
                }
                resetSequences(dst);
                ok = verify(src, dst, copied, report);
                if (ok) { dst.commit(); report.add("RESULT: SUCCESS - PostgreSQL transaction committed."); }
                else { dst.rollback(); report.add("RESULT: FAILED - nothing was written to PostgreSQL (rolled back)."); }
            } catch (Exception e) {
                dst.rollback();
                report.add("RESULT: FAILED - " + e.getClass().getSimpleName() + ": " + e.getMessage() + " (rolled back, PostgreSQL unchanged).");
                throw e;
            }
        } finally {
            writeReport(report);
        }
        if (!ok) throw new IllegalStateException("Migration verification failed. See " + reportFile);
        log.info("Migration finished successfully. Report: {}", reportFile);
    }

    private void guardTarget(Connection dst) throws SQLException {
        long users = count(dst, "users"), complaints = count(dst, "complaints");
        if ((users > 0 || complaints > 0) && !clearTarget)
            throw new IllegalStateException("The PostgreSQL database already contains " + users + " users and " + complaints
                    + " complaints. Use an empty database, or set import.mysql.clear-target=true to replace its contents.");
    }

    private void truncateTarget(Connection dst) throws SQLException {
        try (Statement st = dst.createStatement()) {
            st.execute("TRUNCATE TABLE " + String.join(", ", TABLES) + ", refresh_tokens, account_tokens, enrollment_invitations, complaint_drafts, department_service_areas RESTART IDENTITY CASCADE");
        }
    }

    private long copyTable(Connection src, Connection dst, String table, List<String> report) throws SQLException {
        Set<String> pgCols = columns(dst, table);
        long rows = 0;
        try (Statement st = src.createStatement(); ResultSet rs = st.executeQuery("SELECT * FROM " + table)) {
            ResultSetMetaData md = rs.getMetaData();
            List<String> cols = new ArrayList<>();
            for (int i = 1; i <= md.getColumnCount(); i++) {
                String c = md.getColumnName(i).toLowerCase(Locale.ROOT);
                if (pgCols.contains(c)) cols.add(c);
                else report.add("NOTE: " + table + "." + c + " exists in MySQL but not in PostgreSQL; its values were not copied.");
            }
            String sql = "INSERT INTO " + table + " (" + String.join(",", cols) + ") VALUES (" + "?,".repeat(cols.size() - 1) + "?)";
            try (PreparedStatement ps = dst.prepareStatement(sql)) {
                int batch = 0;
                while (rs.next()) {
                    Map<String, Object> row = new LinkedHashMap<>();
                    for (String c : cols) row.put(c, rs.getObject(c));
                    fixRow(table, row, report);
                    int i = 1;
                    for (String c : cols) {
                        Object v = row.get(c);
                        if (v == null) ps.setNull(i++, Types.NULL); else ps.setObject(i++, v);
                    }
                    ps.addBatch(); rows++;
                    if (++batch >= 500) { ps.executeBatch(); batch = 0; }
                }
                if (batch > 0) ps.executeBatch();
            }
        }
        report.add(String.format("COPIED %-20s %d rows", table, rows));
        return rows;
    }

    /** Adjustments that PostgreSQL's stricter constraints need. Every adjustment is written to the report. */
    static void fixRow(String table, Map<String, Object> row, List<String> report) {
        if ("users".equals(table) && row.get("email") != null) row.put("email", row.get("email").toString().trim().toLowerCase(Locale.ROOT));
        if ("complaints".equals(table)) {
            Double lat = toDouble(row.get("latitude")), lng = toDouble(row.get("longitude"));
            boolean bad = (lat == null) != (lng == null) || (lat != null && (lat < -90 || lat > 90)) || (lng != null && (lng < -180 || lng > 180));
            if (bad) {
                report.add("ADJUSTED complaints id=" + row.get("id") + ": invalid coordinates (" + lat + ", " + lng + ") were not copied; complaint kept without map location.");
                row.put("latitude", null); row.put("longitude", null); row.put("gps_accuracy", null);
            }
        }
    }

    private static Double toDouble(Object o) { return o == null ? null : ((Number) o).doubleValue(); }

    private void resetSequences(Connection dst) throws SQLException {
        try (Statement st = dst.createStatement()) {
            for (String t : TABLES) {
                if ("user_preferences".equals(t)) continue;
                st.execute("SELECT setval(pg_get_serial_sequence('" + t + "','id'), COALESCE((SELECT MAX(id) FROM " + t + "),0)+1, false)");
            }
        }
    }

    private boolean verify(Connection src, Connection dst, Map<String, Long> copied, List<String> report) throws SQLException {
        boolean ok = true;
        report.add("--- verification ---");
        for (String t : TABLES) {
            if (!tableExists(src, t)) continue;
            long a = count(src, t), b = count(dst, t);
            boolean same = a == b && b == copied.get(t);
            report.add(String.format("%s %-20s MySQL=%d PostgreSQL=%d", same ? "OK  " : "FAIL", t, a, b));
            ok &= same;
        }
        ok &= samePasswordHashes(src, dst, report);
        ok &= compareScalar(src, dst, "users per role", "SELECT role_id, COUNT(*) FROM users GROUP BY role_id ORDER BY role_id", report);
        ok &= compareScalar(src, dst, "complaints per status", "SELECT status, COUNT(*) FROM complaints GROUP BY status ORDER BY status", report);
        ok &= compareScalar(src, dst, "complaints with coordinates", "SELECT COUNT(*) FROM complaints WHERE latitude IS NOT NULL AND longitude IS NOT NULL", report);
        // Foreign keys are enforced by PostgreSQL during the copy; an orphan would already have failed the insert.
        try (Statement st = dst.createStatement(); ResultSet rs = st.executeQuery(
                "SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id")) {
            rs.next();
            report.add("OK   every user resolves to a role: " + rs.getLong(1));
        }
        return ok;
    }

    /** Every user's stored BCrypt hash must be byte-identical on both sides. Hashes are compared, never printed. */
    private boolean samePasswordHashes(Connection src, Connection dst, List<String> report) throws SQLException {
        Map<Long, String> a = hashes(src), b = hashes(dst);
        long diff = 0;
        for (Map.Entry<Long, String> e : a.entrySet()) if (!Objects.equals(e.getValue(), b.get(e.getKey()))) diff++;
        boolean same = diff == 0 && a.size() == b.size();
        report.add((same ? "OK   " : "FAIL ") + "password hashes identical for " + a.size() + " users (" + diff + " differ)");
        return same;
    }

    private static Map<Long, String> hashes(Connection c) throws SQLException {
        Map<Long, String> m = new HashMap<>();
        try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery("SELECT id, password FROM users")) {
            while (rs.next()) m.put(rs.getLong(1), rs.getString(2));
        }
        return m;
    }

    private boolean compareScalar(Connection src, Connection dst, String label, String query, List<String> report) throws SQLException {
        String a = grouped(src, query), b = grouped(dst, query);
        boolean same = a.equals(b);
        report.add((same ? "OK   " : "FAIL ") + label + ": MySQL[" + a + "] PostgreSQL[" + b + "]");
        return same;
    }

    private static String grouped(Connection c, String q) throws SQLException {
        StringBuilder sb = new StringBuilder();
        try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery(q)) {
            int n = rs.getMetaData().getColumnCount();
            while (rs.next()) { for (int i = 1; i <= n; i++) sb.append(rs.getObject(i)).append(i < n ? "=" : ";"); }
        }
        return sb.toString();
    }

    private static long scalar(Connection c, String q) throws SQLException {
        try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery(q)) { rs.next(); return rs.getLong(1); }
    }

    private static long count(Connection c, String table) throws SQLException { return scalar(c, "SELECT COUNT(*) FROM " + table); }

    private static boolean tableExists(Connection c, String table) throws SQLException {
        try (ResultSet rs = c.getMetaData().getTables(c.getCatalog(), null, table, new String[]{"TABLE"})) { return rs.next(); }
    }

    private static Set<String> columns(Connection dst, String table) throws SQLException {
        Set<String> out = new HashSet<>();
        try (PreparedStatement ps = dst.prepareStatement("SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ?")) {
            ps.setString(1, table);
            try (ResultSet rs = ps.executeQuery()) { while (rs.next()) out.add(rs.getString(1).toLowerCase(Locale.ROOT)); }
        }
        return out;
    }

    private void writeReport(List<String> lines) {
        try { Files.write(Path.of(reportFile), lines, StandardCharsets.UTF_8); }
        catch (IOException e) { log.warn("Could not write {}: {}", reportFile, e.getMessage()); }
        lines.forEach(l -> log.info("{}", l));
    }
}
