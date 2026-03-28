-- ============================================================
-- CareConnect — Performance & Analytics Migration
-- Run after fix_passwords.sql
-- ============================================================
USE hospital_db;

-- ─── 1. DB INDEXES ────────────────────────────────────────────────────────────
-- Drop first to avoid duplicate-key errors on re-run
DROP INDEX IF EXISTS idx_slots_doctor_date   ON slots;
DROP INDEX IF EXISTS idx_slots_is_booked     ON slots;
DROP INDEX IF EXISTS idx_appointments_doctor  ON appointments;
DROP INDEX IF EXISTS idx_appointments_patient ON appointments;
DROP INDEX IF EXISTS idx_appointments_status  ON appointments;
DROP INDEX IF EXISTS idx_appointments_slot    ON appointments;
DROP INDEX IF EXISTS idx_leaves_doctor_date   ON doctor_leaves;

CREATE INDEX idx_slots_doctor_date   ON slots(doctor_id, slot_date);
CREATE INDEX idx_slots_is_booked     ON slots(is_booked);
CREATE INDEX idx_appointments_doctor  ON appointments(doctor_id);
CREATE INDEX idx_appointments_patient ON appointments(patient_id);
CREATE INDEX idx_appointments_status  ON appointments(status);
CREATE INDEX idx_appointments_slot    ON appointments(slot_id);
CREATE INDEX idx_leaves_doctor_date   ON doctor_leaves(doctor_id, leave_date);

-- ─── 2. APPOINTMENT HISTORY LOG ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS appointment_logs (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    appointment_id INT NOT NULL,
    action         ENUM('created','cancelled','completed','rescheduled','notes_updated') NOT NULL,
    performed_by   INT NOT NULL,
    performed_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    details        TEXT,
    FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
    FOREIGN KEY (performed_by)   REFERENCES users(id)        ON DELETE CASCADE
);

DROP INDEX IF EXISTS idx_logs_appointment ON appointment_logs;
DROP INDEX IF EXISTS idx_logs_date        ON appointment_logs;
CREATE INDEX idx_logs_appointment ON appointment_logs(appointment_id);
CREATE INDEX idx_logs_date        ON appointment_logs(performed_at);

SELECT 'Migration complete' AS status;
