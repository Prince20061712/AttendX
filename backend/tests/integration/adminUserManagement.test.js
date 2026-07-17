process.env.NODE_ENV = 'test';

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { app } = require('../../server');
const User = require('../../models/User');
const Branch = require('../../models/Branch');
const Department = require('../../models/Department');
const { getMongoUri } = require('../../utils/mongoUri');

// Mock email service to prevent transport connection failure during tests
jest.mock('../../utils/emailService', () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue(true),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(true),
  verifyConnection: jest.fn().mockResolvedValue(true)
}));

describe('AttendX Admin User Management Integration Suite', () => {
  let server;
  let adminToken;
  let studentToken;
  let facultyToken;
  let testBranch1;
  let testBranch2;

  beforeAll(async () => {
    // Connect to test database
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-usermanagement');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    // Clean up collection users, branches & departments
    await User.deleteMany({});
    await Branch.deleteMany({});
    await Department.deleteMany({});

    // Seed dummy department
    const dummyDept = new Department({ name: 'Dummy Department', code: 'DUMMY' });
    await dummyDept.save();

    // Seed test branches
    testBranch1 = new Branch({ name: 'Computer Science Engineering', code: 'CSE', department: dummyDept._id });
    await testBranch1.save();
    testBranch2 = new Branch({ name: 'Information Technology', code: 'IT', department: dummyDept._id });
    await testBranch2.save();

    // Helper to save user with bcrypted password
    const createTestUser = async (data) => {
      const hashed = await bcrypt.hash(data.password, 12);
      const user = new User({
        ...data,
        password: hashed,
        isWhitelisted: true,
        isActive: true,
        isPending: false
      });
      return await user.save();
    };

    // 1. Seed Admin
    await createTestUser({
      email: 'admin@usermgmt.test',
      password: 'AdminPassword@123',
      role: 'admin',
      isSystemAdmin: true,
      profile: { fullName: 'Admin User', employeeId: 'ADM-001' }
    });

    // 2. Seed Student
    await createTestUser({
      email: 'student@usermgmt.test',
      password: 'StudentPassword@123',
      role: 'student',
      profile: { fullName: 'Student User', rollNumber: 'STU-001', branch: testBranch1._id, semester: 3 }
    });

    // 3. Seed Faculty
    await createTestUser({
      email: 'faculty@usermgmt.test',
      password: 'FacultyPassword@123',
      role: 'faculty',
      profile: { fullName: 'Faculty User', employeeId: 'FAC-001', department: 'Computer Science' }
    });

    // 4. Seed more users for sorting/pagination/filtering tests
    // Seed 12 more users: 6 students, 6 faculty
    for (let i = 1; i <= 6; i++) {
      await createTestUser({
        email: `stu.${i}@usermgmt.test`,
        password: 'Pass@123',
        role: 'student',
        profile: { fullName: `Alpha Student ${i}`, rollNumber: `STU-01${i}`, branch: testBranch1._id, semester: i }
      });
    }
    for (let i = 1; i <= 6; i++) {
      const isActive = i !== 1;
      const isPending = i === 2;
      const accountLockedUntil = i === 3 ? new Date(Date.now() + 3600000) : undefined;

      await createTestUser({
        email: `fac.${i}@usermgmt.test`,
        password: 'Pass@123',
        role: 'faculty',
        isActive,
        isPending,
        accountLockedUntil,
        profile: { fullName: `Beta Faculty ${i}`, employeeId: `FAC-01${i}`, department: 'Information Technology' }
      });
    }

    server = app;

    // Login each to get token
    const loginAdmin = await request(server)
      .post('/api/auth/login')
      .send({ email: 'admin@usermgmt.test', password: 'AdminPassword@123', role: 'admin' });
    adminToken = loginAdmin.body?.data?.token || loginAdmin.body?.token;

    const loginStudent = await request(server)
      .post('/api/auth/login')
      .send({ email: 'student@usermgmt.test', password: 'StudentPassword@123', role: 'student' });
    studentToken = loginStudent.body?.data?.token || loginStudent.body?.token;

    const loginFaculty = await request(server)
      .post('/api/auth/login')
      .send({ email: 'faculty@usermgmt.test', password: 'FacultyPassword@123', role: 'faculty' });
    facultyToken = loginFaculty.body?.data?.token || loginFaculty.body?.token;
  }, 30000);

  afterAll(async () => {
    await User.deleteMany({});
    await Branch.deleteMany({});
    await Department.deleteMany({});
    await mongoose.connection.close();
  });

  describe('GET /api/v1/admin/users (Pagination & Sorting)', () => {
    test('returns first page of users with limit 5', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ page: 1, limit: 5 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.users.length).toBe(5);
      expect(res.body.data.totalUsers).toBe(15);
      expect(res.body.data.totalPages).toBe(3);
      expect(res.body.data.currentPage).toBe(1);
      expect(res.body.data.pageSize).toBe(5);
    });

    test('returns second page of users', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ page: 2, limit: 5 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.users.length).toBe(5);
      expect(res.body.data.currentPage).toBe(2);
    });

    test('sorting works by name ascending', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ sort: 'name', order: 'asc', limit: 15 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      const names = res.body.data.users.map(u => u.profile?.fullName);
      for (let i = 0; i < names.length - 1; i++) {
        if (names[i] && names[i+1]) {
          expect(names[i].localeCompare(names[i+1])).toBeLessThanOrEqual(0);
        }
      }
    });

    test('sorting works by createdAt descending', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ sort: 'createdAt', order: 'desc', limit: 15 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      const dates = res.body.data.users.map(u => new Date(u.createdAt).getTime());
      for (let i = 0; i < dates.length - 1; i++) {
        expect(dates[i]).toBeGreaterThanOrEqual(dates[i+1]);
      }
    });
  });

  describe('GET /api/v1/admin/users (Search)', () => {
    test('search by existing email works', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ search: 'student@usermgmt.test' })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.users.length).toBe(1);
      expect(res.body.data.users[0].email).toBe('student@usermgmt.test');
    });

    test('search by existing name works', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ search: 'Admin User' })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.users.length).toBe(1);
      expect(res.body.data.users[0].profile.fullName).toBe('Admin User');
    });

    test('search by employee ID works', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ search: 'FAC-001' })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.users.length).toBe(1);
      expect(res.body.data.users[0].profile.employeeId).toBe('FAC-001');
    });

    test('search by roll number works', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ search: 'STU-001' })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.users.length).toBe(1);
      expect(res.body.data.users[0].profile.rollNumber).toBe('STU-001');
    });

    test('returns empty when search yields no results', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ search: 'nonexistent_search_query_12345' })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.users.length).toBe(0);
    });
  });

  describe('GET /api/v1/admin/users (Filters)', () => {
    test('filter by role', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ role: 'faculty', limit: 15 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      res.body.data.users.forEach(u => expect(u.role).toBe('faculty'));
    });

    test('filter by branch (code)', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ branch: 'CSE', limit: 15 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      res.body.data.users.forEach(u => {
        expect(u.role).toBe('student');
        expect(u.profile?.branch?.code).toBe('CSE');
      });
    });

    test('filter by semester', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ semester: 3, limit: 15 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      res.body.data.users.forEach(u => {
        expect(u.profile?.semester).toBe(3);
      });
    });

    test('filter by status active', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ status: 'active', limit: 15 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      res.body.data.users.forEach(u => {
        expect(u.isActive).toBe(true);
        expect(u.isPending).toBe(false);
      });
    });

    test('filter by status inactive', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ status: 'inactive', limit: 15 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      res.body.data.users.forEach(u => {
        expect(u.isActive).toBe(false);
      });
    });

    test('filter by approved (true)', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ approved: 'true', limit: 15 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      res.body.data.users.forEach(u => {
        expect(u.isPending).toBe(false);
      });
    });

    test('combined filters', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users')
        .query({ role: 'student', branch: 'CSE', semester: 3 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      res.body.data.users.forEach(u => {
        expect(u.role).toBe('student');
        expect(u.profile?.branch?.code).toBe('CSE');
        expect(u.profile?.semester).toBe(3);
      });
    });
  });

  describe('GET /api/v1/admin/users/:id (User Details)', () => {
    test('fetch detailed profile with valid user ID', async () => {
      const testUser = await User.findOne({ email: 'student@usermgmt.test' });
      const res = await request(server)
        .get(`/api/v1/admin/users/${testUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('student@usermgmt.test');
      expect(res.body.data.user.profile.fullName).toBe('Student User');
      
      // Verify hidden fields are not exposed
      expect(res.body.data.user.password).toBeUndefined();
      expect(res.body.data.user.faceDescriptor).toBeUndefined();
    });

    test('returns 400 validation error for invalid ID format', async () => {
      const res = await request(server)
        .get('/api/v1/admin/users/invalid_id_format')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);

      expect(res.body.success).toBe(false);
    });

    test('returns 404 for nonexistent user ID', async () => {
      const res = await request(server)
        .get(`/api/v1/admin/users/${new mongoose.Types.ObjectId()}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(res.body.success).toBe(false);
    });
  });

  describe('Authorization checks', () => {
    test('allow access to admin', async () => {
      await request(server)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
    });

    test('deny student access', async () => {
      await request(server)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${studentToken}`)
        .expect(403);
    });

    test('deny faculty access', async () => {
      await request(server)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${facultyToken}`)
        .expect(403);
    });

    test('deny request with missing token', async () => {
      await request(server)
        .get('/api/v1/admin/users')
        .expect(401);
    });

    test('deny request with invalid token', async () => {
      await request(server)
        .get('/api/v1/admin/users')
        .set('Authorization', 'Bearer invalid_signature_token')
        .expect(401);
    });

    test('deny request with expired token', async () => {
      const expiredToken = jwt.sign(
        { id: new mongoose.Types.ObjectId(), role: 'admin' },
        process.env.JWT_SECRET || 'secret',
        { expiresIn: '-10s' }
      );
      await request(server)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);
    });
  });

  describe('Validation checks', () => {
    test('reject invalid page parameter', async () => {
      await request(server)
        .get('/api/v1/admin/users')
        .query({ page: -5 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);
    });

    test('reject invalid limit parameter', async () => {
      await request(server)
        .get('/api/v1/admin/users')
        .query({ limit: 500 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);
    });

    test('reject invalid sort parameter', async () => {
      await request(server)
        .get('/api/v1/admin/users')
        .query({ sort: 'invalid_field' })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);
    });
  });
});
