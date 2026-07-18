const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../../server');
const User = require('../../models/User');
const TeachingAssignment = require('../../models/TeachingAssignment');
const AttendanceSession = require('../../models/AttendanceSession');
const AuditLog = require('../../models/AuditLog');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const Subject = require('../../models/Subject');
const { getMongoUri } = require('../../utils/mongoUri');

describe('Attendance Session Engine Integration', () => {
  let server;
  let token;
  let studentToken;
  let facultyId;
  let studentId;
  let adminId;
  let assignmentId;
  let subjectId;
  let branchId;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-session');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    // Clean state
    await User.deleteMany({});
    await TeachingAssignment.deleteMany({});
    await AttendanceSession.deleteMany({});
    await AuditLog.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});

    // Setup Admin
    const admin = await User.create({
      email: 'admin_session@example.com',
      password: 'Pass@123',
      role: 'admin',
      isActive: true,
      profile: { fullName: 'Admin' }
    });
    adminId = admin._id;

    // Setup Faculty
    const faculty = await User.create({
      email: 'faculty_session@example.com',
      password: 'Pass@123',
      role: 'faculty',
      isActive: true,
      profile: { fullName: 'Faculty Name' }
    });
    facultyId = faculty._id;

    // Setup Student
    const student = await User.create({
      email: 'student_session@example.com',
      password: 'Pass@123',
      role: 'student',
      isActive: true,
      profile: { fullName: 'Student Name' }
    });
    studentId = student._id;

    server = app.listen(0);

    // Get tokens
    const loginFac = await request(server).post('/api/auth/login').send({ email: 'faculty_session@example.com', password: 'Pass@123', role: 'faculty' });
    token = loginFac.body.data.token;

    const loginStu = await request(server).post('/api/auth/login').send({ email: 'student_session@example.com', password: 'Pass@123', role: 'student' });
    studentToken = loginStu.body.data.token;

    // Create academic entities
    const dept = await Department.create({ name: 'CS', code: 'CS', createdBy: adminId });
    const branch = await Branch.create({ name: 'CSE', code: 'CSE', department: dept._id, createdBy: adminId });
    branchId = branch._id;
    const subject = await Subject.create({ name: 'OS', code: 'OS', department: dept._id, credits: 3, year: 2, semester: 3, createdBy: adminId });
    subjectId = subject._id;

    // Create Teaching Assignment
    const assignment = await TeachingAssignment.create({
      faculty: facultyId,
      department: dept._id,
      branch: branchId,
      subject: subjectId,
      year: 2,
      semester: 3,
      academicYear: '2025-2026',
      createdBy: adminId
    });
    assignmentId = assignment._id;
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    if (server) server.close();
  });

  describe('Session Lifecycle', () => {
    let sessionId;

    it('should create an active attendance session', async () => {
      const res = await request(server)
        .post('/api/v1/faculty/attendance/sessions')
        .set('Authorization', `Bearer ${token}`)
        .send({ teachingAssignmentId: assignmentId })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('ACTIVE');
      expect(res.body.data.faculty.toString()).toBe(facultyId.toString());
      sessionId = res.body.data._id;

      // Verify audit log
      const log = await AuditLog.findOne({ action: 'session_started' });
      expect(log).toBeTruthy();
      expect(log.performedBy.toString()).toBe(facultyId.toString());
    });

    it('should block creating another active session concurrently', async () => {
      const res = await request(server)
        .post('/api/v1/faculty/attendance/sessions')
        .set('Authorization', `Bearer ${token}`)
        .send({ teachingAssignmentId: assignmentId })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('active attendance session');
    });

    it('should get current active session', async () => {
      const res = await request(server)
        .get('/api/v1/faculty/attendance/sessions/current')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data._id).toBe(sessionId);
      expect(res.body.data.status).toBe('ACTIVE');
    });

    it('should block unauthorized access (student)', async () => {
      await request(server)
        .post('/api/v1/faculty/attendance/sessions')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ teachingAssignmentId: assignmentId })
        .expect(403);
    });

    it('should end the active session', async () => {
      const res = await request(server)
        .patch(`/api/v1/faculty/attendance/sessions/${sessionId}/end`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.sessionId).toBe(sessionId);

      // Verify DB state
      const session = await AttendanceSession.findById(sessionId);
      expect(session.status).toBe('ENDED');
      expect(session.endedAt).toBeDefined();

      // Verify audit log
      const log = await AuditLog.findOne({ action: 'session_ended' });
      expect(log).toBeTruthy();
      expect(log.performedBy.toString()).toBe(facultyId.toString());
    });

    it('should fetch history of sessions', async () => {
      const res = await request(server)
        .get('/api/v1/faculty/attendance/sessions/history')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].status).toBe('ENDED');
    });
  });
});
