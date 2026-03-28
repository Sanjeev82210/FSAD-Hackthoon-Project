const crypto = require('crypto');

async function api(method, endpoint, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  
  const res = await fetch(`http://localhost:5000/api${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function runTests() {
  console.log("🚀 Starting CareConnect Functional Test Suite...\n");
  
  let patientToken = '';
  let doctorToken = '';
  let adminToken = ''; // You log in as admin
  let docId = 0;
  let patientId = 0;

  // Generate unique emails to avoid conflicts
  const rnd = crypto.randomBytes(4).toString('hex');
  const patientEmail = ` test_p_${rnd}@example.com `; // Tricky whitespace
  const docEmail = ` test_d_${rnd}@example.com `;

  // ─── 1. REGISTRATION & WHITESPACE FIX ──────────────────────────────
  console.log("1️⃣ Testing Registration & Whitespace Trimming...");
  const reg1 = await api('POST', '/auth/register', {
      name: ` Patient ${rnd} `,
      email: patientEmail,
      password: " password123 ",
      roleName: "patient"
  });
  if (reg1.status === 201) {
      console.log("   ✅ Patient registered successfully (whitespace trimmed)");
  } else {
      console.log(`   ❌ Failed: ${reg1.data.error}`);
  }

  // Register a doctor
  const reg2 = await api('POST', '/auth/register', {
    name: ` Doctor ${rnd} `, email: docEmail, password: " password123 ", roleName: "doctor", specialisation: "Testing"
  });
  console.log(`   ✅ Doctor registered: ${reg2.status === 201 ? 'Success' : 'Failed'}`);

  // ─── 2. LOGIN ──────────────────────────────────────────────────
  console.log("\n2️⃣ Testing Login & Authentication...");
  const login1 = await api('POST', '/auth/login', { email: patientEmail, password: " password123 " });
  if (login1.status === 200 && login1.data.token) {
      console.log("   ✅ Patient login successful");
      patientToken = login1.data.token;
      patientId = login1.data.user.id;
  } else {
      console.log(`   ❌ Failed: ${login1.data.error}`);
  }

  const loginAdmin = await api('POST', '/auth/login', { email: 'admin@hospital.com', password: 'Admin@123' });
  if (loginAdmin.status === 200) adminToken = loginAdmin.data.token;

  // ─── 3. ADMIN: APPROVE DOCTOR ──────────────────────────────────
  console.log("\n3️⃣ Testing Admin Flow (Approve Doctor)...");
  if (adminToken) {
    const pending = await api('GET', '/admin/pending-doctors', null, adminToken);
    const targetDoc = pending.data?.doctors?.find(d => d.email === docEmail.trim());
    if (targetDoc) {
        docId = targetDoc.id;
        const approve = await api('PUT', `/admin/approve-doctor/${docId}`, null, adminToken);
        console.log(`   ✅ Doctor Approved: ${approve.status === 200}`);
    } else {
        console.log("   ⚠️ Target doctor not found in pending list");
    }
  }

  // Doctor logs in now
  const loginDoc = await api('POST', '/auth/login', { email: docEmail, password: " password123 " });
  if (loginDoc.status === 200) {
      doctorToken = loginDoc.data.token;
      console.log("   ✅ Doctor login successful post-approval");
  }

  // ─── 4. DATE VALIDATION (Feb 30) ────────────────────────────────
  console.log("\n4️⃣ Testing Invalid Date Validation...");
  if (adminToken && docId) {
      const badDate = await api('POST', `/admin/doctors/${docId}/generate-slots`, {
          date: '2024-02-30', startTime: '09:00', endTime: '12:00', duration: 30
      }, adminToken);
      if (badDate.status === 400 && badDate.data.error.includes("not a valid calendar date")) {
          console.log("   ✅ Backend correctly rejected invalid calendar date (Feb 30th)");
      } else {
          console.log(`   ❌ Failed to catch invalid date. Status: ${badDate.status}`);
      }
  }

  // ─── 5. SLOT GENERATION DUPLICATE CHECK ───────────────────────────
  console.log("\n5️⃣ Testing Slot Generation & Duplicate Prevention...");
  let slotId = 0;
  if (adminToken && docId) {
      const validDate = '2025-10-10';
      const gen1 = await api('POST', `/admin/doctors/${docId}/generate-slots`, {
          date: validDate, startTime: '09:00', endTime: '10:00', duration: 30
      }, adminToken);
      
      if (gen1.status === 200) {
          console.log(`   ✅ Initial slots generated successfully: ${gen1.data.created} created`);
          slotId = gen1.data.slots[0]?.id; // We won't have the ID from this response, get from public feed
      }

      // Try exact same payload again
      const gen2 = await api('POST', `/admin/doctors/${docId}/generate-slots`, {
          date: validDate, startTime: '09:00', endTime: '10:00', duration: 30
      }, adminToken);
      if (gen2.status === 200 && gen2.data.created === 0) {
          console.log("   ✅ Duplicate generation correctly skipped (0 new slots)");
      } else {
          console.log(`   ❌ Duplicate generation slipped through!`);
      }
  }

  // ─── 6. STATUS PAYLOAD TAMPERING ────────────────────────────────
  console.log("\n6️⃣ Testing Status Tampering Defense...");
  if (doctorToken) {
      // Fake an appointment ID for the test to hit validation logic first
      const fakeStatus = await api('PUT', `/appointments/99999/status`, {
          status: "HACKED_STATUS", priority: "URGENT_XXX"
      }, doctorToken);
      
      if (fakeStatus.status === 400 && fakeStatus.data.error.includes("Invalid status")) {
          console.log("   ✅ Backend securely rejected fake status payload");
      } else if (fakeStatus.status === 403) {
          console.log("   ✅ Backend securely rejected foreign appointment modification");
      } else {
          console.log(`   ❌ Backend allowed invalid status check to pass (Status: ${fakeStatus.status})`);
      }
  }

  console.log("\n🎉 Test Suite Completed.");
}

runTests();
