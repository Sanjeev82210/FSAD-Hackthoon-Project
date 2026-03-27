import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import cron from 'node-cron';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'your_secret_key_here';

// Database connection
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'hospital_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Nodemailer transporter
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER || 'dummy@gmail.com', // configure your actual email
        pass: process.env.EMAIL_PASS || 'dummy_password'
    }
});

// Reminder Cron Job: Runs every hour to check for appointments exactly 24 hours from now
cron.schedule('0 * * * *', async () => {
    try {
        console.log("Checking for appointments to send 24-hr reminders...");
        const [upcoming]: any = await pool.execute(`
            SELECT a.id, u.email, u.name, u.email as patient_email, d_u.name as doc_name, s.start_time, s.slot_date 
            FROM appointments a 
            JOIN users u ON a.patient_id = u.id 
            JOIN slots s ON a.slot_id = s.id 
            JOIN users d_u ON a.doctor_id = d_u.id
            WHERE a.status = 'scheduled' 
              AND s.slot_date = CURDATE() + INTERVAL 1 DAY
              AND HOUR(s.start_time) = HOUR(CURTIME())
        `);

        for (const apt of upcoming) {
            const mailOptions = {
                from: process.env.EMAIL_USER || 'dummy@gmail.com',
                to: apt.patient_email,
                subject: 'Reminder: Upcoming Appointment Tomorrow - CareConnect',
                text: `Hello ${apt.name},\n\nThis is a reminder that you have an appointment with ${apt.doc_name} tomorrow at ${apt.start_time}.\n\nThank you, CareConnect.`
            };
            transporter.sendMail(mailOptions, (error, info) => {
                if (error) console.error("Reminder Email error:", error);
                else console.log(`Reminder sent to ${apt.patient_email}`);
            });
        }
    } catch (err) {
        console.error("Cron Job Error:", err);
    }
});

// Middleware to authenticate JWT
const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) return res.status(401).json({ error: 'Access denied. No token provided.' });

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
        if (err) return res.status(403).json({ error: 'Invalid token' });
        req.user = user;
        next();
    });
};

// --- AUTH ROUTES ---

// POST /auth/register
app.post('/api/auth/register', async (req, res) => {
    const { name, email, password, roleName, phone, specialisation } = req.body;
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Check if user exists
        const [existing]: any = await connection.execute('SELECT * FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            await connection.rollback();
            return res.status(400).json({ error: 'Email already registered' });
        }

        // Get Role ID
        const [roles]: any = await connection.execute('SELECT id FROM roles WHERE name = ?', [roleName]);
        if (roles.length === 0) {
            await connection.rollback();
            return res.status(400).json({ error: 'Invalid role' });
        }
        const roleId = roles[0].id;

        // Hash Password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert User
        const [userResult]: any = await connection.execute(
            'INSERT INTO users (name, email, password, role_id) VALUES (?, ?, ?, ?)',
            [name, email, hashedPassword, roleId]
        );
        const newUserId = userResult.insertId;

        // Insert into specific table based on role
        if (roleName === 'patient') {
            await connection.execute('INSERT INTO patients (id, phone) VALUES (?, ?)', [newUserId, phone || null]);
        } else if (roleName === 'doctor') {
            await connection.execute('INSERT INTO doctors (id, specialisation) VALUES (?, ?)', [newUserId, specialisation || null]);
        }

        await connection.commit();
        res.status(201).json({ message: 'User registered successfully!' });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ error: 'Registration failed', details: error });
    } finally {
        connection.release();
    }
});

// POST /auth/login
app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const [users]: any = await pool.execute(`
            SELECT u.*, r.name as role_name 
            FROM users u 
            JOIN roles r ON u.role_id = r.id 
            WHERE u.email = ?
        `, [email]);

        if (users.length === 0) return res.status(400).json({ error: 'Invalid credentials' });
        const user = users[0];

        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) return res.status(400).json({ error: 'Invalid credentials' });

        const token = jwt.sign({ id: user.id, role: user.role_name }, JWT_SECRET, { expiresIn: '24h' });
        
        res.json({ 
            token, 
            user: { id: user.id, name: user.name, email: user.email, role: user.role_name } 
        });
    } catch (error) {
        res.status(500).json({ error: 'Login failed' });
    }
});

// --- API ROUTES ---

// GET /doctors
app.get('/api/doctors', async (req, res) => {
    try {
        const [doctors] = await pool.execute(`
            SELECT d.id, u.name, d.specialisation as specialization, d.rating,
                   dep.name as department
            FROM doctors d
            JOIN users u ON d.id = u.id
            LEFT JOIN departments dep ON d.department_id = dep.id
        `);
        const mapped = (doctors as any[]).map(doc => ({
            ...doc,
            avatar: `https://i.pravatar.cc/150?u=${doc.id}`,
            available: true,
            fee: 150 + (doc.id * 10),
            experience: 5 + (doc.id % 20),
            reviewCount: 120 + (doc.id * 5)
        }));
        res.json({ doctors: mapped });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch doctors' });
    }
});

// GET /departments
app.get('/api/departments', async (req, res) => {
    try {
        const [departments] = await pool.execute(`
            SELECT dep.*, COUNT(d.id) as doctorCount
            FROM departments dep
            LEFT JOIN doctors d ON dep.id = d.department_id
            GROUP BY dep.id
        `);
        res.json({ departments });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch departments' });
    }
});

// GET /appointments/doctor/:doctorId
app.get('/api/appointments/doctor/:doctorId', async (req, res) => {
    try {
        const { doctorId } = req.params;
        const [appointments] = await pool.execute(`
            SELECT 
                a.id, 
                a.status,
                u.name as patientName,
                p.phone as patientPhone,
                DATE_FORMAT(s.slot_date, '%Y-%m-%d') as date,
                TIME_FORMAT(s.start_time, '%H:%i') as time,
                m.notes
            FROM appointments a
            JOIN patients p ON a.patient_id = p.id
            JOIN users u ON p.id = u.id
            JOIN slots s ON a.slot_id = s.id
            LEFT JOIN medical_notes m ON a.id = m.appointment_id
            WHERE a.doctor_id = ?
            ORDER BY s.slot_date ASC, s.start_time ASC
        `, [doctorId]);
        res.json({ appointments });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch doctor appointments' });
    }
});


// GET /slots/:doctorId/:date returns available time slots
app.get('/api/slots/:doctorId/:date', async (req, res) => {
    try {
        const { doctorId, date } = req.params;
        let [slots] = await pool.execute(
            'SELECT * FROM slots WHERE doctor_id = ? AND slot_date = ?',
            [doctorId, date]
        );
        
        if ((slots as any[]).length === 0) {
            // Give 30-min intervals if no slots exist for this doctor on this day
            const baseSlots = ['09:00', '09:30', '10:00', '10:30', '11:00', '14:00', '14:30', '15:00', '15:30', '16:00'];
            for (const time of baseSlots) {
                const hour = parseInt(time.split(':')[0]);
                const minute = parseInt(time.split(':')[1]);
                const endMinute = (minute + 30) % 60;
                const endHour = hour + Math.floor((minute + 30) / 60);
                const startStr = `${time}:00`;
                const endStr = `${endHour.toString().padStart(2, '0')}:${endMinute.toString().padStart(2, '0')}:00`;

                await pool.execute(
                    'INSERT IGNORE INTO slots (doctor_id, slot_date, start_time, end_time, is_booked) VALUES (?, ?, ?, ?, FALSE)',
                    [doctorId, date, startStr, endStr]
                );
            }
            const [newSlots] = await pool.execute(
                'SELECT * FROM slots WHERE doctor_id = ? AND slot_date = ?',
                [doctorId, date]
            );
            slots = newSlots;
        }

        const availableSlots = (slots as any[]).filter(s => !s.is_booked);
        res.json({ slots: availableSlots });
    } catch (error) {
        res.status(500).json({ error: 'Database error fetching slots' });
    }
});

// POST /appointments with conflict check using MySQL transactions
app.post('/api/appointments', async (req, res) => {
    const { patientId, doctorId, slotId } = req.body;
    const connection = await pool.getConnection();
    
    try {
        await connection.beginTransaction();

        // Check if slot is available
        const [slots]: any = await connection.execute(
            'SELECT is_booked FROM slots WHERE id = ? FOR UPDATE',
            [slotId]
        );

        if (slots.length === 0 || slots[0].is_booked) {
            await connection.rollback();
            return res.status(409).json({ error: 'Slot already booked or invalid' });
        }

        // Book slot
        await connection.execute(
            'UPDATE slots SET is_booked = TRUE WHERE id = ?',
            [slotId]
        );

        // Create appointment
        const [result]: any = await connection.execute(
            'INSERT INTO appointments (patient_id, doctor_id, slot_id, status) VALUES (?, ?, ?, ?)',
            [patientId, doctorId, slotId, 'scheduled']
        );

        await connection.commit();

        // Nodemailer: Send confirmation asynchronously (non-blocking)
        try {
            const [patient]: any = await pool.execute('SELECT email, name FROM users WHERE id = ?', [patientId]);
            if (patient.length > 0) {
                const mailOptions = {
                    from: process.env.EMAIL_USER || 'dummy@gmail.com',
                    to: patient[0].email,
                    subject: 'Appointment Booked Successfully - CareConnect',
                    text: `Hello ${patient[0].name},\n\Your appointment has been successfully booked.`
                };
                transporter.sendMail(mailOptions, (error, info) => {
                    if (error) console.error("Email error:", error);
                });
            }
        } catch (emailErr) {
            console.error("Could not fetch user for email", emailErr);
        }

        res.status(201).json({ message: 'Appointment booked successfully', appointmentId: result.insertId });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ error: 'Failed to book appointment' });
    } finally {
        connection.release();
    }
});

// PUT /reschedule validates new slot availability before update
app.put('/api/appointments/:id/reschedule', async (req, res) => {
    const { id } = req.params;
    const { newSlotId } = req.body;
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Get current appointment details
        const [appointments]: any = await connection.execute(
            'SELECT * FROM appointments WHERE id = ?',
            [id]
        );

        if (appointments.length === 0) {
            await connection.rollback();
            return res.status(404).json({ error: 'Appointment not found' });
        }

        const oldSlotId = appointments[0].slot_id;

        // Check if new slot is available
        const [newSlots]: any = await connection.execute(
            'SELECT is_booked FROM slots WHERE id = ? FOR UPDATE',
            [newSlotId]
        );

        if (newSlots.length === 0 || newSlots[0].is_booked) {
            await connection.rollback();
            return res.status(409).json({ error: 'New slot already booked or invalid' });
        }

        // Free old slot
        await connection.execute('UPDATE slots SET is_booked = FALSE WHERE id = ?', [oldSlotId]);

        // Book new slot
        await connection.execute('UPDATE slots SET is_booked = TRUE WHERE id = ?', [newSlotId]);

        // Update appointment
        await connection.execute(
            'UPDATE appointments SET slot_id = ?, status = ? WHERE id = ?',
            [newSlotId, 'rescheduled', id]
        );

        await connection.commit();
        res.json({ message: 'Appointment rescheduled successfully' });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ error: 'Failed to reschedule appointment' });
    } finally {
        connection.release();
    }
});

// GET /appointments/patient/:patientId to get patient's appointments
app.get('/api/appointments/patient/:patientId', async (req, res) => {
    try {
        const { patientId } = req.params;
        const [appointments] = await pool.execute(`
            SELECT 
                a.id, 
                a.status,
                u.name as doctorName,
                d.specialisation as specialization,
                DATE_FORMAT(s.slot_date, '%Y-%m-%d') as date,
                TIME_FORMAT(s.start_time, '%H:%i') as time,
                m.notes
            FROM appointments a
            JOIN doctors d ON a.doctor_id = d.id
            JOIN users u ON d.id = u.id
            JOIN slots s ON a.slot_id = s.id
            LEFT JOIN medical_notes m ON a.id = m.appointment_id
            WHERE a.patient_id = ?
            ORDER BY s.slot_date DESC, s.start_time DESC
        `, [patientId]);
        res.json({ appointments });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch appointments' });
    }
});

// PUT /appointments/:id/cancel
app.put('/api/appointments/:id/cancel', async (req, res) => {
    const { id } = req.params;
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [appointments]: any = await connection.execute(
            'SELECT * FROM appointments WHERE id = ?',
            [id]
        );

        if (appointments.length === 0) {
            await connection.rollback();
            return res.status(404).json({ error: 'Appointment not found' });
        }

        const slotId = appointments[0].slot_id;

        // Free slot
        await connection.execute('UPDATE slots SET is_booked = FALSE WHERE id = ?', [slotId]);

        // Cancel appointment
        await connection.execute('UPDATE appointments SET status = ? WHERE id = ?', ['cancelled', id]);

        await connection.commit();
        res.json({ message: 'Appointment cancelled successfully' });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ error: 'Failed to cancel appointment' });
    } finally {
        connection.release();
    }
});

// PUT /appointments/:id/status
app.put('/api/appointments/:id/status', async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body; // e.g. 'completed'
        await pool.execute('UPDATE appointments SET status = ? WHERE id = ?', [status, id]);
        res.json({ message: 'Appointment status updated successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update status' });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

// --- ADMIN APIs ---
app.get('/api/admin/stats', async (req, res) => {
    try {
        const [[{ total_doctors }]] = await pool.execute('SELECT COUNT(*) as total_doctors FROM doctors') as any;
        const [[{ total_departments }]] = await pool.execute('SELECT COUNT(*) as total_departments FROM departments') as any;
        const [[{ total_appointments }]] = await pool.execute('SELECT COUNT(*) as total_appointments FROM appointments') as any;

        res.json({
            total_doctors,
            total_departments,
            total_appointments,
            completion_rate: "82%" // Mocked rate or calculate via specific status later
        });
    } catch (error) {
        console.error("Stats Error:", error);
        res.status(500).json({ error: "Failed to fetch stats" });
    }
});

app.get('/api/admin/appointments', async (req, res) => {
    try {
        const [appointments] = await pool.execute(`
            SELECT a.id, a.appointment_date as date, a.status, s.start_time as time,
                   p.name as patientName, d.name as doctorName, d.specialization
            FROM appointments a
            JOIN slots s ON a.slot_id = s.id
            JOIN patients p ON a.patient_id = p.id
            JOIN doctors d ON a.doctor_id = d.id
            ORDER BY a.appointment_date DESC, s.start_time DESC
        `);
        res.json({ appointments });
    } catch (error) {
        console.error("Appointments Error:", error);
        res.status(500).json({ error: "Failed to fetch appointments" });
    }
});


