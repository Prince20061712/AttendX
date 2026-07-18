const mongoose = require('mongoose');
const request = require('supertest');
const { app } = require('../../server');
const User = require('../../models/User');
const AttendanceSession = require('../../models/AttendanceSession');
const QRChallenge = require('../../models/QRChallenge');
const { getMongoUri } = require('../../utils/mongoUri');
const jwt = require('jsonwebtoken');
const config = require('../../config');

jest.setTimeout(30000);

describe('QR Generation Engine API', () => {
  let adminToken, facultyToken, faculty2Token;
  let adminUser, facultyUser, facultyUser2;
  let sessionId, endedSessionId;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-qr');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    // Clean DB
    await User.deleteMany({});
    await AttendanceSession.deleteMany({});
    await QRChallenge.deleteMany({});

    // Create users
    adminUser = await User.create({
      email: 'admin_qr@attendx.com',
      password: 'password123',
      role: 'admin',
      isWhitelisted: true,
      isPending: false,
      isActive: true,
      profile: { fullName: 'Admin' }
    });

    facultyUser = await User.create({
      email: 'faculty_qr@attendx.com',
      password: 'password123',
      role: 'faculty',
      isWhitelisted: true,
      isPending: false,
      isActive: true,
      profile: { fullName: 'Faculty 1' }
    });

    facultyUser2 = await User.create({
      email: 'faculty_qr2@attendx.com',
      password: 'password123',
      role: 'faculty',
      isWhitelisted: true,
      isPending: false,
      isActive: true,
      profile: { fullName: 'Faculty 2' }
    });

    // Login users to get tokens
    const adminRes = await request(app).post('/api/v1/auth/login').send({ email: adminUser.email, password: 'password123' });
    adminToken = adminRes.body.token;

    const facultyRes = await request(app).post('/api/v1/auth/login').send({ email: facultyUser.email, password: 'password123' });
    facultyToken = facultyRes.body.token;

    const faculty2Res = await request(app).post('/api/v1/auth/login').send({ email: facultyUser2.email, password: 'password123' });
    faculty2Token = faculty2Res.body.token;

    // Set config interval for testing
    config.qr.rotationInterval = 2; // 2 seconds

    const dummyId = new mongoose.Types.ObjectId();

    // Create active session for faculty 1
    const session = await AttendanceSession.create({
      faculty: facultyUser._id,
      teachingAssignment: dummyId,
      department: dummyId,
      branch: dummyId,
      subject: dummyId,
      academicYear: '2023-2024',
      semester: 3,
      division: 'A',
      status: 'ACTIVE',
      createdBy: facultyUser._id
    });
    sessionId = session._id;

    // Create ended session
    const endedSession = await AttendanceSession.create({
      faculty: facultyUser._id,
      teachingAssignment: dummyId,
      department: dummyId,
      branch: dummyId,
      subject: dummyId,
      academicYear: '2023-2024',
      semester: 3,
      division: 'A',
      status: 'ENDED',
      createdBy: facultyUser._id
    });
    endedSessionId = endedSession._id;
  });

  afterAll(async () => {
    await User.deleteMany({});
    await AttendanceSession.deleteMany({});
    await QRChallenge.deleteMany({});
    await mongoose.connection.close();
  });

  describe('POST /api/v1/faculty/attendance/sessions/:id/qr/start', () => {
    it('should fail for ended session', async () => {
      const res = await request(app)
        .post(`/api/v1/faculty/attendance/sessions/${endedSessionId}/qr/start`)
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('inactive session');
    });

    it('should fail if faculty is not owner', async () => {
      const res = await request(app)
        .post(`/api/v1/faculty/attendance/sessions/${sessionId}/qr/start`)
        .set('Authorization', `Bearer ${faculty2Token}`); // Wrong faculty
      
      expect(res.status).toBe(403);
    });

    it('should generate QR for active session', async () => {
      const res = await request(app)
        .post(`/api/v1/faculty/attendance/sessions/${sessionId}/qr/start`)
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();

      // Verify token
      const decoded = jwt.verify(res.body.data.token, config.jwt.secret);
      expect(decoded.type).toBe('attendance_qr');
      expect(decoded.sessionId).toBe(sessionId.toString());
      
      // Verify DB record
      const challenge = await QRChallenge.findOne({ session: sessionId });
      expect(challenge).toBeTruthy();
      expect(challenge.challengeId).toBe(decoded.challengeId);
    });
  });

  describe('GET /api/v1/faculty/attendance/sessions/:id/qr/current', () => {
    it('should return current QR token', async () => {
      const res = await request(app)
        .get(`/api/v1/faculty/attendance/sessions/${sessionId}/qr/current`)
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
    });

    it('should generate new QR when previous expires', async () => {
      // Fetch initial
      const res1 = await request(app)
        .get(`/api/v1/faculty/attendance/sessions/${sessionId}/qr/current`)
        .set('Authorization', `Bearer ${facultyToken}`);
      const token1 = res1.body.data.token;

      // Wait 3 seconds (expires in 2 seconds)
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Fetch new
      const res2 = await request(app)
        .get(`/api/v1/faculty/attendance/sessions/${sessionId}/qr/current`)
        .set('Authorization', `Bearer ${facultyToken}`);
      const token2 = res2.body.data.token;

      expect(token1).not.toBe(token2); // Should be different tokens
      
      const dec1 = jwt.verify(token1, config.jwt.secret, { ignoreExpiration: true });
      const dec2 = jwt.verify(token2, config.jwt.secret);
      
      expect(dec1.challengeId).not.toBe(dec2.challengeId); // New challenge
    });
  });

  describe('POST /api/v1/faculty/attendance/sessions/:id/qr/stop', () => {
    it('should stop QR and expire all active challenges', async () => {
      const res = await request(app)
        .post(`/api/v1/faculty/attendance/sessions/${sessionId}/qr/stop`)
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const challenge = await QRChallenge.findOne({ session: sessionId }).sort({ expiresAt: -1 });
      const now = new Date();
      expect(challenge.expiresAt.getTime()).toBeLessThanOrEqual(now.getTime());
    });
  });
});
