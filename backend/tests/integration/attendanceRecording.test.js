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

    it('should enforce geofencing boundary when session has location coordinates', async () => {
      // Set session anchor coordinates: Room 101 at [77.2090, 28.6139] with 50m radius
      await AttendanceSession.findByIdAndUpdate(sessionId, {
        location: {
          type: 'Point',
          coordinates: [77.2090, 28.6139], // [lon, lat]
          radius: 50,
          room: 'Room 101'
        }
      });

      // 1. Student inside classroom (approx 10 meters away)
      const insideRes = await request(app)
        .post('/api/v1/student/attendance/mark')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          token: qrToken,
          location: { latitude: 28.61395, longitude: 77.20905 }
        });

      expect(insideRes.statusCode).toEqual(201);
      expect(insideRes.body.success).toBe(true);

      const attendance = await Attendance.findById(insideRes.body.attendanceId);
      expect(attendance.verificationMethod.gps).toBe(true);
    });

    it('should reject attendance if student is outside geofencing perimeter', async () => {
      // Set session anchor coordinates: Room 101 with 50m radius
      await AttendanceSession.findByIdAndUpdate(sessionId, {
        location: {
          type: 'Point',
          coordinates: [77.2090, 28.6139],
          radius: 50
        }
      });

      // Student is 500 meters away
      const outsideRes = await request(app)
        .post('/api/v1/student/attendance/mark')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          token: qrToken,
          location: { latitude: 28.6180, longitude: 77.2150 }
        });

      expect(outsideRes.statusCode).toEqual(400);
      expect(outsideRes.body.success).toBe(false);
      expect(outsideRes.body.code).toEqual('LOCATION_OUT_OF_BOUNDS');
    });

    it('should verify facial biometrics if student has enrolled face descriptor', async () => {
      const enrolledDescriptor = Array.from({ length: 128 }, (_, index) => Math.sin(index * 0.17) * 0.12);
      const matchingDescriptor = enrolledDescriptor.map(value => value + 0.01);
      const mismatchDescriptor = Array.from({ length: 128 }, (_, index) => Math.cos(index * 0.13) * 0.5);

      await User.findByIdAndUpdate(studentUser._id, {
        faceDescriptor: enrolledDescriptor,
        faceRegistered: true
      });

      // 1. Mismatch should fail
      const failRes = await request(app)
        .post('/api/v1/student/attendance/mark')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          token: qrToken,
          faceDescriptor: mismatchDescriptor
        });

      expect(failRes.statusCode).toEqual(400);
      expect(failRes.body.success).toBe(false);
      expect(failRes.body.code).toEqual('FACE_VERIFICATION_FAILED');

      // A matching descriptor still needs the active liveness challenge.
      const livenessRes = await request(app)
        .post('/api/v1/student/attendance/mark')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          token: qrToken,
          faceDescriptor: matchingDescriptor
        });

      expect(livenessRes.statusCode).toEqual(400);
      expect(livenessRes.body.code).toEqual('LIVENESS_VERIFICATION_REQUIRED');

      // 3. Matching face and completed liveness challenge should succeed
      const passRes = await request(app)
        .post('/api/v1/student/attendance/mark')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          token: qrToken,
          faceDescriptor: matchingDescriptor,
          livenessVerified: true
        });

      expect(passRes.statusCode).toEqual(201);
      expect(passRes.body.success).toBe(true);

      const attendance = await Attendance.findById(passRes.body.attendanceId);
      expect(attendance.verificationMethod.face).toBe(true);
      expect(attendance.verificationMethod.liveness).toBe(true);
    });

    it('should enforce trusted device hardware binding for students', async () => {
      // Register an authorized device for studentUser
      await User.findByIdAndUpdate(studentUser._id, {
        trustedDevices: [{
          fingerprint: 'device_iphone_15_pro_abc123',
          deviceName: 'Personal iPhone',
          isApproved: true
        }]
      });

      // 1. Attempt from unauthorized device should fail
      const untrustedRes = await request(app)
        .post('/api/v1/student/attendance/mark')
        .set('Authorization', `Bearer ${studentToken}`)
        .set('X-Device-Fingerprint', 'device_rogue_laptop_xyz789')
        .send({ token: qrToken });

      expect([400, 403]).toContain(untrustedRes.statusCode);
      expect(untrustedRes.body.success).toBe(false);
      expect(untrustedRes.body.code).toEqual('UNAUTHORIZED_DEVICE');

      // 2. Attempt from registered trusted device should succeed
      const trustedRes = await request(app)
        .post('/api/v1/student/attendance/mark')
        .set('Authorization', `Bearer ${studentToken}`)
        .set('X-Device-Fingerprint', 'device_iphone_15_pro_abc123')
        .send({ token: qrToken });

      expect(trustedRes.statusCode).toEqual(201);
      expect(trustedRes.body.success).toBe(true);
    });
  });
});
