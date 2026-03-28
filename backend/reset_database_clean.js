// backend/reset_database_clean.js
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function resetAndClean() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'hospital_db',
  });

  console.log('✅ Connected to', process.env.DB_NAME || 'hospital_db');

  // 1. Wipe everything 
  // Because of ON DELETE CASCADE, deleting from users wipes doctors, patients, appointments, slots, medical_notes, etc.
  console.log('🧹 Wiping all existing users and cascade-deleting all data...');
  
  // Disable foreign key checks temporarily so we can cleanly wipe and reset auto increment
  await conn.execute('SET FOREIGN_KEY_CHECKS = 0;');
  
  const tablesToWipe = ['medical_notes', 'appointments', 'slots', 'doctor_leaves', 'doctors', 'patients', 'users'];
  for (const table of tablesToWipe) {
      await conn.execute(`TRUNCATE TABLE ${table}`);
  }

  await conn.execute('SET FOREIGN_KEY_CHECKS = 1;');
  console.log('✅ Database wiped clean.');

  // 2. Re-create default setup
  const adminHash   = await bcrypt.hash('Admin@123',   10);
  const patientHash = await bcrypt.hash('Patient@123', 10);
  const doctorHash  = await bcrypt.hash('Doctor@123',  10);

  await conn.execute(`INSERT IGNORE INTO roles (id, name) VALUES (1,'patient'),(2,'doctor'),(3,'admin')`);
  await conn.execute(`
    INSERT IGNORE INTO departments (id, name, description) VALUES
    (1,'Cardiology','Heart and cardiovascular care'),
    (2,'Neurology','Brain and nervous system disorders'),
    (3,'Orthopedics','Bones and joints'),
    (4,'Dermatology','Skin disorders'),
    (5,'Pediatrics','Child healthcare'),
    (6,'General Medicine','Primary healthcare')
  `);

  const users = [
    { id: 1, name: 'Admin User',       email: 'admin@hospital.com',   hash: adminHash,   role_id: 3 },
    { id: 2, name: 'John Doe',         email: 'patient@hospital.com', hash: patientHash, role_id: 1 },
    { id: 3, name: 'Dr. Sarah Smith',  email: 'sarah@hospital.com',   hash: doctorHash,  role_id: 2 },
    { id: 4, name: 'Dr. James Wilson', email: 'james@hospital.com',   hash: doctorHash,  role_id: 2 },
  ];

  for (const u of users) {
    await conn.execute(
      `INSERT INTO users (id, name, email, password, role_id) VALUES (?, ?, ?, ?, ?)`,
      [u.id, u.name, u.email, u.hash, u.role_id]
    );
  }

  await conn.execute(`INSERT INTO patients (id, phone, dob) VALUES (2, '+91-9876543210', '1990-05-15')`);
  
  await conn.execute(`INSERT INTO doctors (id, department_id, specialisation, rating, is_approved) VALUES (3, 1, 'Cardiologist', 4.8, TRUE)`);
  await conn.execute(`INSERT INTO doctors (id, department_id, specialisation, rating, is_approved) VALUES (4, 2, 'Neurologist', 4.9, TRUE)`);

  console.log('\n🎉 Done! Pure state restored. Demo credentials:');
  console.log('   Admin  : admin@hospital.com   / Admin@123');
  console.log('   Patient: patient@hospital.com / Patient@123');
  console.log('   Doctor : sarah@hospital.com   / Doctor@123');

  await conn.end();
}

resetAndClean().catch(err => { console.error('❌ Error:', err); process.exit(1); });
