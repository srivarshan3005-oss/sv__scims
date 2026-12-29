-- V1 baseline (idempotent: safe on a fresh database AND on a database created by earlier SCIMS versions)

CREATE TABLE IF NOT EXISTS roles (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    name       VARCHAR(50)  NOT NULL UNIQUE,
    created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS departments (
    id          BIGINT       AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    is_active   BOOLEAN      DEFAULT TRUE,
    created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    id            BIGINT       AUTO_INCREMENT PRIMARY KEY,
    full_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(150) NOT NULL UNIQUE,
    password      VARCHAR(255) NOT NULL,
    phone         VARCHAR(20),
    address       TEXT,
    profile_image VARCHAR(255),
    is_active     BOOLEAN      DEFAULT TRUE,
    role_id       BIGINT       NOT NULL,
    -- Only set for ROLE_SUB_ADMIN users; which department they belong to.
    department_id BIGINT,
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_users_role       FOREIGN KEY (role_id)       REFERENCES roles(id),
    CONSTRAINT fk_users_department FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE TABLE IF NOT EXISTS categories (
    id            BIGINT       AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100) NOT NULL UNIQUE,
    description   TEXT,
    is_active     BOOLEAN      DEFAULT TRUE,
    -- Which department this category is routed to. A department can own
    -- many categories.
    department_id BIGINT,
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_categories_department FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE TABLE IF NOT EXISTS complaints (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    title         VARCHAR(200) NOT NULL,
    description   TEXT         NOT NULL,
    location      VARCHAR(255) NOT NULL,
    latitude      DOUBLE,
    longitude     DOUBLE,
    gps_accuracy  DOUBLE COMMENT 'Accuracy radius in metres from browser Geolocation API',
    status        ENUM('PENDING','IN_PROGRESS','RESOLVED','REJECTED','CLOSED')
                               DEFAULT 'PENDING',
    priority      ENUM('LOW','MEDIUM','HIGH','URGENT')
                               DEFAULT 'MEDIUM',
    user_id       BIGINT       NOT NULL,
    category_id   BIGINT       NOT NULL,
    -- Denormalized from category.department_id at creation time so it
    -- stays fixed even if the category later moves to another department.
    department_id BIGINT,
    assigned_to   BIGINT,
    admin_remarks TEXT,
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    resolved_at   TIMESTAMP    NULL,
    CONSTRAINT fk_complaints_user       FOREIGN KEY (user_id)       REFERENCES users(id),
    CONSTRAINT fk_complaints_category   FOREIGN KEY (category_id)   REFERENCES categories(id),
    CONSTRAINT fk_complaints_department FOREIGN KEY (department_id) REFERENCES departments(id),
    CONSTRAINT fk_complaints_assigned   FOREIGN KEY (assigned_to)   REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS complaint_images (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    complaint_id  BIGINT        NOT NULL,
    image_path    VARCHAR(500)  NOT NULL,
    original_name VARCHAR(255),
    uploaded_at   TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_images_complaint
        FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS status_history (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    complaint_id BIGINT       NOT NULL,
    old_status   VARCHAR(50),
    new_status   VARCHAR(50)  NOT NULL,
    changed_by   BIGINT       NOT NULL,
    remarks      TEXT,
    changed_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_history_complaint
        FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE,
    CONSTRAINT fk_history_user
        FOREIGN KEY (changed_by)   REFERENCES users(id)
);

-- ============================================================

SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND INDEX_NAME = 'idx_complaints_user') = 0,
  'CREATE INDEX idx_complaints_user ON complaints(user_id)', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND INDEX_NAME = 'idx_complaints_status') = 0,
  'CREATE INDEX idx_complaints_status ON complaints(status)', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND INDEX_NAME = 'idx_complaints_category') = 0,
  'CREATE INDEX idx_complaints_category ON complaints(category_id)', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND INDEX_NAME = 'idx_complaints_department') = 0,
  'CREATE INDEX idx_complaints_department ON complaints(department_id)', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'categories' AND INDEX_NAME = 'idx_categories_department') = 0,
  'CREATE INDEX idx_categories_department ON categories(department_id)', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND INDEX_NAME = 'idx_users_department') = 0,
  'CREATE INDEX idx_users_department ON users(department_id)', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = (SELECT IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'status_history' AND INDEX_NAME = 'idx_status_history_complaint') = 0,
  'CREATE INDEX idx_status_history_complaint ON status_history(complaint_id)', 'SELECT 1'));
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

INSERT IGNORE INTO roles (name) VALUES ('ROLE_ADMIN'), ('ROLE_SUB_ADMIN'), ('ROLE_CITIZEN');

-- Departments are a broader grouping than categories — one department
-- can own several categories (e.g. Sanitation Department owns Garbage,
-- Drainage, and Illegal Dumping). Add more departments any time via the
-- Admin UI or another INSERT here; no code changes required.
INSERT IGNORE INTO departments (name, description, is_active) VALUES
('Roads Department',         'Road surfaces, potholes, road-related infrastructure', TRUE),
('Water Department',         'Water supply, leakage, pipe bursts',                    TRUE),
('Electricity Department',   'Streetlights and public electrical infrastructure',     TRUE),
('Sanitation Department',    'Garbage collection, illegal dumping, drainage',         TRUE),
('Public Safety Department', 'General public safety and miscellaneous issues',        TRUE);

INSERT IGNORE INTO categories (name, description, is_active, department_id) VALUES
('Road Damage',     'Potholes, cracks, broken road surfaces',                TRUE, (SELECT id FROM departments WHERE name = 'Roads Department')),
('Garbage',         'Uncollected garbage, overflowing bins',                 TRUE, (SELECT id FROM departments WHERE name = 'Sanitation Department')),
('Water Leakage',   'Pipe bursts, water wastage, leaking mains',             TRUE, (SELECT id FROM departments WHERE name = 'Water Department')),
('Streetlight',     'Non-functional or damaged street lights',               TRUE, (SELECT id FROM departments WHERE name = 'Electricity Department')),
('Drainage',        'Blocked drains, flooding, sewage overflow',             TRUE, (SELECT id FROM departments WHERE name = 'Sanitation Department')),
('Public Safety',   'Hazardous conditions, safety concerns in public areas', TRUE, (SELECT id FROM departments WHERE name = 'Public Safety Department')),
('Illegal Dumping', 'Unauthorized waste disposal in public areas',           TRUE, (SELECT id FROM departments WHERE name = 'Sanitation Department')),
('Other',           'Issues not covered by existing categories',             TRUE, (SELECT id FROM departments WHERE name = 'Public Safety Department'));

-- No user accounts are seeded here. Create the first Super Admin with the
-- SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD environment variables (see SECURITY.md).
