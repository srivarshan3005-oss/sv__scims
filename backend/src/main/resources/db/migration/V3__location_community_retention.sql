-- V3: location provenance, optimistic locking, archival, community features.
-- Forward-only and idempotent (same guard pattern as V2). No existing complaint is modified except the two
-- back-fills at the end, which only fill NULL columns.

SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'location_source') = 0,
  'ALTER TABLE complaints ADD COLUMN location_source VARCHAR(20) NULL', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'location_captured_at') = 0,
  'ALTER TABLE complaints ADD COLUMN location_captured_at DATETIME NULL', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'landmark') = 0,
  'ALTER TABLE complaints ADD COLUMN landmark VARCHAR(150) NULL', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'archived_at') = 0,
  'ALTER TABLE complaints ADD COLUMN archived_at DATETIME NULL', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'version') = 0,
  'ALTER TABLE complaints ADD COLUMN version BIGINT NOT NULL DEFAULT 0', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND INDEX_NAME = 'idx_complaints_archived') = 0,
  'CREATE INDEX idx_complaints_archived ON complaints(archived_at)', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND INDEX_NAME = 'idx_complaints_priority') = 0,
  'CREATE INDEX idx_complaints_priority ON complaints(priority)', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND INDEX_NAME = 'idx_complaints_created') = 0,
  'CREATE INDEX idx_complaints_created ON complaints(created_at)', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND INDEX_NAME = 'idx_complaints_geo') = 0,
  'CREATE INDEX idx_complaints_geo ON complaints(latitude, longitude)', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;


-- Before V3 the only way to record coordinates was browser GPS, so existing coordinates are labelled GPS.
-- Rows without coordinates keep a NULL source. Capture time is unknown for old rows and stays NULL.
UPDATE complaints SET location_source = 'GPS' WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND location_source IS NULL;

CREATE TABLE IF NOT EXISTS announcements (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    title        VARCHAR(150) NOT NULL,
    body         TEXT         NOT NULL,
    severity     VARCHAR(10)  NOT NULL DEFAULT 'INFO',
    audience     VARCHAR(10)  NOT NULL DEFAULT 'ALL',
    published    BOOLEAN      NOT NULL DEFAULT FALSE,
    publish_at   DATETIME     NULL,
    expires_at   DATETIME     NULL,
    created_by   BIGINT       NULL,
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_announcements_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_announcements_pub (published, publish_at, expires_at)
);

CREATE TABLE IF NOT EXISTS surveys (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    title       VARCHAR(150) NOT NULL,
    description TEXT         NULL,
    status      VARCHAR(10)  NOT NULL DEFAULT 'DRAFT',
    closes_at   DATETIME     NULL,
    created_by  BIGINT       NULL,
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_surveys_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_surveys_status (status)
);

CREATE TABLE IF NOT EXISTS survey_questions (
    id        BIGINT AUTO_INCREMENT PRIMARY KEY,
    survey_id BIGINT       NOT NULL,
    sort_order    INT          NOT NULL,
    question_text VARCHAR(300) NOT NULL,
    question_type VARCHAR(10)  NOT NULL,
    choices       TEXT         NULL,
    is_required   BOOLEAN      NOT NULL DEFAULT TRUE,
    CONSTRAINT fk_sq_survey FOREIGN KEY (survey_id) REFERENCES surveys(id) ON DELETE CASCADE,
    INDEX idx_sq_survey (survey_id, sort_order)
);

CREATE TABLE IF NOT EXISTS survey_responses (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    survey_id  BIGINT   NOT NULL,
    user_id    BIGINT   NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sr_survey FOREIGN KEY (survey_id) REFERENCES surveys(id) ON DELETE CASCADE,
    CONSTRAINT fk_sr_user   FOREIGN KEY (user_id)   REFERENCES users(id)   ON DELETE CASCADE,
    CONSTRAINT uq_sr_survey_user UNIQUE (survey_id, user_id)
);

CREATE TABLE IF NOT EXISTS survey_answers (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    response_id  BIGINT NOT NULL,
    question_id  BIGINT NOT NULL,
    rating_value INT    NULL,
    choice_value VARCHAR(200) NULL,
    text_value   VARCHAR(1000) NULL,
    CONSTRAINT fk_sa_response FOREIGN KEY (response_id) REFERENCES survey_responses(id) ON DELETE CASCADE,
    CONSTRAINT fk_sa_question FOREIGN KEY (question_id) REFERENCES survey_questions(id) ON DELETE CASCADE,
    INDEX idx_sa_question (question_id)
);

CREATE TABLE IF NOT EXISTS saved_filters (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT       NOT NULL,
    scope       VARCHAR(30)  NOT NULL,
    name        VARCHAR(60)  NOT NULL,
    filter_json VARCHAR(2000) NOT NULL,
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sf_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT uq_sf_user_scope_name UNIQUE (user_id, scope, name)
);

CREATE TABLE IF NOT EXISTS user_preferences (
    user_id          BIGINT PRIMARY KEY,
    dashboard_layout VARCHAR(2000) NULL,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_up_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
