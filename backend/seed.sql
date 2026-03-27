USE hospital_db;

-- Insert some dummy departments
INSERT IGNORE INTO departments (id, name, description) VALUES
(1, 'Cardiology', 'Heart related issues'),
(2, 'Neurology', 'Brain and nervous system'),
(3, 'Orthopedics', 'Bones and muscles');

-- Admin user (role_id 3)
INSERT IGNORE INTO users (id, name, email, password, role_id) VALUES
(1, 'Admin User', 'admin@hospital.com', 'dummy_hash', 3);

-- Dummy user (Patient, role_id 1)
INSERT IGNORE INTO users (id, name, email, password, role_id) VALUES
(2, 'John Doe', 'patient@hospital.com', 'dummy_hash', 1);

INSERT IGNORE INTO patients (id, phone, dob) VALUES
(2, '1234567890', '1990-01-01');

-- Dummy user (Doctor 1, role_id 2)
INSERT IGNORE INTO users (id, name, email, password, role_id) VALUES
(3, 'Dr. Sarah Smith', 'sarah@hospital.com', 'dummy_hash', 2);

INSERT IGNORE INTO doctors (id, department_id, specialisation, rating) VALUES
(3, 1, 'Cardiologist', 4.8);

-- Dummy user (Doctor 2)
INSERT IGNORE INTO users (id, name, email, password, role_id) VALUES
(4, 'Dr. James Wilson', 'james@hospital.com', 'dummy_hash', 2);

INSERT IGNORE INTO doctors (id, department_id, specialisation, rating) VALUES
(4, 2, 'Neurologist', 4.9);

-- Insert Future Slots (e.g. valid dates)
-- Replace the dates below with whatever current date or immediate future you are testing!
INSERT IGNORE INTO slots (doctor_id, slot_date, start_time, end_time, is_booked) VALUES
(3, CURRENT_DATE, '09:00:00', '09:30:00', FALSE),
(3, CURRENT_DATE, '09:30:00', '10:00:00', FALSE),
(3, CURRENT_DATE, '10:00:00', '10:30:00', FALSE),
(4, CURRENT_DATE, '11:00:00', '11:30:00', FALSE);
