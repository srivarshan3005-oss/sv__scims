-- ============================================================
-- SCIMS SEED DATA
-- Uses INSERT IGNORE so re-running is safe (idempotent).
-- Passwords are BCrypt-hashed at strength 12.
-- ============================================================

USE scims_db;

-- ============================================================
-- Roles
-- ============================================================
INSERT IGNORE INTO roles (name) VALUES ('ROLE_ADMIN'), ('ROLE_SUB_ADMIN'), ('ROLE_CITIZEN');

-- ============================================================
-- Departments
-- Broader grouping than categories — one department owns several
-- categories. Database-driven: add more departments any time without
-- touching code.
-- ============================================================
INSERT IGNORE INTO departments (name, description, is_active) VALUES
('Roads Department',         'Road surfaces, potholes, road-related infrastructure', TRUE),
('Water Department',         'Water supply, leakage, pipe bursts',                    TRUE),
('Electricity Department',   'Streetlights and public electrical infrastructure',     TRUE),
('Sanitation Department',    'Garbage collection, illegal dumping, drainage',         TRUE),
('Public Safety Department', 'General public safety and miscellaneous issues',        TRUE);

-- ============================================================
-- Categories
-- ============================================================
INSERT IGNORE INTO categories (name, description, is_active, department_id) VALUES
('Road Damage',       'Potholes, cracks, broken road surfaces',                TRUE, (SELECT id FROM departments WHERE name = 'Roads Department')),
('Garbage',           'Uncollected garbage, overflowing bins',                 TRUE, (SELECT id FROM departments WHERE name = 'Sanitation Department')),
('Water Leakage',     'Pipe bursts, water wastage, leaking mains',             TRUE, (SELECT id FROM departments WHERE name = 'Water Department')),
('Streetlight',       'Non-functional or damaged street lights',               TRUE, (SELECT id FROM departments WHERE name = 'Electricity Department')),
('Drainage',          'Blocked drains, flooding, sewage overflow',             TRUE, (SELECT id FROM departments WHERE name = 'Sanitation Department')),
('Public Safety',     'Hazardous conditions, safety concerns in public areas', TRUE, (SELECT id FROM departments WHERE name = 'Public Safety Department')),
('Illegal Dumping',   'Unauthorized waste disposal in public areas',           TRUE, (SELECT id FROM departments WHERE name = 'Sanitation Department')),
('Other',             'Issues not covered by existing categories',             TRUE, (SELECT id FROM departments WHERE name = 'Public Safety Department'));

-- ============================================================
-- Administrative and citizen accounts are intentionally not seeded with public
-- demo credentials. Configure SCIMS_SEED_ADMIN_EMAIL and
-- SCIMS_SEED_ADMIN_PASSWORD for the first Super Admin; optionally configure
-- SCIMS_SEED_SUB_ADMIN_PASSWORD for department Sub Admin accounts.
