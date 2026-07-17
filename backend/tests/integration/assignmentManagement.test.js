process.env.NODE_ENV = 'test';

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { app } = require('../../server');
const User = require('../../models/User');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const Subject = require('../../models/Subject');
const TeachingAssignment = require('../../models/TeachingAssignment');
const AuditLog = require('../../models/AuditLog');
const { getMongoUri } = require('../../utils/mongoUri');

jest.mock('../../utils/emailService', () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue(true),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(true),
  verifyConnection: jest.fn().mockResolvedValue(true)
}));

describe('AttendX Academic Assignment Engine Integration Suite', () => {
  let server;
  let adminToken;
  let facultyToken;
  let adminUser;
  let facultyUser;
  let inactiveFacultyUser;
  let testDept;
  let otherDept;
  let testBranch;
  let otherBranch;
  let testSubject;
  let otherSubject;
  let testAssignment;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-assignments');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    await User.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});
    await TeachingAssignment.deleteMany({});
    await AuditLog.deleteMany({});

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
      email: 'admin.assignment@attendx.test',
      password: 'AdminPassword@123',
      role: 'admin',
      isSystemAdmin: true,
      profile: { fullName: 'Admin User', employeeId: 'ADM105' }
    });

    facultyUser = await createTestUser({
      email: 'faculty.assignment@attendx.test',
      password: 'FacultyPassword@123',
      role: 'faculty',
      profile: { fullName: 'Faculty One', employeeId: 'FAC105', department: 'CSD' }
    });

    inactiveFacultyUser = await createTestUser({
      email: 'inactive.faculty@attendx.test',
      password: 'FacultyPassword@123',
      role: 'faculty',
      isActive: false,
      profile: { fullName: 'Inactive Faculty', employeeId: 'FAC106', department: 'CSD' }
    });

    server = app;

    // Login users to get tokens
    const adminLogin = await request(server)
      .post('/api/auth/login')
      .send({ email: 'admin.assignment@attendx.test', password: 'AdminPassword@123', role: 'admin' });
    adminToken = adminLogin.body?.data?.token || adminLogin.body?.token;

    const facultyLogin = await request(server)
      .post('/api/auth/login')
      .send({ email: 'faculty.assignment@attendx.test', password: 'FacultyPassword@123', role: 'faculty' });
    facultyToken = facultyLogin.body?.data?.token || facultyLogin.body?.token;

    // Seed departments
    testDept = new Department({ name: 'CS Department', code: 'CSD', isActive: true });
    await testDept.save();

    otherDept = new Department({ name: 'ECE Department', code: 'ECED', isActive: true });
    await otherDept.save();

    // Seed branches
    testBranch = new Branch({ name: 'Computer Engineering', code: 'CE', department: testDept._id, duration: 4, isActive: true });
    await testBranch.save();

    otherBranch = new Branch({ name: 'Electronics Engineering', code: 'EE', department: otherDept._id, duration: 4, isActive: true });
    await otherBranch.save();

    // Seed subjects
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

    otherSubject = new Subject({
      name: 'Microprocessors',
      code: 'EEMP301',
      branch: otherBranch._id,
      year: 3,
      semester: 5,
      credits: 4,
      academicYear: '2025-2026',
      isActive: true,
      createdBy: adminUser._id
    });
    await otherSubject.save();
  });

  afterAll(async () => {
    await User.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});
    await TeachingAssignment.deleteMany({});
    await AuditLog.deleteMany({});
    await mongoose.connection.close();
  });

  describe('POST /api/v1/admin/assignments (Create Assignment)', () => {
    test('rejects request if unauthorized (faculty role)', async () => {
      const res = await request(server)
        .post('/api/v1/admin/assignments')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({
          faculty: facultyUser._id,
          department: testDept._id,
          branch: testBranch._id,
          subject: testSubject._id,
          year: 3,
          semester: 6,
          academicYear: '2025-2026'
        });
      expect(res.status).toBe(403);
    });

    test('fails to create assignment for inactive faculty member', async () => {
      const res = await request(server)
        .post('/api/v1/admin/assignments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          faculty: inactiveFacultyUser._id,
          department: testDept._id,
          branch: testBranch._id,
          subject: testSubject._id,
          year: 3,
          semester: 6,
          academicYear: '2025-2026'
        });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('active');
    });

    test('fails to create assignment if faculty department boundary is crossed without override option', async () => {
      const res = await request(server)
        .post('/api/v1/admin/assignments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          faculty: facultyUser._id,
          department: otherDept._id,
          branch: otherBranch._id,
          subject: otherSubject._id,
          year: 3,
          semester: 5,
          academicYear: '2025-2026',
          allowOutsideDepartment: false
        });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message.toLowerCase()).toContain('outside');
    });

    test('creates assignment successfully with valid entities and registers audit log', async () => {
      const res = await request(server)
        .post('/api/v1/admin/assignments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          faculty: facultyUser._id,
          department: testDept._id,
          branch: testBranch._id,
          subject: testSubject._id,
          year: 3,
          semester: 6,
          academicYear: '2025-2026'
        });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignment).toBeDefined();
      testAssignment = res.body.data.assignment;

      // Verify AuditLog
      const audit = await AuditLog.findOne({ action: 'create', targetUser: facultyUser._id });
      expect(audit).toBeDefined();
      expect(audit.performedBy.toString()).toBe(adminUser._id.toString());
    });

    test('fails to create duplicate active assignment', async () => {
      const res = await request(server)
        .post('/api/v1/admin/assignments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          faculty: facultyUser._id,
          department: testDept._id,
          branch: testBranch._id,
          subject: testSubject._id,
          year: 3,
          semester: 6,
          academicYear: '2025-2026'
        });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('already exists');
    });
  });

  describe('GET /api/v1/admin/assignments (List Assignments)', () => {
    test('lists assignments with pagination and sorting', async () => {
      const res = await request(server)
        .get('/api/v1/admin/assignments?page=1&limit=5')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignments).toBeInstanceOf(Array);
      expect(res.body.data.pagination).toBeDefined();
    });

    test('filters list by academicYear and status', async () => {
      const res = await request(server)
        .get('/api/v1/admin/assignments?status=active&academicYear=2025-2026')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignments.length).toBeGreaterThan(0);
    });
  });

  describe('GET /api/v1/admin/assignments/:id (Detail)', () => {
    test('retrieves detailed assignment record', async () => {
      const res = await request(server)
        .get(`/api/v1/admin/assignments/${testAssignment.id || testAssignment._id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignment).toBeDefined();
    });
  });

  describe('PUT /api/v1/admin/assignments/:id (Update)', () => {
    test('updates assignment details', async () => {
      const res = await request(server)
        .put(`/api/v1/admin/assignments/${testAssignment.id || testAssignment._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          faculty: facultyUser._id,
          department: testDept._id,
          branch: testBranch._id,
          subject: testSubject._id,
          year: 3,
          semester: 6,
          academicYear: '2025-2026',
          room: 'LHC-201',
          division: 'A',
          batch: 'B1'
        });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignment.room).toBe('LHC-201');

      // Verify Update AuditLog
      const audit = await AuditLog.findOne({ action: 'update', targetUser: facultyUser._id });
      expect(audit).toBeDefined();
    });
  });

  describe('PATCH /api/v1/admin/assignments/:id/deactivate', () => {
    test('deactivates assignment record soft-deletion style', async () => {
      const res = await request(server)
        .patch(`/api/v1/admin/assignments/${testAssignment.id || testAssignment._id}/deactivate`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignment.isActive).toBe(false);
    });
  });

  describe('PATCH /api/v1/admin/assignments/:id/reactivate', () => {
    test('blocks reactivation if associated subject is deactivated', async () => {
      // Deactivate subject
      await Subject.findByIdAndUpdate(testSubject._id, { isActive: false });

      const res = await request(server)
        .patch(`/api/v1/admin/assignments/${testAssignment.id || testAssignment._id}/reactivate`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('active');

      // Restore subject state
      await Subject.findByIdAndUpdate(testSubject._id, { isActive: true });
    });

    test('reactivates assignment successfully', async () => {
      const res = await request(server)
        .patch(`/api/v1/admin/assignments/${testAssignment.id || testAssignment._id}/reactivate`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.assignment.isActive).toBe(true);
    });
  });
});
