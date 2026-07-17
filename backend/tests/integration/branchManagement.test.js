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

describe('AttendX Branch Management Integration Suite', () => {
  let server;
  let adminUser;
  let adminToken;
  let studentToken;
  let testDept;
  let testBranch1;
  let testBranch2;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-branch');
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

    // Seed department & branches first
    testDept = new Department({ name: 'Computer Science Department', code: 'CSD' });
    await testDept.save();

    testBranch1 = new Branch({ name: 'Computer Science Engineering', code: 'CSE', department: testDept._id, duration: 4 });
    await testBranch1.save();
    testBranch2 = new Branch({ name: 'Information Technology', code: 'IT', department: testDept._id, duration: 4 });
    await testBranch2.save();

    adminUser = await createTestUser({
      email: 'admin.branch@attendx.test',
      password: 'AdminPassword@123',
      role: 'admin',
      isSystemAdmin: true,
      profile: { fullName: 'Admin Branch', employeeId: 'ADM102' }
    });

    await createTestUser({
      email: 'student.branch@attendx.test',
      password: 'StudentPassword@123',
      role: 'student',
      profile: { fullName: 'Student Branch', rollNumber: 'STU102', branch: testBranch1._id, semester: 1 }
    });

    server = app;

    // Login admin
    const loginAdmin = await request(server)
      .post('/api/auth/login')
      .send({ email: 'admin.branch@attendx.test', password: 'AdminPassword@123', role: 'admin' });
    adminToken = loginAdmin.body?.data?.token || loginAdmin.body?.token;

    // Login student
    const loginStudent = await request(server)
      .post('/api/auth/login')
      .send({ email: 'student.branch@attendx.test', password: 'StudentPassword@123', role: 'student' });
    studentToken = loginStudent.body?.data?.token || loginStudent.body?.token;
  });

  afterAll(async () => {
    await User.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});
    await mongoose.connection.close();
  });

  describe('POST /api/v1/admin/branches (Create Branch)', () => {
    test('creates a branch with valid payload and department', async () => {
      const res = await request(server)
        .post('/api/v1/admin/branches')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Data Science Engineering',
          code: 'DSE',
          department: testDept._id.toString(),
          duration: 4,
          description: 'Specialization in Data Science'
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.branch.name).toBe('Data Science Engineering');
      const deptVal = res.body.data.branch.department._id || res.body.data.branch.department;
      expect(deptVal.toString()).toBe(testDept._id.toString());
    });

    test('rejects creation if department is not found or invalid', async () => {
      await request(server)
        .post('/api/v1/admin/branches')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Artificial Intelligence',
          code: 'AIML',
          department: new mongoose.Types.ObjectId().toString(),
          duration: 4
        })
        .expect(400);
    });

    test('rejects duplicate branch code', async () => {
      await request(server)
        .post('/api/v1/admin/branches')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'CS duplicate branch',
          code: 'CSE',
          department: testDept._id.toString(),
          duration: 4
        })
        .expect(400);
    });
  });

  describe('GET /api/v1/admin/branches (List Branches)', () => {
    test('lists branches with paginated list and populated department fields', async () => {
      const res = await request(server)
        .get('/api/v1/admin/branches')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ page: 1, limit: 10 })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.branches.length).toBeGreaterThanOrEqual(3);
      expect(res.body.data.branches[0].department).toHaveProperty('name');
    });

    test('filters list by department ref', async () => {
      const res = await request(server)
        .get('/api/v1/admin/branches')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ department: testDept._id.toString() })
        .expect(200);

      const allMatch = res.body.data.branches.every(b => b.department._id.toString() === testDept._id.toString());
      expect(allMatch).toBe(true);
    });
  });

  describe('PUT /api/v1/admin/branches/:id (Update Branch)', () => {
    test('updates branch details', async () => {
      const res = await request(server)
        .put(`/api/v1/admin/branches/${testBranch2._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Information Technology Engineering',
          code: 'ITE',
          department: testDept._id.toString(),
          duration: 4
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.branch.code).toBe('ITE');
    });
  });

  describe('PATCH /api/v1/admin/branches/:id/deactivate (Deactivate Branch)', () => {
    test('deactivates branch successfully if there are no active subjects', async () => {
      const res = await request(server)
        .patch(`/api/v1/admin/branches/${testBranch1._id}/deactivate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.branch.isActive).toBe(false);
    });

    test('rejects deactivation if active subjects belong to the branch', async () => {
      // Create active subject on testBranch2
      const activeSubject = new Subject({
        name: 'Web Technologies',
        code: 'CSWT301',
        branch: testBranch2._id,
        year: 2,
        semester: 3,
        credits: 3,
        academicYear: '2025-2026',
        isActive: true,
        createdBy: adminUser._id
      });
      await activeSubject.save();

      const res = await request(server)
        .patch(`/api/v1/admin/branches/${testBranch2._id}/deactivate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Active subjects');
    });
  });

  describe('PATCH /api/v1/admin/branches/:id/reactivate (Reactivate Branch)', () => {
    test('successfully reactivates deactivated branch', async () => {
      const res = await request(server)
        .patch(`/api/v1/admin/branches/${testBranch1._id}/reactivate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.branch.isActive).toBe(true);
    });
  });
});
