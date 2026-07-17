process.env.NODE_ENV = 'test';

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { app } = require('../../server');
const User = require('../../models/User');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const { getMongoUri } = require('../../utils/mongoUri');

jest.mock('../../utils/emailService', () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue(true),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(true),
  verifyConnection: jest.fn().mockResolvedValue(true)
}));

describe('AttendX Department Management Integration Suite', () => {
  let server;
  let adminToken;
  let studentToken;
  let testDept1;
  let testDept2;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-dept');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    await User.deleteMany({});
    // Seed departments first so branch can reference one
    testDept1 = new Department({ name: 'Computer Science Department', code: 'CSD', description: 'CS courses' });
    await testDept1.save();
    testDept2 = new Department({ name: 'Electrical Engineering Department', code: 'EED', description: 'EE courses' });
    await testDept2.save();

    // Seed temporary branch for student validation
    const tempBranch = new Branch({ name: 'Temp Branch', code: 'TBR', department: testDept1._id });
    await tempBranch.save();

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

    await createTestUser({
      email: 'admin.dept@attendx.test',
      password: 'AdminPassword@123',
      role: 'admin',
      isSystemAdmin: true,
      profile: { fullName: 'Admin Dept', employeeId: 'ADM101' }
    });

    await createTestUser({
      email: 'student.dept@attendx.test',
      password: 'StudentPassword@123',
      role: 'student',
      profile: { fullName: 'Student Dept', rollNumber: 'STU101', branch: tempBranch._id, semester: 1 }
    });

    server = app;

    // Login admin
    const loginAdmin = await request(server)
      .post('/api/auth/login')
      .send({ email: 'admin.dept@attendx.test', password: 'AdminPassword@123', role: 'admin' });
    adminToken = loginAdmin.body?.data?.token || loginAdmin.body?.token;

    // Login student
    const loginStudent = await request(server)
      .post('/api/auth/login')
      .send({ email: 'student.dept@attendx.test', password: 'StudentPassword@123', role: 'student' });
    studentToken = loginStudent.body?.data?.token || loginStudent.body?.token;

  });

  afterAll(async () => {
    await User.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await mongoose.connection.close();
  });

  describe('Authorization checks', () => {
    test('rejects request if token is missing', async () => {
      await request(server)
        .get('/api/v1/admin/departments')
        .expect(401);
    });

    test('rejects request if user is not admin', async () => {
      await request(server)
        .get('/api/v1/admin/departments')
        .set('Authorization', `Bearer ${studentToken}`)
        .expect(403);
    });
  });

  describe('POST /api/v1/admin/departments (Create Department)', () => {
    test('creates a new department with valid payload', async () => {
      const res = await request(server)
        .post('/api/v1/admin/departments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Mechanical Engineering Department',
          code: 'MED',
          description: 'Mechanical courses'
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.department.name).toBe('Mechanical Engineering Department');
      expect(res.body.data.department.code).toBe('MED');
    });

    test('rejects creation if name or code is missing', async () => {
      await request(server)
        .post('/api/v1/admin/departments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Physics Department' })
        .expect(400);
    });

    test('rejects duplicate code for active departments', async () => {
      await request(server)
        .post('/api/v1/admin/departments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Computer Engineering Department',
          code: 'CSD'
        })
        .expect(400);
    });
  });

  describe('GET /api/v1/admin/departments (List Departments)', () => {
    test('returns departments list with paginated format', async () => {
      const res = await request(server)
        .get('/api/v1/admin/departments')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ page: 1, limit: 2 })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.departments.length).toBe(2);
      expect(res.body.data.totalDepartments).toBeGreaterThanOrEqual(3);
    });

    test('filters list by status', async () => {
      const res = await request(server)
        .get('/api/v1/admin/departments')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ isActive: 'true' })
        .expect(200);

      const allActive = res.body.data.departments.every(d => d.isActive === true);
      expect(allActive).toBe(true);
    });

    test('searches departments by name/code query', async () => {
      const res = await request(server)
        .get('/api/v1/admin/departments')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ search: 'electrical' })
        .expect(200);

      expect(res.body.data.departments.length).toBe(1);
      expect(res.body.data.departments[0].code).toBe('EED');
    });
  });

  describe('GET /api/v1/admin/departments/:id (Get Department Details)', () => {
    test('returns exact department details', async () => {
      const res = await request(server)
        .get(`/api/v1/admin/departments/${testDept1._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.department.code).toBe('CSD');
    });

    test('returns 404 for invalid ObjectId format', async () => {
      await request(server)
        .get('/api/v1/admin/departments/123456789012')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);
    });
  });

  describe('PUT /api/v1/admin/departments/:id (Update Department)', () => {
    test('updates target department details', async () => {
      const res = await request(server)
        .put(`/api/v1/admin/departments/${testDept2._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Power & Electrical Engineering Department',
          code: 'EED',
          description: 'EE & Power courses'
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.department.name).toBe('Power & Electrical Engineering Department');
    });

    test('prevents updating to code duplicate of another department', async () => {
      await request(server)
        .put(`/api/v1/admin/departments/${testDept2._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Electrical Engineering Department',
          code: 'CSD'
        })
        .expect(400);
    });
  });

  describe('PATCH /api/v1/admin/departments/:id/deactivate (Deactivate)', () => {
    test('successfully deactivates department if there are no active branches', async () => {
      // Create a fresh branch-free department
      const cleanDept = new Department({ name: 'Clean Department', code: 'CLND' });
      await cleanDept.save();

      const res = await request(server)
        .patch(`/api/v1/admin/departments/${cleanDept._id}/deactivate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.department.isActive).toBe(false);

      // Reactivate this department in the next assertions block by keeping cleanDept available
      const reactivateRes = await request(server)
        .patch(`/api/v1/admin/departments/${cleanDept._id}/reactivate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(reactivateRes.body.success).toBe(true);
      expect(reactivateRes.body.data.department.isActive).toBe(true);
    });

    test('prevents deactivating department if active branches depend on it', async () => {
      // Create branch referencing testDept2
      const testBranch = new Branch({
        name: 'EE Power branch',
        code: 'EEPB',
        department: testDept2._id,
        isActive: true
      });
      await testBranch.save();

      const res = await request(server)
        .patch(`/api/v1/admin/departments/${testDept2._id}/deactivate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Active branches');
    });
  });

  describe('PATCH /api/v1/admin/departments/:id/reactivate (Reactivate)', () => {
    test('successfully reactivates deactivated department', async () => {
      const cleanDept2 = new Department({ name: 'Clean Department 2', code: 'CLND2' });
      await cleanDept2.save();

      // Deactivate first
      await request(server)
        .patch(`/api/v1/admin/departments/${cleanDept2._id}/deactivate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const res = await request(server)
        .patch(`/api/v1/admin/departments/${cleanDept2._id}/reactivate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.department.isActive).toBe(true);
    });
  });
});
