const mongoose = require('mongoose');
const request = require('supertest');
const { app } = require('../../server');
const User = require('../../models/User');
const AttendanceSession = require('../../models/AttendanceSession');
const QRChallenge = require('../../models/QRChallenge');
const TeachingAssignment = require('../../models/TeachingAssignment');
const StudentEnrollment = require('../../models/StudentEnrollment');
const Subject = require('../../models/Subject');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const { getMongoUri } = require('../../utils/mongoUri');
const jwt = require('jsonwebtoken');
const config = require('../../config');
const crypto = require('crypto');

jest.setTimeout(30000);

describe('QR Verification Engine API', () => {
  let studentToken, studentUser, facultyUser;
  let activeSessionId, endedSessionId;
  let validToken, validChallengeId;
  
  let dept, branch, subject, assignment, enrollment;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-qr-verify');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    // Clean DB
    await User.deleteMany({});
    await AttendanceSession.deleteMany({});
    await QRChallenge.deleteMany({});
    await TeachingAssignment.deleteMany({});
    await StudentEnrollment.deleteMany({});
    await Subject.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});

    // Setup base data
    dept = await Department.create({ name: 'Computer Science', code: 'CS' });
    branch = await Branch.create({ name: 'Software Engineering', code: 'SE', department: dept._id });
    subject = await Subject.create({ name: 'Database Management Systems', code: 'DBMS', department: dept._id, semester: 5 });

    // Create users
    facultyUser = await User.create({
      email: 'faculty_qr_v@attendx.com',
      password: 'password123',
      role: 'faculty',
      isWhitelisted: true,
      isPending: false,
      isActive: true,
      profile: { fullName: 'Faculty' }
    });

    studentUser = await User.create({
      email: 'student_qr_v@attendx.com',
      password: 'password123',
      role: 'student',
      isWhitelisted: true,
      isPending: false,
      isActive: true,
      profile: { fullName: 'Student' }
    });

    const studentRes = await request(app).post('/api/auth/login').send({
      email: 'student_qr_v@attendx.com',
      password: 'password123'
    });
    studentToken = studentRes.body.data.token;

    // Assignment & Enrollment
    assignment = await TeachingAssignment.create({
      faculty: facultyUser._id,
      department: dept._id,
      branch: branch._id,
      subject: subject._id,
      academicYear: '2023-2024',
      semester: 5,
      status: 'ACTIVE'
    });

    enrollment = await StudentEnrollment.create({
      student: studentUser._id,
      department: dept._id,
      branch: branch._id,
      academicYear: '2023-2024',
      semester: 5,
      status: 'ACTIVE'
    });

    // Sessions
    const activeSession = await AttendanceSession.create({
      faculty: facultyUser._id,
      teachingAssignment: assignment._id,
      department: dept._id,
      branch: branch._id,
      subject: subject._id,
      academicYear: '2023-2024',
      semester: 5,
      status: 'ACTIVE',
      createdBy: facultyUser._id
    });
    activeSessionId = activeSession._id.toString();

    const endedSession = await AttendanceSession.create({
      faculty: facultyUser._id,
      teachingAssignment: assignment._id,
      department: dept._id,
      branch: branch._id,
      subject: subject._id,
      academicYear: '2023-2024',
      semester: 5,
      status: 'ENDED',
      createdBy: facultyUser._id
    });
    endedSessionId = endedSession._id.toString();

    // Generate valid challenge
    validChallengeId = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + 60000); // +1 min
    const issuedAt = new Date();

    await QRChallenge.create({
      session: activeSessionId,
      challengeId: validChallengeId,
      issuedAt,
      expiresAt
    });

    validToken = jwt.sign({
      sessionId: activeSessionId,
      challengeId: validChallengeId,
      issuedAt: issuedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      type: 'attendance_qr'
    }, config.jwt.secret);
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  describe('POST /api/v1/student/attendance/verify-qr', () => {
    it('should successfully verify a valid QR token', async () => {
      const res = await request(app)
        .post('/api/v1/student/attendance/verify-qr')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ token: validToken });

      expect(res.status).toBe(200);
      expect(res.body.valid).toBe(true);
      expect(res.body.nextStep).toBe('FACE_VERIFICATION');
      expect(res.body.session).toBeDefined();
    });

    it('should reject with INVALID_TOKEN if no token provided', async () => {
      const res = await request(app)
        .post('/api/v1/student/attendance/verify-qr')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.valid).toBe(false);
      expect(res.body.code).toBe('INVALID_TOKEN');
    });

    it('should reject with INVALID_SIGNATURE if token is modified', async () => {
      const modifiedToken = validToken.slice(0, -5) + 'xxxxx';
      
      const res = await request(app)
        .post('/api/v1/student/attendance/verify-qr')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ token: modifiedToken });

      expect(res.status).toBe(400);
      expect(res.body.valid).toBe(false);
      expect(res.body.code).toBe('INVALID_SIGNATURE');
    });

    it('should reject with QR_EXPIRED if challenge is expired', async () => {
      const pastDate = new Date(Date.now() - 60000);
      const expiredChallengeId = crypto.randomBytes(16).toString('hex');
      
      await QRChallenge.create({
        session: activeSessionId,
        challengeId: expiredChallengeId,
        issuedAt: pastDate,
        expiresAt: pastDate
      });

      const expiredToken = jwt.sign({
        sessionId: activeSessionId,
        challengeId: expiredChallengeId,
        issuedAt: pastDate.toISOString(),
        expiresAt: pastDate.toISOString(),
        type: 'attendance_qr'
      }, config.jwt.secret);

      const res = await request(app)
        .post('/api/v1/student/attendance/verify-qr')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ token: expiredToken });

      expect(res.status).toBe(400);
      expect(res.body.valid).toBe(false);
      expect(res.body.code).toBe('QR_EXPIRED');
    });

    it('should reject with STALE_QR if challenge is old but not expired', async () => {
      // Valid challenge was created. Let's create a NEWER challenge to make the old one stale.
      const newChallengeId = crypto.randomBytes(16).toString('hex');
      await QRChallenge.create({
        session: activeSessionId,
        challengeId: newChallengeId,
        issuedAt: new Date(),
        expiresAt: new Date(Date.now() + 120000)
      });

      const res = await request(app)
        .post('/api/v1/student/attendance/verify-qr')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ token: validToken }); // Uses the older token

      expect(res.status).toBe(400);
      expect(res.body.valid).toBe(false);
      expect(res.body.code).toBe('STALE_QR');
    });

    it('should reject with SESSION_ENDED if the session is ended', async () => {
      const challengeId = crypto.randomBytes(16).toString('hex');
      const expiresAt = new Date(Date.now() + 60000);
      
      await QRChallenge.create({
        session: endedSessionId,
        challengeId,
        issuedAt: new Date(),
        expiresAt
      });

      const token = jwt.sign({
        sessionId: endedSessionId,
        challengeId,
        issuedAt: new Date().toISOString(),
        expiresAt: expiresAt.toISOString(),
        type: 'attendance_qr'
      }, config.jwt.secret);

      const res = await request(app)
        .post('/api/v1/student/attendance/verify-qr')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ token });

      expect(res.status).toBe(400);
      expect(res.body.valid).toBe(false);
      expect(res.body.code).toBe('SESSION_ENDED');
    });

    it('should reject with ENROLLMENT_MISMATCH for ineligible student', async () => {
      // Alter student's enrollment locally to trigger mismatch
      await StudentEnrollment.updateOne({ _id: enrollment._id }, { semester: 6 });

      const newChallengeId = crypto.randomBytes(16).toString('hex');
      await QRChallenge.create({
        session: activeSessionId,
        challengeId: newChallengeId,
        issuedAt: new Date(),
        expiresAt: new Date(Date.now() + 120000)
      });

      const token = jwt.sign({
        sessionId: activeSessionId,
        challengeId: newChallengeId,
        issuedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 120000).toISOString(),
        type: 'attendance_qr'
      }, config.jwt.secret);

      const res = await request(app)
        .post('/api/v1/student/attendance/verify-qr')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ token });

      expect(res.status).toBe(400);
      expect(res.body.valid).toBe(false);
      expect(res.body.code).toBe('ENROLLMENT_MISMATCH');

      // Revert change
      await StudentEnrollment.updateOne({ _id: enrollment._id }, { semester: 5 });
    });
  });
});
