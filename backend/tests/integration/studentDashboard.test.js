const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../../server');
const User = require('../../models/User');
const TeachingAssignment = require('../../models/TeachingAssignment');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const Subject = require('../../models/Subject');
const StudentEnrollment = require('../../models/StudentEnrollment');
const AttendanceSession = require('../../models/AttendanceSession');
const Attendance = require('../../models/Attendance');
const { getMongoUri } = require('../../utils/mongoUri');

describe('Student Dashboard Integration', () => {
  let server;
  let token;
  let studentId;
  let adminId;
  let facultyId;
  let departmentId;
  let branchId;
  let subjectId;
  let assignmentId;
  let enrollmentId;
  let presentSessionId;
  let absentSessionId;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-student-dashboard');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    await User.deleteMany({});
    await TeachingAssignment.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});
    await StudentEnrollment.deleteMany({});
    await AttendanceSession.deleteMany({});
    await Attendance.deleteMany({});

    const admin = await User.create({
      email: 'admindash@example.com',
      password: 'AdminPass@123',
      role: 'admin',
      isActive: true,
      isPending: false,
      profile: { fullName: 'Admin' }
    });
    adminId = admin._id;
    
    const dept = await Department.create({ name: 'CS', code: 'CS', createdBy: adminId });
    departmentId = dept._id;
    const branch = await Branch.create({ name: 'CSE', code: 'CSE', department: departmentId, createdBy: adminId });
    branchId = branch._id;
    const subject1 = await Subject.create({ name: 'Sub1', code: 'S1', department: departmentId, credits: 3, year: 1, semester: 1, createdBy: adminId });
    subjectId = subject1._id;
    const subject2 = await Subject.create({ name: 'Sub2', code: 'S2', department: departmentId, credits: 3, year: 1, semester: 1, createdBy: adminId });

    const student = await User.create({
      email: 'studentdash@example.com',
      password: 'StudentPass@123',
      role: 'student',
      isActive: true,
      isPending: false,
      faceRegistered: true,
      trustedDevices: [
        { fingerprint: 'approved-device-abcdef', deviceName: 'Student laptop', isApproved: true },
        { fingerprint: 'revoked-device-uvwxyz', deviceName: 'Old phone', isApproved: false }
      ],
      profile: { fullName: 'Student Name', branch: branchId, department: 'CS', semester: 1 }
    });
    studentId = student._id;

    const faculty = await User.create({
      email: 'facultydash2@example.com',
      password: 'FacultyPass@123',
      role: 'faculty',
      isActive: true,
      isPending: false,
      profile: { fullName: 'Faculty Name', department: 'CS' }
    });
    facultyId = faculty._id;

    server = app.listen(0);
    const loginRes = await request(server)
      .post('/api/auth/login')
      .send({ email: 'studentdash@example.com', password: 'StudentPass@123', role: 'student' });
    token = loginRes.body.data.token;

    const assignments = await TeachingAssignment.create([
      { faculty: faculty._id, department: departmentId, branch: branchId, subject: subject1._id, year: 1, semester: 1, academicYear: '2025-2026', division: 'A', batch: 'B1', createdBy: adminId },
      { faculty: faculty._id, department: departmentId, branch: branchId, subject: subject2._id, year: 1, semester: 1, academicYear: '2025-2026', createdBy: adminId, isActive: false }
    ]);
    assignmentId = assignments[0]._id;

    const enrollment = await StudentEnrollment.create({
      student: studentId,
      department: departmentId,
      branch: branchId,
      semester: 1,
      division: 'A',
      batch: 'B1',
      academicYear: '2025-2026',
      status: 'ACTIVE'
    });
    enrollmentId = enrollment._id;

  });

  const createHistoryFixtures = async () => {
    if (presentSessionId) return;
    const sessionDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const sessions = await AttendanceSession.create([
      {
        faculty: facultyId,
        teachingAssignment: assignmentId,
        department: departmentId,
        branch: branchId,
        subject: subjectId,
        academicYear: '2025-2026',
        semester: 1,
        division: 'A',
        batch: 'B1',
        status: 'FINALIZED',
        finalized: true,
        startedAt: sessionDate,
        createdBy: facultyId
      },
      {
        faculty: facultyId,
        teachingAssignment: assignmentId,
        department: departmentId,
        branch: branchId,
        subject: subjectId,
        academicYear: '2025-2026',
        semester: 1,
        division: 'A',
        batch: 'B1',
        status: 'FINALIZED',
        finalized: true,
        startedAt: new Date(sessionDate.getTime() - 60 * 60 * 1000),
        createdBy: facultyId
      }
    ]);
    [presentSessionId, absentSessionId] = sessions.map(session => session._id);
    await Attendance.create({
      attendanceSession: presentSessionId,
      student: studentId,
      faculty: facultyId,
      teachingAssignment: assignmentId,
      enrollment: enrollmentId,
      subject: subjectId,
      branch: branchId,
      department: departmentId,
      semester: 1,
      academicYear: '2025-2026',
      status: 'PRESENT',
      source: 'QR',
      verificationMethod: { qr: true },
      markedAt: sessionDate
    });
  };

  afterAll(async () => {
    if (server) server.close();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('should fetch dashboard data for student', async () => {
    const res = await request(server)
      .get('/api/v1/student/dashboard')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.student.name).toBe('Student Name');
    
    const stats = res.body.data.statistics;
    expect(stats).toBeDefined();
    expect(stats.enrolledSubjects).toBe(1); // Only 1 active assignment for CSE Sem 1
    expect(stats.assignedFaculty).toBe(1);
    expect(stats.todaysLectures).toBe(0);
    expect(stats.attendancePercentage).toBe(0);
  });

  it('returns the student attendance record and derives absences from finalized sessions', async () => {
    await createHistoryFixtures();
    const response = await request(server)
      .get('/api/v1/student/attendance/history')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.data).toHaveLength(2);
    expect(response.body.data.map(record => record.status)).toEqual(expect.arrayContaining(['PRESENT', 'ABSENT']));
    expect(response.body.data.find(record => record.sessionId === String(presentSessionId)).verificationMethod.qr).toBe(true);
    expect(response.body.data.find(record => record.sessionId === String(absentSessionId)).markedAt).toBeNull();
  });

  it('shows only approved device details and face enrollment in the student profile', async () => {
    const response = await request(server)
      .get('/api/v1/student/profile')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.data.faceRegistered).toBe(true);
    expect(response.body.data.trustedDevices).toHaveLength(1);
    expect(response.body.data.trustedDevices[0].deviceName).toBe('Student laptop');
    expect(response.body.data.trustedDevices[0].fingerprint).toBeUndefined();
  });

  it('allows students to request a correction only for their own completed session', async () => {
    await createHistoryFixtures();
    const response = await request(server)
      .post('/api/v1/attendance/corrections')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sessionId: String(absentSessionId),
        studentId: String(adminId),
        targetStatus: 'PRESENT',
        reason: 'I attended this class and have supporting evidence.'
      })
      .expect(201);

    expect(response.body.data.student).toBe(String(studentId));
    expect(response.body.data.requestedBy).toBe(String(studentId));

    await request(server)
      .post('/api/v1/attendance/corrections')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sessionId: String(absentSessionId),
        targetStatus: 'PRESENT',
        reason: 'Duplicate request.'
      })
      .expect(409);

    const listResponse = await request(server)
      .get(`/api/v1/attendance/corrections?studentId=${adminId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(listResponse.body.data).toHaveLength(1);
  });
});
