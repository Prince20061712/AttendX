process.env.NODE_ENV = 'test';

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { app } = require('../../server');
const User = require('../../models/User');
const { getMongoUri } = require('../../utils/mongoUri');

// Mock email service to prevent transport connection failure during tests
jest.mock('../../utils/emailService', () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue(true),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(true),
  verifyConnection: jest.fn().mockResolvedValue(true)
}));

const TEST_ADMIN_EMAIL = 'authadmin@attendx.test';
const TEST_ADMIN_PASSWORD = 'AdminSecurePassword@123';

describe('AttendX Authentication Quality & Robustness Suite', () => {
  let server;
  let adminToken;
  let adminUser;

  beforeAll(async () => {
    // Connect to test database
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-quality');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    // Always recreate the admin user to ensure password matches the hash
    await User.deleteMany({ email: TEST_ADMIN_EMAIL });
    const hashed = await bcrypt.hash(TEST_ADMIN_PASSWORD, 12);
    adminUser = new User({
      email: TEST_ADMIN_EMAIL,
      password: hashed,
      role: 'admin',
      isSystemAdmin: true,
      isWhitelisted: true,
      isActive: true,
      isPending: false,
      profile: { fullName: 'Quality Test Admin', employeeId: 'QLTY-ADMIN-1' }
    });
    await adminUser.save();

    server = app;

    // Login admin to get auth token
    const loginRes = await request(server)
      .post('/api/auth/login')
      .send({ email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PASSWORD, role: 'admin' });
    adminToken = loginRes.body?.data?.token || loginRes.body?.token;
  }, 20000);

  afterAll(async () => {
    // Cleanup quality test users and close mongoose connection
    await User.deleteMany({
      $or: [
        { email: /@quality\.test$/i },
        { email: TEST_ADMIN_EMAIL }
      ]
    });
    await mongoose.connection.close();
  });

  describe('1. User Registration Flow', () => {
    test('should allow a whitelisted student to register successfully', async () => {
      const studentEmail = 'student.ok@quality.test';
      // Whitelist first (pass department: 'Quality Dept' to pre-resolve profile.branch ref and avoid duplicate code E11000)
      await request(server)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: studentEmail,
          role: 'student',
          studentId: 'STU1001',
          name: 'John Student',
          year: 2,
          department: 'Quality Dept'
        })
        .expect(201);

      // Register student (do not pass branch string to keep the whitelisted branch ObjectId ref)
      const res = await request(server)
        .post('/api/auth/register')
        .send({
          email: studentEmail,
          password: 'StudentPass@123',
          role: 'student',
          profile: {
            fullName: 'John Student',
            rollNumber: 'STU1001',
            semester: 3
          }
        });

      if (res.status !== 201) console.log('DEBUG Student Reg Error:', res.body);
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    test('should allow a whitelisted faculty to register successfully', async () => {
      const facultyEmail = 'faculty.ok@quality.test';
      // Whitelist first
      await request(server)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: facultyEmail,
          role: 'faculty',
          facultyId: 'FAC2002',
          name: 'Dr. Jane Faculty'
        })
        .expect(201);

      // Register faculty
      const res = await request(server)
        .post('/api/auth/register')
        .send({
          email: facultyEmail,
          password: 'FacultyPass@123',
          role: 'faculty',
          profile: {
            fullName: 'Dr. Jane Faculty',
            employeeId: 'FAC2002',
            department: 'Computer Science'
          }
        });

      if (res.status !== 201) console.log('DEBUG Faculty Reg Error:', res.body);
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    test('should reject registration of non-whitelisted email', async () => {
      const guestEmail = 'guest@quality.test';
      const res = await request(server)
        .post('/api/auth/register')
        .send({
          email: guestEmail,
          password: 'GuestPass@123',
          role: 'student',
          profile: {
            fullName: 'Guest User',
            rollNumber: 'STU2000'
          }
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    test('should reject registration with duplicate email (already registered)', async () => {
      const dupEmail = 'dup.email@quality.test';
      // Whitelist and register first
      await request(server)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: dupEmail,
          role: 'student',
          studentId: 'STU5050',
          name: 'First User',
          year: 1,
          department: 'Quality Dept'
        })
        .expect(201);

      await request(server)
        .post('/api/auth/register')
        .send({
          email: dupEmail,
          password: 'Password@123',
          role: 'student',
          profile: { fullName: 'First User', rollNumber: 'STU5050' }
        })
        .expect(201);

      // Try registering again
      const res = await request(server)
        .post('/api/auth/register')
        .send({
          email: dupEmail,
          password: 'Password@321',
          role: 'student',
          profile: { fullName: 'Second User', rollNumber: 'STU5050' }
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should block registration when missing required fields (e.g. password)', async () => {
      const missingFieldsEmail = 'missing@quality.test';
      await request(server)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: missingFieldsEmail,
          role: 'student',
          studentId: 'STU6060',
          name: 'No Password User',
          year: 1,
          department: 'Quality Dept'
        })
        .expect(201);

      const res = await request(server)
        .post('/api/auth/register')
        .send({
          email: missingFieldsEmail,
          role: 'student',
          profile: { fullName: 'No Password User' }
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject invalid role in registration request', async () => {
      const badRoleEmail = 'badrole@quality.test';
      // Whitelist first so registration passes whitelist check and fails on Mongoose validation
      await request(server)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: badRoleEmail,
          role: 'student',
          studentId: 'STUBADROLE',
          name: 'Bad Role User',
          year: 1,
          department: 'Quality Dept'
        })
        .expect(201);

      const res = await request(server)
        .post('/api/auth/register')
        .send({
          email: badRoleEmail,
          password: 'Password@123',
          role: 'invalid-role',
          profile: { fullName: 'Bad Role' }
        });

      if (res.status !== 400) console.log('DEBUG Invalid Role Reg:', res.body);
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('2. User Login Flow', () => {
    const loginUserEmail = 'login.user@quality.test';
    const loginUserPassword = 'LoginUserPass@123';

    beforeAll(async () => {
      // Pre-create and register user for login tests
      await request(server)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: loginUserEmail,
          role: 'faculty',
          facultyId: 'FACLOGIN1',
          name: 'Login Faculty Test'
        })
        .expect(201);

      await request(server)
        .post('/api/auth/register')
        .send({
          email: loginUserEmail,
          password: loginUserPassword,
          role: 'faculty',
          profile: { fullName: 'Login Faculty Test', employeeId: 'FACLOGIN1' }
        })
        .expect(201);

      await User.findOneAndUpdate({ email: loginUserEmail }, { isPending: false, isActive: true });
    });

    test('should login successfully with correct password', async () => {
      const res = await request(server)
        .post('/api/auth/login')
        .send({ email: loginUserEmail, password: loginUserPassword, role: 'faculty' })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.token || res.body.data?.token).toBeTruthy();
    });

    test('should reject login with wrong password', async () => {
      const res = await request(server)
        .post('/api/auth/login')
        .send({ email: loginUserEmail, password: 'WrongPassword@123', role: 'faculty' })
        .expect(401);

      expect(res.body.success).toBe(false);
    });

    test('should reject login with wrong role matching', async () => {
      const res = await request(server)
        .post('/api/auth/login')
        .send({ email: loginUserEmail, password: loginUserPassword, role: 'student' });

      if (res.status !== 401) console.log('DEBUG Role Match Error:', res.body);
      expect(res.status).toBe(401); // Controller returns 401 for role mismatch
      expect(res.body.success).toBe(false);
    });

    test('should reject login for unapproved / pending user', async () => {
      const pendingEmail = 'pending.login@quality.test';
      // Whitelisted but not registered (so isPending is true, password is default)
      await request(server)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: pendingEmail,
          role: 'faculty',
          facultyId: 'FACPEND1',
          name: 'Pending Faculty',
          password: 'Welcome@123'
        })
        .expect(201);

      const res = await request(server)
        .post('/api/auth/login')
        .send({ email: pendingEmail, password: 'Welcome@123', role: 'faculty' })
        .expect(403); // Pending approval/registration

      expect(res.body.success).toBe(false);
    });

    test('should reject login for deactivated user', async () => {
      const deactivatedEmail = 'deactivated@quality.test';
      await request(server)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: deactivatedEmail,
          role: 'faculty',
          facultyId: 'FACDEACT1',
          name: 'Deactivated Faculty'
        })
        .expect(201);

      await request(server)
        .post('/api/auth/register')
        .send({
          email: deactivatedEmail,
          password: 'DeactivatedPass@123',
          role: 'faculty',
          profile: { fullName: 'Deactivated Faculty', employeeId: 'FACDEACT1' }
        })
        .expect(201);

      // Deactivate user via database
      await User.findOneAndUpdate({ email: deactivatedEmail }, { isActive: false });

      const res = await request(server)
        .post('/api/auth/login')
        .send({ email: deactivatedEmail, password: 'DeactivatedPass@123', role: 'faculty' })
        .expect(401); // Inactive accounts fail authenticate check directly with 401

      expect(res.body.success).toBe(false);
    });
  });

  describe('3. Authorization & RBAC Checks', () => {
    let studentToken;
    let facultyToken;

    beforeAll(async () => {
      const stuEmail = 'student.auth@quality.test';
      const facEmail = 'faculty.auth@quality.test';

      // Setup Student
      await request(server)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: stuEmail,
          role: 'student',
          studentId: 'STU111',
          name: 'Student Auth Test',
          year: 2,
          department: 'Quality Dept'
        })
        .expect(201);

      const stuReg = await request(server)
        .post('/api/auth/register')
        .send({
          email: stuEmail,
          password: 'Password@123',
          role: 'student',
          profile: { fullName: 'Student Auth Test', rollNumber: 'STU111' }
        });

      if (stuReg.status !== 201) console.log('DEBUG Student Auth Reg fail:', stuReg.body);

      await User.findOneAndUpdate({ email: stuEmail }, { isPending: false, isActive: true });

      const stuLogin = await request(server)
        .post('/api/auth/login')
        .send({ email: stuEmail, password: 'Password@123', role: 'student' })
        .expect(200);
      studentToken = stuLogin.body?.token;

      // Setup Faculty
      await request(server)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: facEmail,
          role: 'faculty',
          facultyId: 'FAC111',
          name: 'Faculty Auth Test'
        })
        .expect(201);

      await request(server)
        .post('/api/auth/register')
        .send({
          email: facEmail,
          password: 'Password@123',
          role: 'faculty',
          profile: { fullName: 'Faculty Auth Test', employeeId: 'FAC111' }
        })
        .expect(201);

      await User.findOneAndUpdate({ email: facEmail }, { isPending: false, isActive: true });

      const facLogin = await request(server)
        .post('/api/auth/login')
        .send({ email: facEmail, password: 'Password@123', role: 'faculty' })
        .expect(200);
      facultyToken = facLogin.body?.token;
    });

    test('should block student accessing admin dashboard API', async () => {
      const res = await request(server)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${studentToken}`)
        .expect(403);

      expect(res.body.success).toBe(false);
    });

    test('should block faculty accessing admin dashboard API', async () => {
      const res = await request(server)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${facultyToken}`)
        .expect(403);

      expect(res.body.success).toBe(false);
    });

    test('should block admin accessing student dashboard API (strict RBAC mapping)', async () => {
      const res = await request(server)
        .get('/api/student/dashboard')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(403);

      expect(res.body.success).toBe(false);
    });

    test('should block request with missing token in Authorization header', async () => {
      const res = await request(server)
        .get('/api/admin/dashboard')
        .expect(401);

      expect(res.body.success).toBe(false);
    });

    test('should block request with expired token structure', async () => {
      const expiredToken = jwt.sign(
        { userId: adminUser._id, role: 'admin' },
        process.env.JWT_SECRET || 'fallback_secret_key_development',
        { expiresIn: '0s' } // Expired instantly
      );

      const res = await request(server)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);

      expect(res.body.success).toBe(false);
    });

    test('should block request with malformed / invalid JWT signature', async () => {
      const malformedToken = 'invalid-token-header.invalid-payload.invalid-sig';
      const res = await request(server)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${malformedToken}`)
        .expect(401);

      expect(res.body.success).toBe(false);
    });
  });

  describe('4. Password Forgot & Reset Flow', () => {
    const resetUserEmail = 'reset.user@quality.test';
    const resetUserPassword = 'ResetUserPass@123';

    beforeAll(async () => {
      await request(server)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: resetUserEmail,
          role: 'faculty',
          facultyId: 'FACRESET1',
          name: 'Reset Faculty Test'
        })
        .expect(201);

      await request(server)
        .post('/api/auth/register')
        .send({
          email: resetUserEmail,
          password: resetUserPassword,
          role: 'faculty',
          profile: { fullName: 'Reset Faculty Test', employeeId: 'FACRESET1' }
        })
        .expect(201);
    });

    test('should generate a password reset token on forgot password request', async () => {
      const res = await request(server)
        .post('/api/auth/forgot-password')
        .send({ email: resetUserEmail })
        .expect(200);

      expect(res.body.success).toBe(true);

      // Verify that reset token exists in database (using select to include hidden fields)
      const user = await User.findOne({ email: resetUserEmail }).select('+passwordResetToken +passwordResetExpires');
      expect(user.passwordResetToken).toBeTruthy();
      expect(new Date(user.passwordResetExpires).getTime()).toBeGreaterThan(Date.now());
    });

    test('should successfully reset password with valid reset token', async () => {
      const crypto = require('crypto');
      const rawToken = 'my_raw_reset_token_value_123';
      const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
      
      await User.findOneAndUpdate(
        { email: resetUserEmail },
        { passwordResetToken: hashedToken, passwordResetExpires: new Date(Date.now() + 10 * 60 * 1000) }
      );

      const res = await request(server)
        .post(`/api/auth/reset-password/${rawToken}`)
        .send({ password: 'NewSecurePassword@123' })
        .expect(200);

      expect(res.body.success).toBe(true);

      // Verify password changed by logging in
      const loginRes = await request(server)
        .post('/api/auth/login')
        .send({ email: resetUserEmail, password: 'NewSecurePassword@123', role: 'faculty' })
        .expect(200);

      expect(loginRes.body.success).toBe(true);
    });

    test('should block password reset with invalid reset token', async () => {
      const invalidToken = 'invalid_reset_token_12345';
      const res = await request(server)
        .post(`/api/auth/reset-password/${invalidToken}`)
        .send({ password: 'AnotherNewPass@123' })
        .expect(400);

      expect(res.body.success).toBe(false);
    });

    test('should block password reset with expired reset token', async () => {
      const crypto = require('crypto');
      const rawToken = 'expired_raw_token_val';
      const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

      await User.findOneAndUpdate(
        { email: resetUserEmail },
        { passwordResetToken: hashedToken, passwordResetExpires: new Date(Date.now() - 1000) } // Expired 1 second ago
      );

      const res = await request(server)
        .post(`/api/auth/reset-password/${rawToken}`)
        .send({ password: 'AnotherNewPass@123' })
        .expect(400);

      expect(res.body.success).toBe(false);
    });
  });

  describe('5. Admin Profile GET and PUT Endpoints', () => {
    test('should fetch logged-in admin profile details successfully', async () => {
      const res = await request(server)
        .get('/api/admin/profile')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.personal.email).toBe(TEST_ADMIN_EMAIL);
      expect(res.body.data.personal.name).toBe('Quality Test Admin');
    });

    test('should successfully update admin profile details', async () => {
      const res = await request(server)
        .put('/api/admin/profile')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Updated Quality Admin Name',
          phoneNumber: '+91 99999 88888',
          department: 'Quality Engineering',
          designation: 'Senior Quality Auditor'
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.personal.name).toBe('Updated Quality Admin Name');
      expect(res.body.data.personal.phoneNumber).toBe('+91 99999 88888');
      expect(res.body.data.personal.department).toBe('Quality Engineering');
      expect(res.body.data.personal.designation).toBe('Senior Quality Auditor');

      // Verify persistence by fetching again
      const checkRes = await request(server)
        .get('/api/admin/profile')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(checkRes.body.success).toBe(true);
      expect(checkRes.body.data.personal.name).toBe('Updated Quality Admin Name');
    });

    test('should reject profile fetches without a valid token', async () => {
      await request(server)
        .get('/api/admin/profile')
        .expect(401);
    });
  });
});
