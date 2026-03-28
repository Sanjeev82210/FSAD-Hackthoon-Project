require('dotenv').config();
const fs = require('fs');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function setup() {
    try {
        const conn = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            multipleStatements: true
        });
        
        // Drop db to start fresh
        await conn.query('DROP DATABASE IF EXISTS hospital_db;');
        
        // Re-read schema
        const schema = fs.readFileSync('schema.sql', 'utf8');
        await conn.query(schema);
        
        // Wait setting to hospital_db
        await conn.query('USE hospital_db;');
        
        // Base seed
        let seed = fs.readFileSync('seed.sql', 'utf8');
        
        // We will hash passwords manually and replace 'dummy_hash' in string
        const hashedPass = await bcrypt.hash('password123', 10);
        seed = seed.replace(/dummy_hash/g, hashedPass);
        
        await conn.query(seed);
        
        // Approve seed doctors
        await conn.query('UPDATE doctors SET is_approved = TRUE;');
        
        console.log('Database reconstructed with hashed passwords and new schema successfully!');
        conn.end();
    } catch(e) {
        console.error(e.message);
    }
}
setup();
