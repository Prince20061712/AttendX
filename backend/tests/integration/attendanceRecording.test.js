const mongoose = require('mongoose');
const request = require('supertest');
const { app } = require('../../server');
const User = require('../../models/User');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const Subject = require('../../models/Subject');
const TeachingAssignment = require('../../models/TeachingAssignment');
const AttendanceSession = require('../../models/AttendanceSession');
const StudentEnrollment = require('../../models/StudentEnrollment');
const Attendance = require('../../models/Attendance');
const AuditLog = require('../../models/AuditLog');
const QRChallenge = require('../../models/QRChallenge');
const { getMongoUri } = require('../../utils/mongoUri');
const jwt = require('jsonwebtoken');

jest.setTimeout(30000);

describe('Attendance Recording API', () => {
  let studentToken, facultyToken;
  let studentUser, facultyUser;
  let departmentId, branchId, subjectId, assignmentId, sessionId;
  let qrToken;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-recording');
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
    }
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});
    await TeachingAssignment.deleteMany({});
    await AttendanceSession.deleteMany({});
    await StudentEnrollment.deleteMany({});
    await Attendance.deleteMany({});
    await AuditLog.deleteMany({});
    await QRChallenge.deleteMany({});

    // 1. Setup Faculty
    facultyUser = await User.create({
      email: 'faculty_recording@test.com',
      password: 'Password123!',
      role: 'faculty',
      isPending: false,
      isActive: true,
      profile: { fullName: 'Dr. Faculty' }
    });
    facultyToken = jwt.sign({ id: facultyUser._id, role: facultyUser.role }, process.env.JWT_SECRET, { expiresIn: '1h' });

    // 2. Setup Student
    studentUser = await User.create({
      email: 'student_recording@test.com',
      password: 'Password123!',
      role: 'student',
      isPending: false,
      isActive: true,
      profile: { fullName: 'Test Student', rollNumber: 'STU001' }
    });
    studentToken = jwt.sign({ id: studentUser._id, role: studentUser.role }, process.env.JWT_SECRET, { expiresIn: '1h' });

    // 3. Setup Metadata
    const dept = await Department.create({ name: 'Computer Eng', code: 'CE', createdBy: facultyUser._id });
    departmentId = dept._id;

    const branch = await Branch.create({ name: 'Software', code: 'SW', department: departmentId, createdBy: facultyUser._id });
    branchId = branch._id;

    const subject = await Subject.create({ name: 'Test Subject', code: 'TS101', department: departmentId, branch: branchId, semester: 1, year: 1, credits: 4, createdBy: facultyUser._id });
    subjectId = subject._id;

    // 4. Setup Teaching Assignment
    const assignment = await TeachingAssignment.create({
      faculty: facultyUser._id,
      subject: subjectId,
      branch: branchId,
      department: departmentId,
      semester: 1,
      division: 'A',
      batch: 'B1',
      academicYear: '2023-2024',
      credits: 4,
      isActive: true
    });
    assignmentId = assignment._id;

    // 5. Setup Student Enrollment
    await StudentEnrollment.create({
      student: studentUser._id,
      academicYear: '2023-2024',
      semester: 1,
      branch: branchId,
      department: departmentId,
      division: 'A',
      batch: 'B1',
      status: 'ACTIVE'
    });

    // 6. Setup Active Session
    const session = await AttendanceSession.create({
      faculty: facultyUser._id,
      teachingAssignment: assignmentId,
      department: departmentId,
      branch: branchId,
      subject: subjectId,
      academicYear: '2023-2024',
      semester: 1,
      division: 'A',
      batch: 'B1',
      createdBy: facultyUser._id,
      status: 'ACTIVE'
    });
    sessionId = session._id;

    // 7. Setup QR Challenge
    qrToken = jwt.sign(
      { sessionId: sessionId.toString(), exp: Math.floor(Date.now() / 1000) + 300, purpose: 'qr_attendance' },
      process.env.JWT_SECRET
    );

    await QRChallenge.create({
      attendanceSession: sessionId,
      token: qrToken,
      expiresAt: new Date(Date.now() + 300 * 1000)
    });
  });

  describe('POST /api/v1/student/attendance/mark', () => {
    it('should record attendance successfully for a valid QR token', async () => {
      const res = await request(app)
        .post('/api/v1/student/attendance/mark')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ token: qrToken });

      expect(res.statusCode).toEqual(201);
      expect(res.body.success).toBe(true);
      expect(res.body.attendanceId).toBeDefined();

      const attendance = await Attendance.findById(res.body.attendanceId);
      expect(attendance).toBeDefined();
      expect(attendance.student.toString()).toEqual(studentUser._id.toString());
      expect(attendance.attendanceSession.toString()).toEqual(sessionId.toString());
      expect(attendance.status).toEqual('PRESENT');
      
      const logs = await AuditLog.find({ action: 'attendance_marked', performedBy: studentUser._id });
      expect(logs.length).toBeGreaterThan(0);
    });

    it('should prevent duplicate attendance recording for the same session', async () => {
      // First recording
      await request(app)
        .post('/api/v1/student/attendance/mark')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ token: qrToken });

      // Second recording attempt
      const res = await request(app)
        .post('/api/v1/student/attendance/mark')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ token: qrToken });

      expect(res.statusCode).toEqual(400);
      expect(res.body.success).toBe(false);
      expect(res.body.code).toEqual('DUPLICATE_ATTENDANCE');

      const logs = await AuditLog.find({ action: 'attendance_duplicate_attempt', performedBy: studentUser._id });
      expect(logs.length).toBeGreaterThan(0);
    });

    it('should fail if QR token is invalid', async () => {
      const res = await request(app)
        .post('/api/v1/student/attendance/mark')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ token: 'invalid.token.here' });

      expect(res.statusCode).toEqual(400);
      expect(res.body.success).toBe(false);
    });
  });
});
