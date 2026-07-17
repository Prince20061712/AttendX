process.env.NODE_ENV = 'test';

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { app } = require('../../server');
const User = require('../../models/User');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const Subject = require('../../models/Subject');
const { getMongoUri } = require('../../utils/mongoUri');

jest.mock('../../utils/emailService', () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue(true),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(true),
  verifyConnection: jest.fn().mockResolvedValue(true)
}));

describe('AttendX Subject Management Integration Suite', () => {
  let server;
  let adminUser;
  let adminToken;
  let testBranch;
  let testSubject;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-subject');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    await User.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});

    // Helper to create user
    const createTestUser = async (data) => {
      const hashed = await bcrypt.hash(data.password, 12);
      const user = new User({
        isWhitelisted: true,
        isActive: true,
        isPending: false,
        ...data,
        password: hashed
      });
      return await user.save();
    };

    adminUser = await createTestUser({
      email: 'admin.subject@attendx.test',
      password: 'AdminPassword@123',
      role: 'admin',
      isSystemAdmin: true,
      profile: { fullName: 'Admin Subject', employeeId: 'ADM103' }
    });

    server = app;

    // Login admin
    const loginAdmin = await request(server)
      .post('/api/auth/login')
      .send({ email: 'admin.subject@attendx.test', password: 'AdminPassword@123', role: 'admin' });
    adminToken = loginAdmin.body?.data?.token || loginAdmin.body?.token;

    // Seed department & branch
    const dept = new Department({ name: 'CS Department', code: 'CSD' });
    await dept.save();
    testBranch = new Branch({ name: 'Computer Engineering', code: 'CE', department: dept._id, duration: 4 });
    await testBranch.save();

    // Seed subject
    testSubject = new Subject({
      name: 'Compiler Design',
      code: 'CECD402',
      branch: testBranch._id,
      year: 3,
      semester: 6,
      credits: 4,
      academicYear: '2025-2026',
      isActive: true,
      createdBy: adminUser._id
    });
    await testSubject.save();
  });

  afterAll(async () => {
    await User.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});
    await mongoose.connection.close();
  });

  describe('POST /api/v1/admin/subjects (Create Subject)', () => {
    test('creates subject with valid details', async () => {
      const res = await request(server)
        .post('/api/v1/admin/subjects')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Computer Networks',
          code: 'CECN302',
          branch: testBranch._id.toString(),
          year: 2,
          semester: 4,
          credits: 3,
          academicYear: '2025-2026',
          type: 'core',
          description: 'Introduction to networking'
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.subject.name).toBe('Computer Networks');
    });

    test('rejects creation if branch does not exist', async () => {
      await request(server)
        .post('/api/v1/admin/subjects')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Computer Networks',
          code: 'CECN302',
          branch: new mongoose.Types.ObjectId().toString(),
          year: 2,
          semester: 4,
          credits: 3,
          academicYear: '2025-2026'
        })
        .expect(400);
    });

    test('rejects invalid academicYear session format', async () => {
      await request(server)
        .post('/api/v1/admin/subjects')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Computer Networks',
          code: 'CECN302',
          branch: testBranch._id.toString(),
          year: 2,
          semester: 4,
          credits: 3,
          academicYear: '2025/2026' // invalid format (expects YYYY-YYYY)
        })
        .expect(400);
    });
  });

  describe('GET /api/v1/admin/subjects (List Subjects)', () => {
    test('lists subjects with paginated structure and branch details', async () => {
      const res = await request(server)
        .get('/api/v1/admin/subjects')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ page: 1, limit: 10 })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.subjects.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data.subjects[0].branch).toHaveProperty('code');
    });

    test('filters list by branch, semester and session', async () => {
      const res = await request(server)
        .get('/api/v1/admin/subjects')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({
          branch: testBranch._id.toString(),
          semester: 6,
          academicYear: '2025-2026'
        })
        .expect(200);

      expect(res.body.data.subjects.length).toBe(1);
      expect(res.body.data.subjects[0].code).toBe('CECD402');
    });
  });

  describe('PUT /api/v1/admin/subjects/:id (Update Subject)', () => {
    test('updates course information successfully', async () => {
      const res = await request(server)
        .put(`/api/v1/admin/subjects/${testSubject._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Compiler Design & Automation',
          code: 'CECD402',
          branch: testBranch._id.toString(),
          year: 3,
          semester: 6,
          credits: 4,
          academicYear: '2025-2026',
          type: 'core'
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.subject.name).toBe('Compiler Design & Automation');
    });
  });

  describe('PATCH /api/v1/admin/subjects/:id/deactivate (Deactivate Course)', () => {
    test('deactivates active course successfully', async () => {
      const res = await request(server)
        .patch(`/api/v1/admin/subjects/${testSubject._id}/deactivate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.subject.isActive).toBe(false);
    });
  });

  describe('GET /api/v1/admin/academic-years (Get Academic Years Metadata)', () => {
    test('returns configuration metadata with current session', async () => {
      const res = await request(server)
        .get('/api/v1/admin/academic-years')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('currentAcademicYear');
      expect(res.body.data).toHaveProperty('availableAcademicYears');
    });
  });
});
