-- V2: GPS columns for databases created before migration_002, SLA/escalation, notifications, audit log, feedback

SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'latitude') = 0,
  'ALTER TABLE complaints ADD COLUMN latitude DOUBLE NULL', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'longitude') = 0,
  'ALTER TABLE complaints ADD COLUMN longitude DOUBLE NULL', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'gps_accuracy') = 0,
  'ALTER TABLE complaints ADD COLUMN gps_accuracy DOUBLE NULL', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'sla_due_at') = 0,
  'ALTER TABLE complaints ADD COLUMN sla_due_at DATETIME NULL', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'escalation_level') = 0,
  'ALTER TABLE complaints ADD COLUMN escalation_level INT NOT NULL DEFAULT 0', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'sla_warned') = 0,
  'ALTER TABLE complaints ADD COLUMN sla_warned BOOLEAN NOT NULL DEFAULT FALSE', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'duplicate_of_id') = 0,
  'ALTER TABLE complaints ADD COLUMN duplicate_of_id BIGINT NULL', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'feedback_rating') = 0,
  'ALTER TABLE complaints ADD COLUMN feedback_rating INT NULL', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'feedback_comment') = 0,
  'ALTER TABLE complaints ADD COLUMN feedback_comment TEXT NULL', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'reopen_count') = 0,
  'ALTER TABLE complaints ADD COLUMN reopen_count INT NOT NULL DEFAULT 0', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

CREATE TABLE IF NOT EXISTS notifications (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id      BIGINT       NOT NULL,
    type         VARCHAR(40)  NOT NULL,
    title        VARCHAR(200) NOT NULL,
    message      TEXT,
    complaint_id BIGINT NULL,
    is_read      BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notifications_user_read (user_id, is_read, created_at)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_id    BIGINT NULL,
    actor_email VARCHAR(150) NULL,
    action      VARCHAR(60)  NOT NULL,
    entity_type VARCHAR(40)  NULL,
    entity_id   BIGINT NULL,
    old_value   TEXT NULL,
    new_value   TEXT NULL,
    ip_address  VARCHAR(64) NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_created (created_at),
    INDEX idx_audit_action (action),
    INDEX idx_audit_entity (entity_type, entity_id)
);

CREATE TABLE IF NOT EXISTS sla_policies (
    id                 BIGINT AUTO_INCREMENT PRIMARY KEY,
    department_id      BIGINT NULL,
    priority           VARCHAR(10) NOT NULL,
    resolution_hours   INT NOT NULL,
    warn_before_hours  INT NOT NULL DEFAULT 4,
    escalation_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    active             BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sla_department FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS escalation_events (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    complaint_id BIGINT NOT NULL,
    level        INT NOT NULL,
    reason       VARCHAR(255) NOT NULL,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_escalation_complaint FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE,
    INDEX idx_escalation_complaint (complaint_id)
);

-- Global default SLA policies, only when none exist yet.
INSERT INTO sla_policies (department_id, priority, resolution_hours, warn_before_hours)
SELECT NULL, p.priority, p.hours, p.warn FROM (
    SELECT 'URGENT' AS priority, 24 AS hours, 4 AS warn UNION ALL
    SELECT 'HIGH', 72, 8 UNION ALL
    SELECT 'MEDIUM', 168, 24 UNION ALL
    SELECT 'LOW', 336, 48) p
WHERE NOT EXISTS (SELECT 1 FROM sla_policies);

-- Back-fill due dates for complaints that are still open.
UPDATE complaints SET sla_due_at = DATE_ADD(created_at, INTERVAL
    CASE priority WHEN 'URGENT' THEN 24 WHEN 'HIGH' THEN 72 WHEN 'MEDIUM' THEN 168 ELSE 336 END HOUR)
WHERE sla_due_at IS NULL AND status IN ('PENDING','IN_PROGRESS');
