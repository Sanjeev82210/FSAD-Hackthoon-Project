// migration_indexes.js — Run: node migration_indexes.js
const mysql = require('mysql2/promise');
require('dotenv').config();

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'hospital_db',
  });

  // Helper: add index only if it doesn't already exist
  async function addIndex(table, indexName, columns) {
    const [rows] = await conn.execute(
      `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
      [table, indexName]
    );
    if (rows[0].cnt === 0) {
      await conn.execute(`CREATE INDEX ${indexName} ON ${table}(${columns})`);
      console.log(`  ✅ Created index: ${indexName} on ${table}(${columns})`);
    } else {
      console.log(`  ⏭  Index already exists: ${indexName}`);
    }
  }

  console.log('\n── Step 1: Adding performance indexes ────────────────────\n');
  await addIndex('slots',        'idx_slots_doctor_date',   'doctor_id, slot_date');
  await addIndex('slots',        'idx_slots_is_booked',     'is_booked');
  await addIndex('appointments', 'idx_appointments_doctor',  'doctor_id');
  await addIndex('appointments', 'idx_appointments_patient', 'patient_id');
  await addIndex('appointments', 'idx_appointments_status',  'status');
  await addIndex('appointments', 'idx_appointments_slot',    'slot_id');
  await addIndex('doctor_leaves','idx_leaves_doctor_date',   'doctor_id, leave_date');

  console.log('\n── Step 2: Creating appointment_logs table ───────────────\n');
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS appointment_logs (
      id             INT AUTO_INCREMENT PRIMARY KEY,
      appointment_id INT NOT NULL,
      action         ENUM('created','cancelled','completed','rescheduled','notes_updated') NOT NULL,
      performed_by   INT NOT NULL,
      performed_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      details        TEXT,
      FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
      FOREIGN KEY (performed_by)   REFERENCES users(id)        ON DELETE CASCADE
    )
  `);
  console.log('  ✅ appointment_logs table ready');
  await addIndex('appointment_logs', 'idx_logs_appointment', 'appointment_id');
  await addIndex('appointment_logs', 'idx_logs_date',        'performed_at');

  console.log('\n── Verification ──────────────────────────────────────────\n');
  const [indexes] = await conn.execute(`
    SELECT TABLE_NAME, INDEX_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS columns
    FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND INDEX_NAME != 'PRIMARY'
    GROUP BY TABLE_NAME, INDEX_NAME
    ORDER BY TABLE_NAME, INDEX_NAME
  `);
  console.table(indexes);
  console.log('\n🎉 Migration complete!\n');
  await conn.end();
}

run().catch(e => { console.error('❌', e.message); process.exit(1); });
