// Reset demo user passwords to proper bcrypt hashes and ensure doctors are approved
// Run: node reset_demo_users.js

const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function reset() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'hospital_db',
  });

  console.log('✅ Connected to', process.env.DB_NAME || 'hospital_db');

  // Generate hashes
  const adminHash   = await bcrypt.hash('Admin@123',   10);
  const patientHash = await bcrypt.hash('Patient@123', 10);
  const doctorHash  = await bcrypt.hash('Doctor@123',  10);

  // Upsert demo users (insert if missing, update password always)
  const users = [
    { id: 1, name: 'Admin User',       email: 'admin@hospital.com',   hash: adminHash,   roleId: 3 },
    { id: 2, name: 'John Doe',         email: 'patient@hospital.com', hash: patientHash, roleId: 1 },
    { id: 3, name: 'Dr. Sarah Smith',  email: 'sarah@hospital.com',   hash: doctorHash,  roleId: 2 },
    { id: 4, name: 'Dr. James Wilson', email: 'james@hospital.com',   hash: doctorHash,  roleId: 2 },
  ];

  // Ensure roles exist
  await conn.execute(`INSERT IGNORE INTO roles (id, name) VALUES (1,'patient'),(2,'doctor'),(3,'admin')`);

  // Ensure departments exist
  await conn.execute(`
    INSERT IGNORE INTO departments (id, name, description) VALUES
    (1,'Cardiology','Heart and cardiovascular care'),
    (2,'Neurology','Brain and nervous system disorders'),
    (3,'Orthopedics','Bones and joints'),
    (4,'Dermatology','Skin disorders'),
    (5,'Pediatrics','Child healthcare'),
    (6,'General Medicine','Primary healthcare')
  `);

  for (const u of users) {
    await conn.execute(
      `INSERT INTO users (id, name, email, password, role_id)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE password = VALUES(password), name = VALUES(name)`,
      [u.id, u.name, u.email, u.hash, u.roleId]
    );
    console.log(`  ✅ Upserted user: ${u.email}`);
  }

  // Ensure patient row exists for John Doe
  await conn.execute(
    `INSERT IGNORE INTO patients (id, phone, dob) VALUES (2, '+91-9876543210', '1990-05-15')`
  );

  // Ensure doctor rows exist and are APPROVED
  const doctors = [
    { id: 3, deptId: 1, spec: 'Cardiologist',  rating: 4.8 },
    { id: 4, deptId: 2, spec: 'Neurologist',   rating: 4.9 },
  ];
  for (const d of doctors) {
    await conn.execute(
      `INSERT INTO doctors (id, department_id, specialisation, rating, is_approved)
       VALUES (?, ?, ?, ?, TRUE)
       ON DUPLICATE KEY UPDATE is_approved = TRUE, department_id = VALUES(department_id), specialisation = VALUES(specialisation)`,
      [d.id, d.deptId, d.spec, d.rating]
    );
    console.log(`  ✅ Doctor id=${d.id} approved`);
  }

  // Final verification
  const [rows] = await conn.execute(`
    SELECT u.email, r.name AS role,
      CASE WHEN u.password LIKE '$2b$%' THEN 'bcrypt OK' ELSE 'BROKEN' END AS pw_status,
      COALESCE(d.is_approved, '-') AS approved
    FROM users u
    JOIN roles r ON u.role_id = r.id
    LEFT JOIN doctors d ON u.id = d.id
    WHERE u.email IN ('admin@hospital.com','patient@hospital.com','sarah@hospital.com','james@hospital.com')
    ORDER BY u.id
  `);

  console.log('\n── Verification ─────────────────────────────────');
  console.table(rows);
  console.log('\n🎉 Done! Demo credentials:');
  console.log('   Admin  : admin@hospital.com   / Admin@123');
  console.log('   Patient: patient@hospital.com / Patient@123');
  console.log('   Doctor : sarah@hospital.com   / Doctor@123');

  await conn.end();
}

reset().catch(err => { console.error('❌ Error:', err.message); process.exit(1); });
