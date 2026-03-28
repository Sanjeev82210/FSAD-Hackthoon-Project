-- ============================================================
-- CareConnect — Alter Tables
-- Run this after schema.sql if upgrading an existing DB
-- ============================================================

USE hospital_db;

-- Add unique constraint on doctor_leaves to prevent duplicate leave entries
ALTER TABLE doctor_leaves 
    ADD CONSTRAINT IF NOT EXISTS uq_doctor_leave_date 
    UNIQUE (doctor_id, leave_date);

-- Ensure appointments priority enum matches frontend (lowercase)
-- MySQL ENUM is case-insensitive on comparison, but values should match
ALTER TABLE appointments 
    MODIFY COLUMN priority ENUM('normal', 'high', 'urgent') NOT NULL DEFAULT 'normal';

-- Add created_at to users if missing
ALTER TABLE users 
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- Verify tables
SHOW TABLES;
