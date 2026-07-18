const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { app } = require('../../server');
const User = require('../../models/User');
const { getMongoUri } = require('../../utils/mongoUri');

const TEST_ADMIN_EMAIL = 'testadmin@example.com';
const TEST_ADMIN_PASSWORD = 'TestAdmin@123';

describe('Whitelist -> Register -> Login integration', () => {
  let server;

  beforeAll(async () => {
    // connect to DB using env config
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    // ensure admin user exists
    let admin = await User.findOne({ email: TEST_ADMIN_EMAIL });
    if (!admin) {
      const hashed = await bcrypt.hash(TEST_ADMIN_PASSWORD, 12);
      admin = new User({
        email: TEST_ADMIN_EMAIL,
        password: hashed,
        role: 'admin',
        isSystemAdmin: false,
        isWhitelisted: true,
        isActive: true,
        isPending: false,
        profile: { fullName: 'Integration Test Admin', employeeId: 'INT-ADMIN' }
      });
      await admin.save();
    }

    // no need to start HTTP server; supertest can use the app
    server = app;
  }, 20000);

  afterAll(async () => {
    // cleanup test users created by tests
    await User.deleteMany({ email: /@example.com$/i });
    await mongoose.connection.close();
  });

  test('should whitelist a user, allow registration, and login', async () => {
    // login as admin to obtain token
    const loginRes = await request(server)
      .post('/api/auth/login')
      .send({ email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PASSWORD, role: 'admin' })
      .expect(200);

    const token = loginRes.body?.data?.token || loginRes.body?.token || loginRes.body?.data?.accessToken;
    expect(token).toBeTruthy();

    const newEmail = `faculty-${Date.now()}@example.com`;

    // whitelist user
    const wlRes = await request(server)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: newEmail, role: 'faculty' })
      .expect(201);

    expect(wlRes.body.success).toBe(true);

    // register the whitelisted user with required profile fields
    const registerRes = await request(server)
      .post('/api/auth/register')
      .send({
        email: newEmail,
        password: 'FacultyPass@123',
        role: 'faculty',
        profile: {
          fullName: 'Test Faculty',
          employeeId: `EMP${Date.now().toString().slice(-6)}`,
          department: 'Computer Science'
        }
      })
      .expect(201);

    expect(registerRes.body.success).toBe(true);
    expect(registerRes.body.token).toBeUndefined(); // Should NOT issue token
    expect(registerRes.body.message).toMatch(/pending/i); // Should return pending message

    // attempt login as the newly registered faculty (should fail because pending)
    const facultyLoginFail = await request(server)
      .post('/api/auth/login')
      .send({ email: newEmail, password: 'FacultyPass@123', role: 'faculty' })
      .expect(403);
      
    expect(facultyLoginFail.body.success).toBe(false);

    // Get the newly registered user's ID
    const pendingUser = await User.findOne({ email: newEmail });
    expect(pendingUser.isPending).toBe(true);

    // Admin approves the user
    const approveRes = await request(server)
      .patch(`/api/v1/admin/users/${pendingUser._id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(approveRes.body.success).toBe(true);

    // attempt login again (should succeed)
    const facultyLoginSuccess = await request(server)
      .post('/api/auth/login')
      .send({ email: newEmail, password: 'FacultyPass@123', role: 'faculty' })
      .expect(200);

    const facultyToken = facultyLoginSuccess.body?.data?.token || facultyLoginSuccess.body?.token;
    expect(facultyToken).toBeTruthy();
  }, 30000);
});
