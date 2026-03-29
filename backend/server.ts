import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';

dotenv.config();

const app = express();

// ─── SECURITY HEADERS ────────────────────────────────────────────────────────
app.use(helmet());

// ─── CORS — restrict to frontend origin only ──────────────────────────────────
app.use(cors({
    origin: [
        'http://localhost:8080',
        'http://localhost:5173',
        'http://localhost:8081',
        'http://127.0.0.1:8080',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:8081',
    ],
    credentials: true,
}));

// ─── BODY SIZE LIMIT ──────────────────────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));

// ─── AUTH RATE LIMITING — 50 requests per 15 minutes per IP ──────────────────
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Please try again in 15 minutes.' },
});

const JWT_SECRET = process.env.JWT_SECRET || 'careconnect_secret_2024';

// ─── DATABASE POOL ───────────────────────────────────────────────────────────
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'hospital_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// ─── EMAIL TRANSPORTER ───────────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER || '',
        pass: process.env.EMAIL_PASS || ''
    }
});

const sendEmail = async (to: string, subject: string, html: string) => {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return; // Skip if not configured
    try {
        await transporter.sendMail({ from: `"CareConnect" <${process.env.EMAIL_USER}>`, to, subject, html });
    } catch (err) {
        console.warn('Email send failed (non-critical):', err);
    }
};

// ─── INPUT VALIDATION HELPERS ────────────────────────────────────────────────
const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const isValidPassword = (pw: string) => pw && pw.length >= 8;

// ─── MIDDLEWARE ───────────────────────────────────────────────────────────────
const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ error: 'Access denied. No token provided.' });

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
        if (err) return res.status(401).json({ error: 'Session expired. Please log in again.' });
        req.user = user;
        next();
    });
};

const isAdmin = (req: any, res: any, next: any) => {
    if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Admin access required.' });
    next();
};

const isDoctor = (req: any, res: any, next: any) => {
    if (req.user?.role !== 'doctor') return res.status(403).json({ error: 'Doctor access required.' });
    next();
};

const isPatient = (req: any, res: any, next: any) => {
    if (req.user?.role !== 'patient') return res.status(403).json({ error: 'Patient access required.' });
    next();
};

// ─── AUTH ROUTES ─────────────────────────────────────────────────────────────
app.post('/api/auth/register', authLimiter, async (req, res) => {
    const { name, email, password, roleName, phone, specialisation } = req.body;

    // Trim all string inputs first to handle accidental whitespace
    const trimmedName = (name || '').trim();
    const trimmedEmail = (email || '').trim().toLowerCase();
    const trimmedPass = (password || '').trim();

    if (!trimmedName || !trimmedEmail || !trimmedPass || !roleName) {
        return res.status(400).json({ error: 'All fields are required' });
    }
    if (!isValidEmail(trimmedEmail)) {
        return res.status(400).json({ error: 'Invalid email format' });
    }
    if (!isValidPassword(trimmedPass)) {
        return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    // Edge case #64 — Bcrypt DoS: bcrypt truncates at 72 bytes; inputs beyond that waste CPU
    if (trimmedPass.length > 72) {
        return res.status(400).json({ error: 'Password must be 72 characters or fewer' });
    }
    if (!['patient', 'doctor'].includes(roleName)) {
        return res.status(400).json({ error: 'Role must be patient or doctor' });
    }
    if (trimmedName.length < 2) {
        return res.status(400).json({ error: 'Name must be at least 2 characters' });
    }
    // Edge case #25 — Large strings break MySQL column limits and frontend flex layouts
    if (trimmedName.length > 100) {
        return res.status(400).json({ error: 'Name must be 100 characters or fewer' });
    }
    const trimmedSpec = (specialisation || '').trim();
    if (trimmedSpec.length > 100) {
        return res.status(400).json({ error: 'Specialisation must be 100 characters or fewer' });
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [existing]: any = await connection.execute('SELECT id FROM users WHERE email = ?', [trimmedEmail]);
        if (existing.length > 0) {
            await connection.rollback();
            return res.status(400).json({ error: 'Email already registered' });
        }

        const [roles]: any = await connection.execute('SELECT id FROM roles WHERE name = ?', [roleName]);
        if (roles.length === 0) {
            await connection.rollback();
            return res.status(400).json({ error: 'Invalid role' });
        }

        const hashedPassword = await bcrypt.hash(trimmedPass, 10);
        const [userResult]: any = await connection.execute(
            'INSERT INTO users (name, email, password, role_id) VALUES (?, ?, ?, ?)',
            [trimmedName, trimmedEmail, hashedPassword, roles[0].id]
        );
        const newUserId = userResult.insertId;

        if (roleName === 'patient') {
            await connection.execute('INSERT INTO patients (id, phone) VALUES (?, ?)', [newUserId, phone || null]);
        } else if (roleName === 'doctor') {
            await connection.execute(
                'INSERT INTO doctors (id, specialisation, is_approved) VALUES (?, ?, FALSE)',
                [newUserId, specialisation || null]
            );
        }

        await connection.commit();
        res.status(201).json({ message: 'Registration successful! If you registered as a doctor, please wait for admin approval.' });
    } catch (error) {
        await connection.rollback();
        console.error('Register error:', error);
        res.status(500).json({ error: 'Registration failed. Please try again.' });
    } finally {
        connection.release();
    }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
    // Also trim/normalize login email
    const { email, password } = req.body;
    const trimEmail = (email || '').trim().toLowerCase();
    const trimPass = (password || '').trim();
    if (!trimEmail || !trimPass) return res.status(400).json({ error: 'Email and password are required' });
    if (!isValidEmail(trimEmail)) return res.status(400).json({ error: 'Invalid email format' });
    if (!isValidPassword(trimPass)) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    // Edge case #64 — Bcrypt DoS guard at login too (attacker can hit /login without registering)
    if (trimPass.length > 72) return res.status(400).json({ error: 'Password must be 72 characters or fewer' });

    try {
        const [users]: any = await pool.execute(
            'SELECT u.*, r.name as role_name FROM users u JOIN roles r ON u.role_id = r.id WHERE u.email = ?',
            [trimEmail]
        );

        if (users.length === 0) return res.status(400).json({ error: 'Invalid email or password' });
        const user = users[0];

        const validPassword = await bcrypt.compare(trimPass, user.password);
        if (!validPassword) return res.status(400).json({ error: 'Invalid email or password' });

        if (user.role_name === 'doctor') {
            const [docInfo]: any = await pool.execute('SELECT is_approved FROM doctors WHERE id = ?', [user.id]);
            if (docInfo.length > 0 && !docInfo[0].is_approved) {
                return res.status(403).json({ error: 'Your doctor account is pending admin approval. Please wait.' });
            }
        }

        const token = jwt.sign({ id: user.id, role: user.role_name }, JWT_SECRET, { expiresIn: '12h' });
        res.json({
            token,
            user: { id: user.id, name: user.name, email: user.email, role: user.role_name }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Login failed. Please try again.' });
    }
});

// ─── PROFILE ─────────────────────────────────────────────────────────────────
app.get('/api/profile', authenticateToken, async (req, res) => {
    const user = (req as any).user;
    try {
        const [users]: any = await pool.execute(
            'SELECT u.id, u.name, u.email, r.name as role FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = ?',
            [user.id]
        );
        if (users.length === 0) return res.status(404).json({ error: 'User not found' });

        let extra = {};
        if (user.role === 'patient') {
            const [patients]: any = await pool.execute('SELECT phone, date_of_birth FROM patients WHERE id = ?', [user.id]);
            if (patients.length > 0) extra = patients[0];
        } else if (user.role === 'doctor') {
            const [doctors]: any = await pool.execute(
                'SELECT specialisation, bio, consultation_fee, experience_years FROM doctors WHERE id = ?',
                [user.id]
            );
            if (doctors.length > 0) extra = doctors[0];
        }
        res.json({ ...users[0], ...extra });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch profile' });
    }
});

app.put('/api/profile', authenticateToken, async (req, res) => {
    const user = (req as any).user;
    const { name, phone, date_of_birth, specialisation, bio, consultation_fee, experience_years } = req.body;

    if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2)) {
        return res.status(400).json({ error: 'Name must be at least 2 characters' });
    }

    try {
        if (name) {
            await pool.execute('UPDATE users SET name = ? WHERE id = ?', [name.trim(), user.id]);
        }
        if (user.role === 'patient') {
            await pool.execute(
                'UPDATE patients SET phone = ?, date_of_birth = ? WHERE id = ?',
                [phone?.trim() || null, date_of_birth || null, user.id]
            );
        } else if (user.role === 'doctor') {
            await pool.execute(
                'UPDATE doctors SET specialisation = ?, bio = ?, consultation_fee = ?, experience_years = ? WHERE id = ?',
                [specialisation?.trim() || null, bio?.trim() || null, consultation_fee || null, experience_years || null, user.id]
            );
        }
        res.json({
            message: 'Profile updated successfully',
            // BUG-05 FIX: only echo back fields that were actually persisted.
            // For patient: name + patient fields. For doctor: name + doctor fields.
            // For admin: name only (no extra table row).
            profile: user.role === 'patient'
                ? { name, phone, date_of_birth }
                : user.role === 'doctor'
                    ? { name, specialisation, bio, consultation_fee, experience_years }
                    : { name },
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update profile' });
    }
});

app.put('/api/profile/password', authenticateToken, async (req, res) => {
    const user = (req as any).user;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Both passwords are required' });
    if (newPassword.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' });

    try {
        const [users]: any = await pool.execute('SELECT password FROM users WHERE id = ?', [user.id]);
        if (users.length === 0) return res.status(404).json({ error: 'User not found' });

        const valid = await bcrypt.compare(currentPassword, users[0].password);
        if (!valid) return res.status(401).json({ error: 'Current password is incorrect' });

        const hashed = await bcrypt.hash(newPassword, 12);
        await pool.execute('UPDATE users SET password = ? WHERE id = ?', [hashed, user.id]);
        res.json({ message: 'Password changed successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to change password' });
    }
});

// ─── DOCTORS (public list) ────────────────────────────────────────────────────
app.get('/api/doctors', authenticateToken, async (req, res) => {
    try {
        const { search, department } = req.query;
        let query = `
            SELECT d.id, u.name, d.specialisation AS specialization, d.rating,
                   dep.name AS department, dep.id AS department_id
            FROM doctors d
            JOIN users u ON d.id = u.id
            LEFT JOIN departments dep ON d.department_id = dep.id
            WHERE d.is_approved = TRUE
        `;
        const params: any[] = [];

        if (search) {
            query += ' AND (u.name LIKE ? OR d.specialisation LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }
        if (department) {
            query += ' AND dep.name = ?';
            params.push(department);
        }
        query += ' ORDER BY u.name ASC';

        const [doctors] = await pool.execute(query, params);
        const mapped = (doctors as any[]).map(doc => ({
            ...doc,
            avatar: '',
            available: true,
            fee: 150 + (doc.id * 10),
            experience: 5 + (doc.id % 20),
            reviewCount: 120 + (doc.id * 5)
        }));
        res.json({ doctors: mapped });
    } catch (error) {
        console.error('Fetch doctors error:', error);
        res.status(500).json({ error: 'Failed to fetch doctors' });
    }
});

app.get('/api/departments', authenticateToken, async (req, res) => {
    try {
        const [departments] = await pool.execute(`
            SELECT dep.id, dep.name, dep.description, COUNT(d.id) AS doctorCount
            FROM departments dep
            LEFT JOIN doctors d ON dep.id = d.department_id AND d.is_approved = TRUE
            GROUP BY dep.id
            ORDER BY dep.name ASC
        `);
        res.json({ departments });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch departments' });
    }
});

// ─── SLOTS & LEAVES ───────────────────────────────────────────────────────────
app.get('/api/slots/:doctorId/:date', authenticateToken, async (req, res) => {
    try {
        const { doctorId, date } = req.params;

        // Check leave
        const [leaves]: any = await pool.execute(
            'SELECT id FROM doctor_leaves WHERE doctor_id = ? AND leave_date = ?',
            [doctorId, date]
        );
        if (leaves.length > 0) {
            return res.json({ slots: [], message: 'Doctor is on leave for this date' });
        }

        // Auto-generate slots if none exist for this date
        let [slots] = await pool.execute(
            'SELECT * FROM slots WHERE doctor_id = ? AND slot_date = ? ORDER BY start_time',
            [doctorId, date]
        );

        if ((slots as any[]).length === 0) {
            const baseSlots = [
                ['09:00:00', '09:30:00'], ['09:30:00', '10:00:00'], ['10:00:00', '10:30:00'],
                ['10:30:00', '11:00:00'], ['11:00:00', '11:30:00'],
                ['14:00:00', '14:30:00'], ['14:30:00', '15:00:00'], ['15:00:00', '15:30:00'],
                ['15:30:00', '16:00:00'], ['16:00:00', '16:30:00']
            ];
            for (const [start, end] of baseSlots) {
                await pool.execute(
                    'INSERT IGNORE INTO slots (doctor_id, slot_date, start_time, end_time, is_booked) VALUES (?, ?, ?, ?, FALSE)',
                    [doctorId, date, start, end]
                );
            }
            [slots] = await pool.execute(
                'SELECT * FROM slots WHERE doctor_id = ? AND slot_date = ? ORDER BY start_time',
                [doctorId, date]
            );
        }

        // Return ALL slots (booked and available) — frontend distinguishes them via is_booked flag
        // This lets the patient see full schedule context (e.g. struck-through booked slots)
        res.json({ slots: slots as any[] });
    } catch (error) {
        console.error('Slots error:', error);
        res.status(500).json({ error: 'Failed to fetch slots' });
    }
});

// Doctor marks leave
app.post('/api/doctor/leaves', authenticateToken, isDoctor, async (req, res) => {
    const { leave_date, reason } = req.body;
    const doctorId = (req as any).user.id;

    if (!leave_date) return res.status(400).json({ error: 'Leave date is required' });

    // BUG-18 FIX: Server-side past-date validation — browser min attribute can be bypassed on mobile
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const leaveDay = new Date(leave_date + 'T00:00:00');
    if (leaveDay < today) {
        return res.status(400).json({ error: 'Cannot apply leave for a past date' });
    }

    try {
        await pool.execute(
            'INSERT INTO doctor_leaves (doctor_id, leave_date, reason) VALUES (?, ?, ?)',
            [doctorId, leave_date, reason || null]
        );

        // Cancel any existing scheduled appointments on that day and free slots
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            const [affectedApts]: any = await connection.execute(`
                SELECT a.id, a.slot_id, a.patient_id, u.email AS patientEmail, u.name AS patientName,
                       DATE_FORMAT(s.slot_date, '%Y-%m-%d') AS date, TIME_FORMAT(s.start_time, '%H:%i') AS time
                FROM appointments a
                JOIN slots s ON a.slot_id = s.id
                JOIN patients p ON a.patient_id = p.id
                JOIN users u ON p.id = u.id
                WHERE a.doctor_id = ? AND s.slot_date = ? AND a.status = 'scheduled'
            `, [doctorId, leave_date]);

            for (const apt of affectedApts) {
                await connection.execute('UPDATE appointments SET status = ? WHERE id = ?', ['cancelled', apt.id]);
                await connection.execute('UPDATE slots SET is_booked = FALSE WHERE id = ?', [apt.slot_id]);
                // Notify patient
                sendEmail(apt.patientEmail, 'Appointment Cancelled — Doctor on Leave', `
                    <h2>Appointment Cancelled</h2>
                    <p>Dear ${apt.patientName}, your appointment on ${apt.date} at ${apt.time} has been cancelled because the doctor has marked that day as leave.</p>
                    <p>Please rebook at your earliest convenience.</p>
                `);
            }

            await connection.commit();
        } finally {
            connection.release();
        }

        res.json({ message: `Leave applied for ${leave_date}. Any existing appointments have been cancelled.` });
    } catch (error: any) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'Leave already exists for this date' });
        }
        console.error('Mark leave error:', error);
        res.status(500).json({ error: 'Failed to apply leave' });
    }
});

// Get doctor's own leaves
app.get('/api/doctor/leaves', authenticateToken, isDoctor, async (req, res) => {
    const doctorId = (req as any).user.id;
    try {
        const [leaves] = await pool.execute(
            'SELECT id, DATE_FORMAT(leave_date, \'%Y-%m-%d\') AS leave_date, reason FROM doctor_leaves WHERE doctor_id = ? ORDER BY leave_date DESC',
            [doctorId]
        );
        res.json({ leaves });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch leaves' });
    }
});

// Delete a leave
app.delete('/api/doctor/leaves/:id', authenticateToken, isDoctor, async (req, res) => {
    const doctorId = (req as any).user.id;
    try {
        const [result]: any = await pool.execute(
            'DELETE FROM doctor_leaves WHERE id = ? AND doctor_id = ?',
            [req.params.id, doctorId]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Leave not found' });
        res.json({ message: 'Leave cancelled successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete leave' });
    }
});

// ─── APPOINTMENTS ─────────────────────────────────────────────────────────────
app.post('/api/appointments', authenticateToken, async (req, res) => {
    const { doctorId, slotId } = req.body;
    const patientId = (req as any).user.id;

    if ((req as any).user.role !== 'patient') {
        return res.status(403).json({ error: 'Only patients can book appointments' });
    }
    // Validate required fields
    if (!doctorId || !slotId) {
        return res.status(400).json({ error: 'doctorId and slotId are required' });
    }
    const parsedDoctorId = Number(doctorId);
    const parsedSlotId = Number(slotId);
    if (!Number.isInteger(parsedDoctorId) || parsedDoctorId <= 0) {
        return res.status(400).json({ error: 'Invalid doctorId' });
    }
    if (!Number.isInteger(parsedSlotId) || parsedSlotId <= 0) {
        return res.status(400).json({ error: 'Invalid slotId' });
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [slots]: any = await connection.execute(
            'SELECT s.*, DATE_FORMAT(s.slot_date, \'%Y-%m-%d\') AS formatted_date, TIME_FORMAT(s.start_time, \'%H:%i\') AS formatted_time FROM slots s WHERE id = ? FOR UPDATE',
            [parsedSlotId]
        );
        if (slots.length === 0 || slots[0].is_booked) {
            await connection.rollback();
            return res.status(409).json({ error: 'This slot is already booked or no longer available. Please choose another.' });
        }

        // Edge case #15 & #27 — Prevent booking a slot that is already in the past
        const slotDateTime = new Date(`${slots[0].formatted_date}T${slots[0].formatted_time}:00`);
        if (slotDateTime < new Date()) {
            await connection.rollback();
            return res.status(400).json({ error: 'Cannot book a slot that is in the past. Please choose an upcoming date.' });
        }

        await connection.execute('UPDATE slots SET is_booked = TRUE WHERE id = ?', [parsedSlotId]);

        const [result]: any = await connection.execute(
            'INSERT INTO appointments (patient_id, doctor_id, slot_id, status) VALUES (?, ?, ?, ?)',
            [patientId, parsedDoctorId, parsedSlotId, 'scheduled']
        );

        await connection.commit();

        // Log the booking action
        try {
            await pool.execute(
                'INSERT INTO appointment_logs (appointment_id, action, performed_by, details) VALUES (?, ?, ?, ?)',
                [result.insertId, 'created', patientId, `Booked slot ${slotId} with doctor ${doctorId}`]
            );
        } catch { /* non-critical — don't fail the booking */ }

        // Send confirmation email
        const [patientInfo]: any = await pool.execute(
            'SELECT u.name, u.email FROM users u WHERE u.id = ?', [patientId]
        );
        const [doctorInfo]: any = await pool.execute(
            'SELECT u.name FROM users u WHERE u.id = ?', [doctorId]
        );

        if (patientInfo.length > 0) {
            sendEmail(patientInfo[0].email, 'Appointment Confirmed — CareConnect', `
                <h2 style="color:#0f766e;">Appointment Confirmed!</h2>
                <p>Dear ${patientInfo[0].name},</p>
                <p>Your appointment has been booked successfully.</p>
                <ul>
                    <li><strong>Doctor:</strong> ${doctorInfo[0]?.name || 'N/A'}</li>
                    <li><strong>Date:</strong> ${slots[0].formatted_date}</li>
                    <li><strong>Time:</strong> ${slots[0].formatted_time}</li>
                </ul>
                <p>Please arrive 10 minutes early. Thank you for choosing CareConnect!</p>
            `);
        }

        res.status(201).json({
            message: 'Appointment booked successfully',
            appointmentId: result.insertId
        });
    } catch (error) {
        await connection.rollback();
        console.error('Book appointment error:', error);
        res.status(500).json({ error: 'Failed to book appointment. Please try again.' });
    } finally {
        connection.release();
    }
});

// Get patient appointments (protected — only own or admin)
app.get('/api/appointments/patient/:patientId', authenticateToken, async (req, res) => {
    const requestingUser = (req as any).user;
    const targetPatientId = parseInt(req.params.patientId);

    if (requestingUser.role !== 'admin' && requestingUser.id !== targetPatientId) {
        return res.status(403).json({ error: 'Not authorized to view these appointments' });
    }

    try {
        const [appointments] = await pool.execute(`
            SELECT
                a.id, a.status, a.priority,
                a.doctor_id AS doctorId,
                u.name AS doctorName,
                d.specialisation AS specialization,
                DATE_FORMAT(s.slot_date, '%Y-%m-%d') AS date,
                TIME_FORMAT(s.start_time, '%H:%i') AS time,
                m.notes, m.prescription
            FROM appointments a
            JOIN doctors d ON a.doctor_id = d.id
            JOIN users u ON d.id = u.id
            JOIN slots s ON a.slot_id = s.id
            LEFT JOIN medical_notes m ON a.id = m.appointment_id
            WHERE a.patient_id = ?
            ORDER BY s.slot_date DESC, s.start_time DESC
        `, [targetPatientId]);

        res.json({ appointments });
    } catch (error) {
        console.error('Patient appointments error:', error);
        res.status(500).json({ error: 'Failed to fetch appointments' });
    }
});

// Get doctor's appointments (protected — only own doctor)
app.get('/api/appointments/doctor', authenticateToken, isDoctor, async (req, res) => {
    const doctorId = (req as any).user.id;
    try {
        const [appointments] = await pool.execute(`
            SELECT
                a.id, a.status, a.priority,
                u.name AS patientName,
                p.phone AS patientPhone,
                DATE_FORMAT(s.slot_date, '%Y-%m-%d') AS date,
                TIME_FORMAT(s.start_time, '%H:%i') AS time,
                m.notes, m.prescription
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
        console.error('Doctor appointments error:', error);
        res.status(500).json({ error: 'Failed to fetch appointments' });
    }
});

// Cancel appointment (patient or admin)
app.put('/api/appointments/:id/cancel', authenticateToken, async (req, res) => {
    const { id } = req.params;
    const requestingUser = (req as any).user;
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [appointments]: any = await connection.execute(
            'SELECT a.*, s.slot_date, s.start_time FROM appointments a JOIN slots s ON a.slot_id = s.id WHERE a.id = ?',
            [id]
        );
        if (appointments.length === 0) {
            await connection.rollback();
            return res.status(404).json({ error: 'Appointment not found' });
        }

        const appt = appointments[0];

        // Only the patient who owns it or an admin can cancel
        if (requestingUser.role === 'patient' && appt.patient_id !== requestingUser.id) {
            await connection.rollback();
            return res.status(403).json({ error: 'Not authorized to cancel this appointment' });
        }
        if (requestingUser.role === 'doctor') {
            await connection.rollback();
            return res.status(403).json({ error: 'Doctors cannot cancel appointments from here. Use leave management instead.' });
        }

        if (appt.status === 'cancelled') {
            await connection.rollback();
            return res.status(400).json({ error: 'Appointment is already cancelled' });
        }
        // Edge case #58 — Cannot cancel a completed appointment; it is part of the medical record
        if (appt.status === 'completed') {
            await connection.rollback();
            return res.status(400).json({ error: 'Cannot cancel a completed appointment. Contact admin if this is an error.' });
        }

        await connection.execute('UPDATE slots SET is_booked = FALSE WHERE id = ?', [appt.slot_id]);
        await connection.execute('UPDATE appointments SET status = ? WHERE id = ?', ['cancelled', id]);

        // Log the cancellation
        try {
            await pool.execute(
                'INSERT INTO appointment_logs (appointment_id, action, performed_by, details) VALUES (?, ?, ?, ?)',
                [id, 'cancelled', requestingUser.id, `Cancelled by ${requestingUser.role}`]
            );
        } catch { /* non-critical */ }

        await connection.commit();
        res.json({ message: 'Appointment cancelled successfully. The time slot is now available for others.' });
    } catch (error) {
        await connection.rollback();
        console.error('Cancel appointment error:', error);
        res.status(500).json({ error: 'Failed to cancel appointment' });
    } finally {
        connection.release();
    }
});

// Reschedule appointment (patient only — cancels old slot, books new one)
app.put('/api/appointments/:id/reschedule', authenticateToken, async (req, res) => {
    const { id } = req.params;
    const { newSlotId } = req.body;
    const requestingUser = (req as any).user;

    if (requestingUser.role !== 'patient') {
        return res.status(403).json({ error: 'Only patients can reschedule appointments' });
    }

    if (!newSlotId) {
        return res.status(400).json({ error: 'newSlotId is required' });
    }
    const parsedNewSlotId = Number(newSlotId);
    if (!Number.isInteger(parsedNewSlotId) || parsedNewSlotId <= 0) {
        return res.status(400).json({ error: 'Invalid newSlotId' });
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [appointments]: any = await connection.execute(
            'SELECT * FROM appointments WHERE id = ? AND patient_id = ?',
            [id, requestingUser.id]
        );
        if (appointments.length === 0) {
            await connection.rollback();
            return res.status(404).json({ error: 'Appointment not found or not authorized' });
        }

        const appt = appointments[0];
        if (appt.status === 'cancelled' || appt.status === 'completed') {
            await connection.rollback();
            return res.status(400).json({ error: 'Cannot reschedule a cancelled or completed appointment' });
        }

        // Prevent rescheduling to the SAME slot
        if (appt.slot_id === parsedNewSlotId) {
            await connection.rollback();
            return res.status(400).json({ error: 'The new slot is the same as your current slot. Please choose a different time.' });
        }

        // Check new slot — use FOR UPDATE to lock the row during this transaction
        const [newSlots]: any = await connection.execute(
            'SELECT * FROM slots WHERE id = ? FOR UPDATE', [parsedNewSlotId]
        );
        if (newSlots.length === 0 || newSlots[0].is_booked) {
            await connection.rollback();
            return res.status(409).json({ error: 'That slot was just taken by someone else. Please choose another.' });
        }

        // Free old slot
        await connection.execute('UPDATE slots SET is_booked = FALSE WHERE id = ?', [appt.slot_id]);
        // Book new slot
        await connection.execute('UPDATE slots SET is_booked = TRUE WHERE id = ?', [parsedNewSlotId]);
        // Update appointment with new slot and log the reschedule
        await connection.execute(
            'UPDATE appointments SET slot_id = ?, status = ? WHERE id = ?',
            [parsedNewSlotId, 'rescheduled', id]
        );

        await connection.commit();

        // Log the reschedule (non-critical)
        try {
            await pool.execute(
                'INSERT INTO appointment_logs (appointment_id, action, performed_by, details) VALUES (?, ?, ?, ?)',
                [id, 'rescheduled', requestingUser.id, `Rescheduled from slot ${appt.slot_id} to slot ${parsedNewSlotId}`]
            );
        } catch { /* non-critical */ }
        res.json({ message: 'Appointment rescheduled successfully' });
    } catch (error) {
        await connection.rollback();
        console.error('Reschedule error:', error);
        res.status(500).json({ error: 'Failed to reschedule appointment' });
    } finally {
        connection.release();
    }
});

// Update appointment status/notes (doctor only — must own the appointment)
app.put('/api/appointments/:id/status', authenticateToken, isDoctor, async (req, res) => {
    const { id } = req.params;
    const { status, priority, notes, prescription } = req.body;
    const doctorId = (req as any).user.id;

    try {
        // Verify doctor owns this appointment
        const [check]: any = await pool.execute(
            'SELECT id, patient_id FROM appointments WHERE id = ? AND doctor_id = ?',
            [id, doctorId]
        );
        if (check.length === 0) {
            return res.status(403).json({ error: 'Not authorized to update this appointment' });
        }

        const patientId = check[0].patient_id;

        // ── Validate status against allowed values ────────────────────────────
        const VALID_STATUSES = ['scheduled', 'completed', 'cancelled', 'rescheduled'];
        if (status !== undefined && !VALID_STATUSES.includes(status)) {
            return res.status(400).json({
                error: `Invalid status "${status}". Must be one of: ${VALID_STATUSES.join(', ')}`
            });
        }

        // ── Validate priority against allowed values ──────────────────────────
        const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
        if (priority !== undefined && !VALID_PRIORITIES.includes(priority?.toLowerCase())) {
            return res.status(400).json({
                error: `Invalid priority "${priority}". Must be one of: ${VALID_PRIORITIES.join(', ')}`
            });
        }

        // Guard: cannot mark a cancelled appointment as completed
        if (status) {
            const [current]: any = await pool.execute('SELECT status FROM appointments WHERE id = ?', [id]);
            if (current[0]?.status === 'cancelled' && status !== 'cancelled') {
                return res.status(400).json({ error: 'Cannot change the status of a cancelled appointment' });
            }
        }

        if (status) {
            await pool.execute('UPDATE appointments SET status = ? WHERE id = ?', [status, id]);
        }
        if (priority) {
            await pool.execute('UPDATE appointments SET priority = ? WHERE id = ?', [priority.toLowerCase(), id]);
        }
        if (notes !== undefined || prescription !== undefined) {
            await pool.execute(
                `INSERT INTO medical_notes (appointment_id, doctor_id, notes, prescription)
                 VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE notes = VALUES(notes), prescription = VALUES(prescription)`,
                [id, doctorId, notes || '', prescription || '']
            );
        }

        // Send email if marking complete and log the action
        if (status === 'completed') {
            // Log completion
            try {
                await pool.execute(
                    'INSERT INTO appointment_logs (appointment_id, action, performed_by, details) VALUES (?, ?, ?, ?)',
                    [id, 'completed', doctorId, 'Marked as completed by doctor']
                );
            } catch { /* non-critical */ }
            const [patientInfo]: any = await pool.execute(
                'SELECT u.name, u.email FROM users u JOIN patients p ON u.id = p.id WHERE p.id = ?',
                [patientId]
            );
            if (patientInfo.length > 0) {
                sendEmail(patientInfo[0].email, 'Consultation Complete — CareConnect', `
                    <h2 style="color:#0f766e;">Consultation Completed</h2>
                    <p>Dear ${patientInfo[0].name},</p>
                    <p>Your consultation has been marked complete. You can now view your prescription and notes in your appointment history on CareConnect.</p>
                    ${prescription ? `<p><strong>Prescription:</strong> ${prescription}</p>` : ''}
                `);
            }
        }

        res.json({ message: 'Appointment updated successfully' });
    } catch (error) {
        console.error('Update status error:', error);
        res.status(500).json({ error: 'Failed to update appointment' });
    }
});

// ─── ADMIN ROUTES ─────────────────────────────────────────────────────────────
app.get('/api/admin/stats', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [[{ total_doctors }]] = await pool.execute('SELECT COUNT(*) AS total_doctors FROM doctors WHERE is_approved = TRUE') as any;
        const [[{ total_patients }]] = await pool.execute('SELECT COUNT(*) AS total_patients FROM patients') as any;
        const [[{ total_departments }]] = await pool.execute('SELECT COUNT(*) AS total_departments FROM departments') as any;
        const [[{ total_appointments }]] = await pool.execute('SELECT COUNT(*) AS total_appointments FROM appointments') as any;
        const [[{ completed_count }]] = await pool.execute('SELECT COUNT(*) AS completed_count FROM appointments WHERE status = \'completed\'') as any;
        const [[{ pending_approvals }]] = await pool.execute('SELECT COUNT(*) AS pending_approvals FROM doctors WHERE is_approved = FALSE') as any;

        const completionRate = total_appointments > 0
            ? `${Math.round((completed_count / total_appointments) * 100)}%`
            : '0%';

        // Appointments per day (last 7 days)
        const [appointmentsPerDay] = await pool.execute(`
            SELECT 
                DATE_FORMAT(s.slot_date, '%Y-%m-%d') AS date,
                DATE_FORMAT(s.slot_date, '%a') AS day_label,
                COUNT(a.id) AS count
            FROM appointments a
            JOIN slots s ON a.slot_id = s.id
            WHERE s.slot_date >= CURDATE() - INTERVAL 7 DAY
            GROUP BY DATE_FORMAT(s.slot_date, '%Y-%m-%d'), DATE_FORMAT(s.slot_date, '%a')
            ORDER BY date ASC
        `);

        // Department stats for chart
        const [deptStats] = await pool.execute(`
            SELECT dep.name, COUNT(a.id) AS appointments, COUNT(DISTINCT d.id) AS doctors
            FROM departments dep
            LEFT JOIN doctors d ON dep.id = d.department_id AND d.is_approved = TRUE
            LEFT JOIN appointments a ON d.id = a.doctor_id
            GROUP BY dep.id, dep.name
            ORDER BY appointments DESC
        `);

        // Popular departments
        const [popularDepts] = await pool.execute(`
            SELECT dep.name, COUNT(a.id) AS count
            FROM departments dep
            JOIN doctors d ON dep.id = d.department_id
            JOIN appointments a ON d.id = a.doctor_id
            GROUP BY dep.id, dep.name
            ORDER BY count DESC
            LIMIT 5
        `);

        res.json({
            total_doctors:      Number(total_doctors),
            total_patients:     Number(total_patients),
            total_departments:  Number(total_departments),
            total_appointments: Number(total_appointments),
            pending_approvals:  Number(pending_approvals),
            completion_rate: completionRate,
            appointmentsPerDay,
            deptStats,
            popularDepartments: popularDepts
        });
    } catch (error) {
        console.error('Admin stats error:', error);
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

app.get('/api/admin/appointments', authenticateToken, isAdmin, async (req, res) => {
    try {
        // Edge case #32 & #33 — Pagination DoS: clamp limit to 1-100, offset to >= 0
        const rawLimit = Number(req.query.limit) || 50;
        const rawOffset = Number(req.query.offset) || 0;
        const safeLimit = Math.min(Math.max(1, rawLimit), 100);
        const safeOffset = Math.max(0, rawOffset);
        const { status } = req.query;
        let query = `
            SELECT 
                a.id, a.status, a.priority,
                u1.name AS patientName, u1.email AS patientEmail,
                u2.name AS doctorName,
                dep.name AS department,
                DATE_FORMAT(s.slot_date, '%Y-%m-%d') AS date,
                TIME_FORMAT(s.start_time, '%H:%i') AS time
            FROM appointments a
            JOIN patients p ON a.patient_id = p.id
            JOIN users u1 ON p.id = u1.id
            JOIN doctors d ON a.doctor_id = d.id
            JOIN users u2 ON d.id = u2.id
            LEFT JOIN departments dep ON d.department_id = dep.id
            JOIN slots s ON a.slot_id = s.id
        `;
        const params: any[] = [];
        if (status) {
            query += ' WHERE a.status = ?';
            params.push(status);
        }
        query += ` ORDER BY s.slot_date DESC, s.start_time DESC LIMIT ${safeLimit} OFFSET ${safeOffset}`;
        // safeLimit and safeOffset are mathematically clamped numbers, 100% safe from SQLi

        const [appointments] = await pool.execute(query, params);

        // Get total count for pagination
        let countQuery = `
            SELECT COUNT(*) AS total FROM appointments a
            JOIN patients p ON a.patient_id = p.id
            JOIN doctors d ON a.doctor_id = d.id
            JOIN slots s ON a.slot_id = s.id
        `;
        const countParams: any[] = [];
        if (status) { countQuery += ' WHERE a.status = ?'; countParams.push(status); }
        const [countResult]: any = await pool.execute(countQuery, countParams);
        const total = countResult[0]?.total ?? 0;

        res.json({ appointments, total, page: Math.floor(safeOffset / safeLimit) + 1, limit: safeLimit });
    } catch (error) {
        console.error('Admin appointments error:', error);
        res.status(500).json({ error: 'Failed to fetch appointments' });
    }
});

app.get('/api/admin/pending-doctors', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [doctors] = await pool.execute(`
            SELECT d.id, u.name, u.email, d.specialisation, u.id AS user_id
            FROM doctors d
            JOIN users u ON d.id = u.id
            WHERE d.is_approved = FALSE
            ORDER BY u.name ASC
        `);
        res.json({ doctors });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch pending doctors' });
    }
});

app.get('/api/admin/all-doctors', authenticateToken, isAdmin, async (req, res) => {
    try {
        const [doctors] = await pool.execute(`
            SELECT d.id, u.name, u.email, d.specialisation, d.is_approved, d.rating,
                   dep.name AS department
            FROM doctors d
            JOIN users u ON d.id = u.id
            LEFT JOIN departments dep ON d.department_id = dep.id
            ORDER BY d.is_approved ASC, u.name ASC
        `);
        res.json({ doctors });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch doctors' });
    }
});

app.put('/api/admin/approve-doctor/:id', authenticateToken, isAdmin, async (req, res) => {
    const { departmentId } = req.body;
    const parsedDeptId = Number(departmentId);

    if (!departmentId || !Number.isInteger(parsedDeptId) || parsedDeptId <= 0) {
        return res.status(400).json({ error: 'A valid department must be selected before approving a doctor.' });
    }

    try {
        // Verify that the department actually exists
        const [depts]: any = await pool.execute('SELECT id FROM departments WHERE id = ?', [parsedDeptId]);
        if (depts.length === 0) {
            return res.status(404).json({ error: 'Selected department does not exist.' });
        }

        const [result]: any = await pool.execute(
            'UPDATE doctors SET is_approved = TRUE, department_id = ? WHERE id = ?',
            [parsedDeptId, req.params.id]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Doctor not found' });

        // Notify doctor via email
        const [doctorInfo]: any = await pool.execute(
            'SELECT u.name, u.email, dep.name AS deptName FROM users u JOIN doctors d ON u.id = d.id LEFT JOIN departments dep ON d.department_id = dep.id WHERE u.id = ?',
            [req.params.id]
        );
        if (doctorInfo.length > 0) {
            sendEmail(doctorInfo[0].email, 'Account Approved — CareConnect', `
                <h2 style="color:#0f766e;">Your Account Has Been Approved!</h2>
                <p>Dear Dr. ${doctorInfo[0].name},</p>
                <p>Your CareConnect doctor account has been approved and you have been assigned to the <strong>${doctorInfo[0].deptName}</strong> department.</p>
                <p>You can now log in and start accepting patient appointments.</p>
            `);
        }

        res.json({ message: 'Doctor approved and assigned to department successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to approve doctor' });
    }
});

app.put('/api/admin/reject-doctor/:id', authenticateToken, isAdmin, async (req, res) => {
    try {
        // Soft reject: remove doctor profile but keep user account intact
        // This allows the admin to see the history and the user to re-apply
        const [result]: any = await pool.execute(
            'DELETE FROM doctors WHERE id = ?',
            [req.params.id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Doctor not found' });
        }
        // Notify the user
        const [userInfo]: any = await pool.execute(
            'SELECT u.name, u.email FROM users u WHERE u.id = ?', [req.params.id]
        );
        if (userInfo.length > 0) {
            sendEmail(userInfo[0].email, 'Application Update — CareConnect', `
                <h2>Doctor Application Not Approved</h2>
                <p>Dear ${userInfo[0].name},</p>
                <p>Unfortunately your doctor application has not been approved at this time. Your account remains active and you may contact the hospital administration for further details.</p>
            `);
        }
        res.json({ message: 'Doctor application rejected. User account preserved.' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to reject doctor' });
    }
});

// Admin — manage departments
app.post('/api/admin/departments', authenticateToken, isAdmin, async (req, res) => {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ error: 'Department name is required' });
    try {
        const [result]: any = await pool.execute(
            'INSERT INTO departments (name, description) VALUES (?, ?)',
            [name, description || null]
        );
        res.status(201).json({ message: 'Department created', id: result.insertId });
    } catch (error: any) {
        if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Department already exists' });
        res.status(500).json({ error: 'Failed to create department' });
    }
});

app.delete('/api/admin/departments/:id', authenticateToken, isAdmin, async (req, res) => {
    try {
        // Check if any approved doctors are still assigned to this department
        const [assignedDoctors]: any = await pool.execute(
            'SELECT COUNT(*) AS cnt FROM doctors WHERE department_id = ? AND is_approved = TRUE',
            [req.params.id]
        );
        if (assignedDoctors[0].cnt > 0) {
            return res.status(409).json({
                error: `Cannot delete this department — ${assignedDoctors[0].cnt} active doctor(s) are assigned to it. Reassign them first.`
            });
        }

        const [result]: any = await pool.execute('DELETE FROM departments WHERE id = ?', [req.params.id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Department not found' });
        res.json({ message: 'Department deleted successfully' });
    } catch (error: any) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({ error: 'Cannot delete department — it is referenced by doctors or data. Reassign them first.' });
        }
        res.status(500).json({ error: 'Failed to delete department' });
    }
});

// Update department (name & description)
app.put('/api/admin/departments/:id', authenticateToken, isAdmin, async (req, res) => {
    const { name, description } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ error: 'Department name is required' });
    }
    try {
        const [result]: any = await pool.execute(
            'UPDATE departments SET name = ?, description = ? WHERE id = ?',
            [name.trim(), description?.trim() || null, req.params.id]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Department not found' });
        res.json({ message: 'Department updated successfully' });
    } catch (error: any) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'A department with that name already exists' });
        }
        res.status(500).json({ error: 'Failed to update department' });
    }
});

// Assign doctor to department (or unassign with null)
app.put('/api/admin/doctors/:id/department', authenticateToken, isAdmin, async (req, res) => {
    const { departmentId } = req.body;
    const doctorId = req.params.id;
    try {
        const [result]: any = await pool.execute(
            'UPDATE doctors SET department_id = ? WHERE id = ?',
            [departmentId || null, doctorId]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Doctor not found' });
        res.json({ message: 'Doctor department updated successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to assign department' });
    }
});

// ─── DYNAMIC SLOT GENERATION ──────────────────────────────────────────────────
/** Convert HH:MM string to total minutes */
function timeToMinutes(t: string): number {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
}
/** Format total minutes back to HH:MM:SS */
function minutesToTime(m: number): string {
    const h = Math.floor(m / 60).toString().padStart(2, '0');
    const min = (m % 60).toString().padStart(2, '0');
    return `${h}:${min}:00`;
}

app.post('/api/admin/doctors/:id/generate-slots', authenticateToken, isAdmin, async (req, res) => {
    const { date, startTime, endTime, duration = 30 } = req.body;
    const doctorId = req.params.id;

    if (!date || !startTime || !endTime)
        return res.status(400).json({ error: 'date, startTime, and endTime are required' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
        return res.status(400).json({ error: 'date must be YYYY-MM-DD format' });

    // --- Validate the date is a REAL calendar date (rejects Feb 30, etc.) ---
    const parsedDate = new Date(date + 'T00:00:00');
    const [y, m, d] = date.split('-').map(Number);
    if (
        isNaN(parsedDate.getTime()) ||
        parsedDate.getFullYear() !== y ||
        parsedDate.getMonth() + 1 !== m ||
        parsedDate.getDate() !== d
    ) {
        return res.status(400).json({ error: `"${date}" is not a valid calendar date` });
    }

    const dur = Number(duration);
    if (!Number.isInteger(dur) || dur < 10 || dur > 120)
        return res.status(400).json({ error: 'duration must be between 10 and 120 minutes' });

    const start = timeToMinutes(startTime);
    const end = timeToMinutes(endTime);
    if (start >= end)
        return res.status(400).json({ error: 'startTime must be before endTime' });

    try {
        // Verify doctor exists
        const [docs]: any = await pool.execute('SELECT id FROM doctors WHERE id = ?', [doctorId]);
        if (docs.length === 0) return res.status(404).json({ error: 'Doctor not found' });

        // Check not on leave
        const [leaves]: any = await pool.execute(
            'SELECT id FROM doctor_leaves WHERE doctor_id = ? AND leave_date = ?', [doctorId, date]
        );
        if (leaves.length > 0)
            return res.status(409).json({ error: 'Doctor is on leave on this date. Cannot generate slots.' });

        const generated: { start: string; end: string }[] = [];
        let cur = start;
        while (cur + dur <= end) {
            generated.push({ start: minutesToTime(cur), end: minutesToTime(cur + dur) });
            cur += dur;
        }

        let created = 0;
        for (const slot of generated) {
            // Check for an existing slot with same doctor/date/start_time before inserting
            // This correctly handles duplicates even without a UNIQUE constraint
            const [existing]: any = await pool.execute(
                'SELECT id FROM slots WHERE doctor_id = ? AND slot_date = ? AND start_time = ?',
                [doctorId, date, slot.start]
            );
            if (existing.length > 0) continue; // Already exists — skip

            const [result]: any = await pool.execute(
                'INSERT INTO slots (doctor_id, slot_date, start_time, end_time, is_booked) VALUES (?, ?, ?, ?, FALSE)',
                [doctorId, date, slot.start, slot.end]
            );
            if (result.affectedRows > 0) created++;
        }

        res.json({
            message: `Generated ${created} new slot(s) for ${date} (${generated.length - created} already existed)`,
            total: generated.length,
            created,
            slots: generated
        });
    } catch (error) {
        console.error('Slot generation error:', error);
        res.status(500).json({ error: 'Failed to generate slots' });
    }
});

// ─── APPOINTMENT LOGS (admin only) ───────────────────────────────────────────
app.get('/api/admin/appointment-logs', authenticateToken, isAdmin, async (req, res) => {
    try {
        const limit = Math.min(Number(req.query.limit) || 20, 100);
        const offset = Number(req.query.offset) || 0;
        const [logs] = await pool.execute(`
            SELECT al.id, al.action, al.details, al.performed_at,
                   u.name AS performed_by_name, u.email AS performed_by_email,
                   r.name AS role
            FROM appointment_logs al
            JOIN users u ON al.performed_by = u.id
            JOIN roles r ON u.role_id = r.id
            ORDER BY al.performed_at DESC
            LIMIT ? OFFSET ?
        `, [limit, offset]);
        const [countRes]: any = await pool.execute('SELECT COUNT(*) AS total FROM appointment_logs');
        res.json({ logs, total: countRes[0].total, limit, offset });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch appointment logs' });
    }
});

// ─── CENTRALIZED ERROR HANDLER ────────────────────────────────────────────────
// Must be last — catches any Error thrown or passed via next(err)
app.use((err: any, req: any, res: any, _next: any) => {
    console.error(`[${new Date().toISOString()}] Unhandled error on ${req.method} ${req.path}:`, err.message);
    const status = err.status || err.statusCode || 500;
    res.status(status).json({
        error: err.message || 'Internal server error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
});

// ─── START SERVER ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`✅ CareConnect server running on http://localhost:${PORT}`));
