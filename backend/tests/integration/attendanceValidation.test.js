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
const { getMongoUri } = require('../../utils/mongoUri');

jest.setTimeout(30000);

describe('Attendance Validation Engine API', () => {
  let adminToken, facultyToken;
  let adminUser, facultyUser, studentUser, inactiveStudent;
  let departmentId, branchId, subjectId, assignmentId, sessionId;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-validation');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    // Clean DB
    await User.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});
    await TeachingAssignment.deleteMany({});
    await AttendanceSession.deleteMany({});
    await StudentEnrollment.deleteMany({});

    // Create users
    adminUser = await User.create({
      email: 'admin_val@attendx.com',
      password: 'password123',
      role: 'admin',
      isWhitelisted: true,
      isPending: false,
      isActive: true,
      profile: { fullName: 'Admin' }
    });

    facultyUser = await User.create({
      email: 'faculty_val@attendx.com',
      password: 'password123',
      role: 'faculty',
      isWhitelisted: true,
      isPending: false,
      isActive: true,
      profile: { fullName: 'Faculty' }
    });

    studentUser = await User.create({
      email: 'student_val@attendx.com',
      password: 'password123',
      role: 'student',
      isWhitelisted: true,
      isPending: false,
      isActive: true,
      profile: { fullName: 'Student', rollNumber: 'ST01' }
    });

    inactiveStudent = await User.create({
      email: 'student_inact@attendx.com',
      password: 'password123',
      role: 'student',
      isWhitelisted: true,
      isPending: false,
      isActive: false, // Inactive
      profile: { fullName: 'Student Inactive', rollNumber: 'ST02' }
    });

    // Login users to get tokens
    const adminRes = await request(app).post('/api/v1/auth/login').send({ email: adminUser.email, password: 'password123' });
    adminToken = adminRes.body.token;

    const facultyRes = await request(app).post('/api/v1/auth/login').send({ email: facultyUser.email, password: 'password123' });
    facultyToken = facultyRes.body.token;

    // Create academic structures
    const dept = await Department.create({ name: 'Computer Science', code: 'CSE', description: 'Test' });
    departmentId = dept._id;

    const brnch = await Branch.create({ name: 'Computer Science', code: 'CS', department: departmentId });
    branchId = brnch._id;

    const subj = await Subject.create({
      name: 'Data Structures',
      code: 'CS201',
      department: departmentId,
      branch: branchId,
      semester: 3,
      credits: 4
    });
    subjectId = subj._id;

    // Create teaching assignment
    const assignment = await TeachingAssignment.create({
      faculty: facultyUser._id,
      department: departmentId,
      branch: branchId,
      subject: subjectId,
      academicYear: '2023-2024',
      semester: 3,
      division: 'A',
      status: 'ACTIVE',
      createdBy: adminUser._id
    });
    assignmentId = assignment._id;

    // Create active session
    const session = await AttendanceSession.create({
      faculty: facultyUser._id,
      teachingAssignment: assignmentId,
      department: departmentId,
      branch: branchId,
      subject: subjectId,
      academicYear: '2023-2024',
      semester: 3,
      division: 'A',
      status: 'ACTIVE',
      createdBy: facultyUser._id
    });
    sessionId = session._id;

    // Create active student enrollment
    await StudentEnrollment.create({
      student: studentUser._id,
      department: departmentId,
      branch: branchId,
      semester: 3,
      division: 'A',
      academicYear: '2023-2024',
      status: 'ACTIVE',
      createdBy: adminUser._id
    });
  });

  afterAll(async () => {
    await User.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});
    await TeachingAssignment.deleteMany({});
    await AttendanceSession.deleteMany({});
    await StudentEnrollment.deleteMany({});
    await mongoose.connection.close();
  });

  describe('POST /api/v1/attendance/validate', () => {
    it('should successfully validate an eligible student', async () => {
      const res = await request(app)
        .post('/api/v1/attendance/validate')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({
          studentId: studentUser._id,
          sessionId: sessionId
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.valid).toBe(true);
      expect(res.body.data.student).toBe(studentUser._id.toString());
      expect(res.body.data.session).toBe(sessionId.toString());
    });

    it('should reject validation for inactive student', async () => {
      const res = await request(app)
        .post('/api/v1/attendance/validate')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({
          studentId: inactiveStudent._id,
          sessionId: sessionId
        });

      expect(res.status).toBe(400);
      expect(res.body.valid).toBe(false);
      expect(res.body.code).toBe('STUDENT_INACTIVE');
    });

    it('should reject validation for non-existent student', async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .post('/api/v1/attendance/validate')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({
          studentId: fakeId,
          sessionId: sessionId
        });

      expect(res.status).toBe(400);
      expect(res.body.valid).toBe(false);
      expect(res.body.code).toBe('STUDENT_NOT_FOUND');
    });

    it('should reject validation for ended session', async () => {
      const endedSession = await AttendanceSession.create({
        faculty: facultyUser._id,
        teachingAssignment: assignmentId,
        department: departmentId,
        branch: branchId,
        subject: subjectId,
        academicYear: '2023-2024',
        semester: 3,
        division: 'A',
        status: 'ENDED',
        createdBy: facultyUser._id
      });

      const res = await request(app)
        .post('/api/v1/attendance/validate')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({
          studentId: studentUser._id,
          sessionId: endedSession._id
        });

      expect(res.status).toBe(400);
      expect(res.body.valid).toBe(false);
      expect(res.body.code).toBe('SESSION_ENDED');
    });

    it('should reject validation for mismatched enrollment', async () => {
      const otherBranch = await Branch.create({ name: 'Mechanical', code: 'ME', department: departmentId });
      
      const newStudent = await User.create({
        email: 'student_wrong@attendx.com',
        password: 'password123',
        role: 'student',
        isWhitelisted: true,
        isPending: false,
        isActive: true,
        profile: { fullName: 'Student Wrong' }
      });

      await StudentEnrollment.create({
        student: newStudent._id,
        department: departmentId,
        branch: otherBranch._id, // different branch!
        semester: 3,
        division: 'A',
        academicYear: '2023-2024',
        status: 'ACTIVE',
        createdBy: adminUser._id
      });

      const res = await request(app)
        .post('/api/v1/attendance/validate')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({
          studentId: newStudent._id,
          sessionId: sessionId
        });

      expect(res.status).toBe(400);
      expect(res.body.valid).toBe(false);
      expect(res.body.code).toBe('ENROLLMENT_MISMATCH');
    });

    it('should reject validation for missing enrollment in current year', async () => {
      const unenrolledStudent = await User.create({
        email: 'student_unenrolled@attendx.com',
        password: 'password123',
        role: 'student',
        isWhitelisted: true,
        isPending: false,
        isActive: true,
        profile: { fullName: 'Student Unenrolled' }
      });

      const res = await request(app)
        .post('/api/v1/attendance/validate')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({
          studentId: unenrolledStudent._id,
          sessionId: sessionId
        });

      expect(res.status).toBe(400);
      expect(res.body.valid).toBe(false);
      expect(res.body.code).toBe('ENROLLMENT_NOT_FOUND');
    });
  });
});
