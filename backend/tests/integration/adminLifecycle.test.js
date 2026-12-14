process.env.NODE_ENV = 'test';

const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { app } = require('../../server');
const User = require('../../models/User');
const AuditLog = require('../../models/AuditLog');
const { getMongoUri } = require('../../utils/mongoUri');

// Mock email service to prevent transport connection failure during tests
jest.mock('../../utils/emailService', () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue(true),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(true),
  sendRegistrationInviteEmail: jest.fn().mockResolvedValue(true),
  verifyConnection: jest.fn().mockResolvedValue(true)
}));

describe('AttendX Admin Account Lifecycle Management Integration Suite', () => {
  let server;
  let adminUser;
  let anotherAdminUser;
  let adminToken;
  let anotherAdminToken;
  let studentUser;
  let studentToken;
  let facultyUser;
  let facultyToken;
  let pendingUser1;
  let pendingUser2;
  let pendingUser3;

  beforeAll(async () => {
    // Connect to test database
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-lifecycle');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    // Clean up collection users, audit logs, branches & departments
    await User.deleteMany({});
    await AuditLog.deleteMany({});
    await mongoose.model('Branch').deleteMany({});
    await mongoose.model('Department').deleteMany({});

    // Seed dummy department
    const Department = mongoose.model('Department');
    const dummyDept = new Department({ name: 'Dummy Department', code: 'DUMMY' });
    await dummyDept.save();

    // Seed test branch
    const Branch = mongoose.model('Branch');
    const testBranch = new Branch({ name: 'Computer Science Engineering', code: 'CSE', department: dummyDept._id });
    await testBranch.save();

    // Helper to save user with bcrypted password
    const createTestUser = async (data, overrides = {}) => {
      const hashed = data.password ? await bcrypt.hash(data.password, 12) : undefined;
      const user = new User({
        ...data,
        password: hashed,
        isWhitelisted: overrides.isWhitelisted !== undefined ? overrides.isWhitelisted : true,
        isActive: overrides.isActive !== undefined ? overrides.isActive : true,
        isPending: overrides.isPending !== undefined ? overrides.isPending : false,
        isVerified: true
      });
      return await user.save();
    };

    // Seed Admin 1
    adminUser = await createTestUser({
      email: 'admin1@lifecycle.test',
      password: 'AdminPassword@123',
      role: 'admin',
      isSystemAdmin: true,
      profile: { fullName: 'Admin One', employeeId: 'ADM-001' }
    });

    // Seed Admin 2 (for self action checks)
    anotherAdminUser = await createTestUser({
      email: 'admin2@lifecycle.test',
      password: 'AdminPassword@123',
      role: 'admin',
      isSystemAdmin: false,
      profile: { fullName: 'Admin Two', employeeId: 'ADM-002' }
    });

    // Seed Student
    studentUser = await createTestUser({
      email: 'student@lifecycle.test',
      password: 'StudentPassword@123',
      role: 'student',
      profile: { fullName: 'Student User', rollNumber: 'STU-001', branch: testBranch._id, semester: 1 }
    });

    // Seed Faculty
    facultyUser = await createTestUser({
      email: 'faculty@lifecycle.test',
      password: 'FacultyPassword@123',
      role: 'faculty',
      profile: { fullName: 'Faculty User', employeeId: 'FAC-001' }
    });

    // Seed pending users
    pendingUser1 = await createTestUser({
      email: 'pending1@lifecycle.test',
      role: 'student',
      profile: { fullName: 'Pending Student One', rollNumber: 'STU-P01', branch: testBranch._id, semester: 1 }
    }, { isPending: true });

    pendingUser2 = await createTestUser({
      email: 'pending2@lifecycle.test',
      role: 'faculty',
      profile: { fullName: 'Pending Faculty Two', employeeId: 'FAC-P02' }
    }, { isPending: true });

    pendingUser3 = await createTestUser({
      email: 'pending3@lifecycle.test',
      role: 'student',
      profile: { fullName: 'Pending Student Three', rollNumber: 'STU-P03', branch: testBranch._id, semester: 1 }
    }, { isPending: true });

    // Generate tokens
    const config = require('../../config');
    const secret = config.jwt.secret;

    adminToken = jwt.sign({ userId: adminUser._id }, secret, { expiresIn: '1h' });
    anotherAdminToken = jwt.sign({ userId: anotherAdminUser._id }, secret, { expiresIn: '1h' });
    studentToken = jwt.sign({ userId: studentUser._id }, secret, { expiresIn: '1h' });
    facultyToken = jwt.sign({ userId: facultyUser._id }, secret, { expiresIn: '1h' });
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  describe('GET /api/v1/admin/users/pending (Pending List)', () => {
    it('returns pending users list', async () => {
      const res = await request(app)
        .get('/api/v1/admin/users/pending')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.users).toHaveLength(3);
      expect(res.body.data.totalUsers).toBe(3);
    });

    it('supports pagination limit & page parameters', async () => {
      const res = await request(app)
        .get('/api/v1/admin/users/pending?limit=2&page=1')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.users).toHaveLength(2);
      expect(res.body.data.totalPages).toBe(2);
      expect(res.body.data.currentPage).toBe(1);
    });

    it('supports search query matching email/name', async () => {
      const res = await request(app)
        .get('/api/v1/admin/users/pending?search=Pending Student One')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.users).toHaveLength(1);
      expect(res.body.data.users[0].email).toBe('pending1@lifecycle.test');
    });
  });

  describe('PATCH /api/v1/admin/users/:id/approve (Approve)', () => {
    it('successfully approves a pending user', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${pendingUser1._id}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const approvedUser = await User.findById(pendingUser1._id);
      expect(approvedUser.isPending).toBe(false);
      expect(approvedUser.isActive).toBe(true);
      expect(approvedUser.approvedBy.toString()).toBe(adminUser._id.toString());
    });

    it('blocks self-approval', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${adminUser._id}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('self-approval');
    });

    it('rejects state transition if already approved', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${pendingUser1._id}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('already approved');
    });

    it('denies access to student role', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${pendingUser2._id}/approve`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(403);
    });

    it('denies access to faculty role', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${pendingUser2._id}/approve`)
        .set('Authorization', `Bearer ${facultyToken}`);

      expect(res.status).toBe(403);
    });

    it('rejects invalid ObjectId ID format', async () => {
      const res = await request(app)
        .patch('/api/v1/admin/users/invalid-id/approve')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
    });
  });

  describe('PATCH /api/v1/admin/users/:id/reject (Reject)', () => {
    it('successfully rejects a pending user with rejection reason', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${pendingUser2._id}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Incorrect academic docs provided.' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const rejectedUser = await User.findById(pendingUser2._id);
      expect(rejectedUser.isPending).toBe(false);
      expect(rejectedUser.isRejected).toBe(true);
      expect(rejectedUser.isActive).toBe(false);
      expect(rejectedUser.rejectionReason).toBe('Incorrect academic docs provided.');
    });

    it('requires a rejection reason', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${pendingUser3._id}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: '' });

      expect(res.status).toBe(400);
    });

    it('rejects state transition if already rejected', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${pendingUser2._id}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Already rejected reason.' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('already rejected');
    });
  });

  describe('PATCH /api/v1/admin/users/:id/deactivate (Deactivate)', () => {
    it('successfully deactivates active account', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${studentUser._id}/deactivate`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const deactivatedUser = await User.findById(studentUser._id);
      expect(deactivatedUser.isActive).toBe(false);
    });

    it('blocks login for deactivated account', async () => {
      const res = await request(app)
        .get('/api/student/dashboard')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(401);
      expect(res.body.message).toContain('deactivated');
    });

    it('rejects deactivating an already deactivated account', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${studentUser._id}/deactivate`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('already deactivated');
    });

    it('blocks self deactivation', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${adminUser._id}/deactivate`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Admins cannot deactivate');
    });
  });

  describe('PATCH /api/v1/admin/users/:id/reactivate (Reactivate)', () => {
    it('successfully reactivates deactivated account', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${studentUser._id}/reactivate`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const activeUser = await User.findById(studentUser._id);
      expect(activeUser.isActive).toBe(true);
    });

    it('restores login capability', async () => {
      const res = await request(app)
        .get('/api/student/dashboard')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
    });
  });

  describe('PATCH /api/v1/admin/users/:id/lock (Lock)', () => {
    it('successfully locks user temporarily', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${studentUser._id}/lock`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Spamming actions', minutes: 10 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const lockedUser = await User.findById(studentUser._id);
      expect(lockedUser.accountLockedUntil).toBeDefined();
      expect(new Date(lockedUser.accountLockedUntil) > new Date()).toBe(true);
    });

    it('blocks login for locked account', async () => {
      const res = await request(app)
        .get('/api/student/dashboard')
        .set('Authorization', `Bearer ${studentToken}`);

      // The canLogin method blocks login when accountLockedUntil is in the future,
      // resulting in LOGIN_UNAUTHORIZED (401)
      expect(res.status).toBe(401);
      expect(res.body.message).toContain('not authorized for login');
    });

    it('rejects locking already locked user', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${studentUser._id}/lock`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Lock again', minutes: 10 });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('already locked');
    });
  });

  describe('PATCH /api/v1/admin/users/:id/unlock (Unlock)', () => {
    it('successfully unlocks user account', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${studentUser._id}/unlock`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);

      const unlockedUser = await User.findById(studentUser._id);
      expect(unlockedUser.accountLockedUntil).toBeNull();
    });

    it('restores login capabilities after unlock', async () => {
      const res = await request(app)
        .get('/api/student/dashboard')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
    });
  });

  describe('Audit logs verification', () => {
    it('records audit logs for approve, reject, deactivate, lock and unlock actions', async () => {
      const logs = await AuditLog.find({}).sort({ createdAt: -1 });

      const actions = logs.map(l => l.action);
      expect(actions).toContain('approve');
      expect(actions).toContain('reject');
      expect(actions).toContain('deactivate');
      expect(actions).toContain('lock');
      expect(actions).toContain('unlock');

      const lockLog = logs.find(l => l.action === 'lock');
      expect(lockLog.performedBy.toString()).toBe(adminUser._id.toString());
      expect(lockLog.targetUser.toString()).toBe(studentUser._id.toString());
      expect(lockLog.reason).toBe('Spamming actions');
      expect(lockLog.metadata.get('lockDurationMinutes')).toBe(10);
    });
  });

  describe('Security console APIs', () => {
    it('sends a registration invitation only for whitelisted accounts', async () => {
      const { sendRegistrationInviteEmail } = require('../../utils/emailService');
      const invitee = await User.create({
        email: 'invited-student@lifecycle.test',
        role: 'student',
        isWhitelisted: true,
        isPending: true,
        isActive: true,
        profile: { fullName: 'Invited Student' }
      });
      const response = await request(app)
        .post(`/api/v1/admin/users/${invitee._id}/invite`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(sendRegistrationInviteEmail).toHaveBeenCalledWith(
        invitee.email,
        invitee.profile.fullName,
        'student'
      );
      await User.deleteOne({ _id: invitee._id });
    });

    it('lists audit events and allows admins to revoke a trusted device without exposing its fingerprint', async () => {
      const student = await User.findById(studentUser._id);
      student.trustedDevices = [{
        fingerprint: 'private-device-fingerprint-123456',
        deviceName: 'Test laptop',
        isApproved: true
      }];
      await student.save({ validateBeforeSave: false });

      const auditResponse = await request(app)
        .get('/api/v1/admin/audit-logs?limit=10')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(Array.isArray(auditResponse.body.data)).toBe(true);

      const devicesResponse = await request(app)
        .get('/api/v1/admin/trusted-devices')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      const device = devicesResponse.body.data.find(item => item.userId === String(studentUser._id));
      expect(device).toBeDefined();
      expect(device.fingerprintSuffix).toBe('123456');
      expect(device.fingerprint).toBeUndefined();

      await request(app)
        .patch(`/api/v1/admin/trusted-devices/${studentUser._id}/${device.deviceId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isApproved: false })
        .expect(200);

      const updatedStudent = await User.findById(studentUser._id);
      expect(updatedStudent.trustedDevices[0].isApproved).toBe(false);
      await expect(AuditLog.exists({
        action: 'trusted_device_revoked',
        targetUser: studentUser._id,
        performedBy: adminUser._id
      })).resolves.toBeTruthy();
    });
  });

  describe('Security & Token Checks', () => {
    it('denies access with expired or malformed JWT token', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${studentUser._id}/deactivate`)
        .set('Authorization', 'Bearer malformed-token-string');

      expect(res.status).toBe(401);
    });

    it('denies access with missing JWT token', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${studentUser._id}/deactivate`);

      expect(res.status).toBe(401);
    });
  });
});
