-- ============================================================
-- CareConnect Hospital System — Complete Database Setup
-- ============================================================
-- RUN THIS IN MYSQL WORKBENCH (Steps below):
--   1. Open MySQL Workbench → connect to localhost
--   2. File → Open SQL Script → select this file
--   3. Click the lightning bolt icon (Execute All)
--   4. Check the Output panel — should say "OK" for each step
-- ============================================================
-- DEMO LOGIN CREDENTIALS AFTER RUNNING:
--   Admin  : admin@hospital.com  / Admin@123
--   Patient: patient@hospital.com / Patient@123
--   Doctor : sarah@hospital.com   / Doctor@123
--   Doctor : james@hospital.com   / Doctor@123
-- ============================================================

-- Step 1: Create & select database
CREATE DATABASE IF NOT EXISTS hospital_db;
USE hospital_db;

-- Step 2: Create tables (safe to re-run)
CREATE TABLE IF NOT EXISTS roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS departments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    description TEXT
);

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id)
);

CREATE TABLE IF NOT EXISTS doctors (
    id INT PRIMARY KEY,
    department_id INT,
    specialisation VARCHAR(255),
    rating DECIMAL(3,1) DEFAULT 4.5,
    is_approved BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS patients (
    id INT PRIMARY KEY,
    phone VARCHAR(20),
    dob DATE,
    FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS doctor_leaves (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT NOT NULL,
    leave_date DATE NOT NULL,
    reason TEXT,
    FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
    CONSTRAINT uq_doctor_leave_date UNIQUE (doctor_id, leave_date)
);

CREATE TABLE IF NOT EXISTS slots (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT NOT NULL,
    slot_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_booked BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
    CONSTRAINT uq_slot UNIQUE (doctor_id, slot_date, start_time)
);

CREATE TABLE IF NOT EXISTS appointments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    slot_id INT NOT NULL,
    status ENUM('scheduled','completed','cancelled','rescheduled') DEFAULT 'scheduled',
    priority ENUM('normal','high','urgent') DEFAULT 'normal',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
    FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
    FOREIGN KEY (slot_id) REFERENCES slots(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS medical_notes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    appointment_id INT NOT NULL UNIQUE,
    doctor_id INT NOT NULL,
    notes TEXT,
    prescription TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
    FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
);

-- Step 3: Seed roles
INSERT IGNORE INTO roles (id, name) VALUES
(1, 'patient'),
(2, 'doctor'),
(3, 'admin');

-- Step 4: Seed departments
INSERT IGNORE INTO departments (id, name, description) VALUES
(1, 'Cardiology',       'Heart and cardiovascular care'),
(2, 'Neurology',        'Brain and nervous system disorders'),
(3, 'Orthopedics',      'Bones, joints and musculoskeletal system'),
(4, 'Dermatology',      'Skin, hair and nail disorders'),
(5, 'Pediatrics',       'Healthcare for infants, children and adolescents'),
(6, 'General Medicine', 'Primary healthcare and general diagnosis');

-- Step 5: Seed users with BCRYPT-HASHED passwords
-- Admin@123   → $2b$10$wjonTHGalPE/mYXi.shvmusz4xbBoop0OGvR83vR/LC9SsDHrAw7.
-- Doctor@123  → $2b$10$r.GgA4/oEZFgqbVSLNCymuo4FRVa6OeY9fJojO0.hviycdQ450Vbe
-- Patient@123 → $2b$10$CG1O2JCYcSdmZd7NbH3j8ePnU1XATwDrPNJO/3oTI6xTXByfevm3S

INSERT INTO users (id, name, email, password, role_id) VALUES
(1, 'Admin User',       'admin@hospital.com',    '$2b$10$wjonTHGalPE/mYXi.shvmusz4xbBoop0OGvR83vR/LC9SsDHrAw7.',  3),
(2, 'John Doe',         'patient@hospital.com',  '$2b$10$CG1O2JCYcSdmZd7NbH3j8ePnU1XATwDrPNJO/3oTI6xTXByfevm3S', 1),
(3, 'Dr. Sarah Smith',  'sarah@hospital.com',    '$2b$10$r.GgA4/oEZFgqbVSLNCymuo4FRVa6OeY9fJojO0.hviycdQ450Vbe',  2),
(4, 'Dr. James Wilson', 'james@hospital.com',    '$2b$10$r.GgA4/oEZFgqbVSLNCymuo4FRVa6OeY9fJojO0.hviycdQ450Vbe',  2),
(5, 'Dr. Priya Patel',  'priya@hospital.com',    '$2b$10$r.GgA4/oEZFgqbVSLNCymuo4FRVa6OeY9fJojO0.hviycdQ450Vbe',  2),
(6, 'Dr. Alan Grant',   'alan@hospital.com',     '$2b$10$r.GgA4/oEZFgqbVSLNCymuo4FRVa6OeY9fJojO0.hviycdQ450Vbe',  2)
ON DUPLICATE KEY UPDATE
    password = VALUES(password),
    name = VALUES(name);

-- Step 6: Seed patients
INSERT IGNORE INTO patients (id, phone, dob) VALUES
(2, '+91-9876543210', '1990-05-15');

-- Step 7: Seed doctors (all approved for demo)
INSERT INTO doctors (id, department_id, specialisation, rating, is_approved) VALUES
(3, 1, 'Cardiologist',   4.8, TRUE),
(4, 2, 'Neurologist',    4.9, TRUE),
(5, 3, 'Orthopedician',  4.7, TRUE),
(6, 4, 'Dermatologist',  4.6, TRUE)
ON DUPLICATE KEY UPDATE
    is_approved = TRUE,
    department_id = VALUES(department_id),
    specialisation = VALUES(specialisation),
    rating = VALUES(rating);

-- Step 8: Verify — check all users have bcrypt passwords
SELECT
    u.id,
    u.name,
    u.email,
    r.name AS role,
    CASE
        WHEN u.password LIKE '$2b$%' THEN '✅ Bcrypt hashed'
        ELSE '❌ Plain text - BROKEN'
    END AS password_status,
    COALESCE(d.is_approved, NULL) AS doctor_approved
FROM users u
JOIN roles r ON u.role_id = r.id
LEFT JOIN doctors d ON u.id = d.id
ORDER BY r.id;
