process.env.NODE_ENV = 'test';

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { app } = require('../../server');
const User = require('../../models/User');
const AuditLog = require('../../models/AuditLog');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const Subject = require('../../models/Subject');
const TeachingAssignment = require('../../models/TeachingAssignment');
const { getMongoUri } = require('../../utils/mongoUri');
const config = require('../../config');

jest.mock('../../utils/emailService', () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue(true),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(true),
  verifyConnection: jest.fn().mockResolvedValue(true)
}));

describe('AttendX Reports & Analytics Integration Suite', () => {
  let adminUser;
  let adminToken;
  let studentUser;
  let studentToken;
  let facultyUser;
  let facultyToken;
  
  let testDept;
  let testBranch;
  let testSubject;
  let testAssignment;
  let testAuditLog;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-reports');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    // Clear databases
    await User.deleteMany({});
    await AuditLog.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});
    await TeachingAssignment.deleteMany({});

    // Setup helper to create user
    const createTestUser = async (data, overrides = {}) => {
      const hashed = data.password ? await bcrypt.hash(data.password, 12) : undefined;
      const user = new User({
        ...data,
        password: hashed,
        isWhitelisted: true,
        isActive: overrides.isActive !== undefined ? overrides.isActive : true,
        isPending: overrides.isPending !== undefined ? overrides.isPending : false,
        isRejected: overrides.isRejected !== undefined ? overrides.isRejected : false,
        isVerified: true
      });
      return await user.save();
    };

    // Admin
    adminUser = await createTestUser({
      email: 'admin@reports.test',
      password: 'AdminPassword@123',
      role: 'admin',
      isSystemAdmin: true,
      profile: { fullName: 'Admin User', employeeId: 'ADM-888' }
    });
    
    const secret = config.jwt?.secret || 'test_jwt_secret';
    adminToken = jwt.sign({ userId: adminUser._id, role: 'admin' }, secret, { expiresIn: '1h' });

    // Create models data
    testDept = new Department({ name: 'Computer Science Department', code: 'CSD' });
    await testDept.save();

    testBranch = new Branch({ name: 'Software Engineering', code: 'SWE', department: testDept._id });
    await testBranch.save();

    testSubject = new Subject({ 
      name: 'Advanced Algorithms', 
      code: 'CS-401', 
      branch: testBranch._id, 
      year: 2, 
      semester: 4, 
      credits: 4, 
      academicYear: '2026-2027',
      createdBy: adminUser._id
    });
    await testSubject.save();

    // Faculty
    facultyUser = await createTestUser({
      email: 'faculty@reports.test',
      password: 'FacultyPassword@123',
      role: 'faculty',
      profile: { fullName: 'Faculty User', employeeId: 'FAC-888', department: 'CSD' }
    });
    facultyToken = jwt.sign({ userId: facultyUser._id, role: 'faculty' }, secret, { expiresIn: '1h' });

    // Student
    studentUser = await createTestUser({
      email: 'student@reports.test',
      password: 'StudentPassword@123',
      role: 'student',
      profile: { fullName: 'Student User', rollNumber: 'STU-888', branch: testBranch._id, semester: 4 }
    });
    studentToken = jwt.sign({ userId: studentUser._id, role: 'student' }, secret, { expiresIn: '1h' });

    // Save teaching assignment
    testAssignment = new TeachingAssignment({
      faculty: facultyUser._id,
      department: testDept._id,
      branch: testBranch._id,
      subject: testSubject._id,
      year: 2,
      semester: 4,
      academicYear: '2026-2027',
      room: 'L-101',
      division: 'A',
      batch: 'B1',
      isActive: true,
      createdBy: adminUser._id
    });
    await testAssignment.save();

    // Save lifecycle audits
    testAuditLog = new AuditLog({
      action: 'approve',
      performedBy: adminUser._id,
      targetUser: studentUser._id,
      reason: 'Verified documentations and descriptors',
      ipAddress: '127.0.0.1',
      userAgent: 'Mozilla/Test'
    });
    await testAuditLog.save();
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  describe('Authorization Checks', () => {
    it('should reject requests without a token', async () => {
      const res = await request(app).get('/api/v1/admin/reports/overview');
      expect(res.status).toBe(401);
    });

    it('should reject requests from non-admin roles (faculty)', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/overview')
        .set('Authorization', `Bearer ${facultyToken}`);
      expect(res.status).toBe(403);
    });

    it('should reject requests from non-admin roles (student)', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/overview')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/v1/admin/reports/overview', () => {
    it('should retrieve overall counts for administrative resources', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/overview')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.summary.totalUsers).toBe(3);
      expect(res.body.data.summary.students).toBe(1);
      expect(res.body.data.summary.faculty).toBe(1);
      expect(res.body.data.summary.departments).toBe(1);
      expect(res.body.data.summary.branches).toBe(1);
      expect(res.body.data.summary.subjects).toBe(1);
      expect(res.body.data.summary.teachingAssignments).toBe(1);
      expect(res.body.data.summary.academicYears).toBe(1);
    });
  });

  describe('GET /api/v1/admin/reports/users', () => {
    it('should list users with projection and pagination', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/users')
        .query({ page: 1, limit: 2 })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.users.length).toBe(2);
      expect(res.body.data.pagination.total).toBe(3);
      // Validate projection hides password/face descriptors
      const u = res.body.data.users[0];
      expect(u.password).toBeUndefined();
      expect(u.faceDescriptor).toBeUndefined();
      expect(u.faceDescriptors).toBeUndefined();
      expect(u.faceData).toBeUndefined();
    });

    it('should support CSV format download', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/users')
        .query({ format: 'csv' })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.text).toContain('Full Name');
      expect(res.text).toContain('Email');
      expect(res.text).toContain('Role');
      expect(res.text).toContain('admin@reports.test');
    });

    it('should support token retrieval via query parameter', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/users')
        .query({ format: 'csv', token: adminToken });

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
    });

    it('should filter by role student', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/users')
        .query({ role: 'student' })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.body.data.users.length).toBe(1);
      expect(res.body.data.users[0].email).toBe('student@reports.test');
    });
  });

  describe('GET /api/v1/admin/reports/academic', () => {
    it('should retrieve academic subjects reports', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/academic')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.subjects.length).toBe(1);
      expect(res.body.data.subjects[0].name).toBe('Advanced Algorithms');
    });

    it('should support CSV export', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/academic')
        .query({ format: 'csv' })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.text).toContain('Subject Name');
      expect(res.text).toContain('Subject Code');
    });
  });

  describe('GET /api/v1/admin/reports/assignments', () => {
    it('should retrieve assignments reports list', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/assignments')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.assignments.length).toBe(1);
    });
  });

  describe('GET /api/v1/admin/reports/lifecycle', () => {
    it('should retrieve lifecycle action logs', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/lifecycle')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.logs.length).toBe(1);
      expect(res.body.data.logs[0].action).toBe('approve');
      expect(res.body.data.logs[0].reason).toContain('descriptors');
    });
  });

  describe('GET /api/v1/admin/reports/system', () => {
    it('should retrieve health status', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/system')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('healthy');
      expect(res.body.data.database).toBe('connected');
    });
  });

  describe('Chart Aggregation APIs', () => {
    it('should aggregate users by role', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/charts/users-by-role')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const studentData = res.body.data.find(d => d.name === 'student');
      expect(studentData.value).toBe(1);
    });

    it('should aggregate assignments by semester', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/charts/assignments-by-semester')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data[0].name).toBe('Semester 4');
      expect(res.body.data[0].value).toBe(1);
    });
  });
});
