const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../../server'); // Adjust to your actual server export
const AttendanceSession = require('../../models/AttendanceSession');
const StudentEnrollment = require('../../models/StudentEnrollment');
const Attendance = require('../../models/Attendance');
const User = require('../../models/User');

jest.setTimeout(30000);

describe('Attendance Finalization Integration', () => {
  let adminToken, facultyToken, otherFacultyToken;
  let adminUser, facultyUser, otherFacultyUser, studentUser1, studentUser2;
  let activeSessionId, endedSessionId, finalizedSessionId;

  let mongoServer;

  beforeAll(async () => {
    mongoServer = await require('mongodb-memory-server').MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    // 2. Create users
    adminUser = await User.create({
      email: 'admin_fin@test.com',
      password: 'Password123!',
      role: 'admin',
      profile: { fullName: 'Admin', employeeId: 'ADM001' },
      isEmailVerified: true,
      accountStatus: 'active',
      isPending: false,
      isWhitelisted: true,
      isSystemAdmin: true
    });
    
    facultyUser = await User.create({
      email: 'fac_fin@test.com',
      password: 'Password123!',
      role: 'faculty',
      profile: { fullName: 'Faculty User', employeeId: 'FAC001', facultyId: 'FAC001' },
      isEmailVerified: true,
      accountStatus: 'active',
      isPending: false,
      isWhitelisted: true
    });

    otherFacultyUser = await User.create({
      email: 'fac_other_fin@test.com',
      password: 'Password123!',
      role: 'faculty',
      profile: { fullName: 'Faculty User 2', employeeId: 'FAC002', facultyId: 'FAC002' },
      isEmailVerified: true,
      accountStatus: 'active',
      isPending: false,
      isWhitelisted: true
    });
    
    const branchId = new mongoose.Types.ObjectId();
    
    studentUser1 = await User.create({
      email: 'stu1_fin@test.com',
      password: 'Password123!',
      role: 'student',
      profile: { fullName: 'Alice Student', rollNumber: 'R001', branch: branchId, semester: 3 },
      isEmailVerified: true,
      accountStatus: 'active',
      isPending: false
    });
    
    studentUser2 = await User.create({
      email: 'stu2_fin@test.com',
      password: 'Password123!',
      role: 'student',
      profile: { fullName: 'Bob Student', rollNumber: 'R002', branch: branchId, semester: 3 },
      isEmailVerified: true,
      accountStatus: 'active',
      isPending: false
    });

    // 3. Login to get tokens
    const adminLogin = await request(app).post('/api/auth/login').send({ email: 'admin_fin@test.com', password: 'Password123!' });
    adminToken = adminLogin.body.token;
    
    const facLogin = await request(app).post('/api/auth/login').send({ email: 'fac_fin@test.com', password: 'Password123!' });
    facultyToken = facLogin.body.token;

    const otherFacLogin = await request(app).post('/api/auth/login').send({ email: 'fac_other_fin@test.com', password: 'Password123!' });
    otherFacultyToken = otherFacLogin.body.token;

    const departmentId = new mongoose.Types.ObjectId();
    const enrollments = await StudentEnrollment.create([
      { student: studentUser1._id, branch: branchId, semester: 3, academicYear: '2023-2024', status: 'ACTIVE', createdBy: adminUser._id, department: departmentId },
      { student: studentUser2._id, branch: branchId, semester: 3, academicYear: '2023-2024', status: 'ACTIVE', createdBy: adminUser._id, department: departmentId }
    ]);

    const teachingAssignmentId = new mongoose.Types.ObjectId();
    const subjectId = new mongoose.Types.ObjectId();

    // 5. Create Sessions
    const activeSession = await AttendanceSession.create({
      faculty: facultyUser._id,
      teachingAssignment: teachingAssignmentId,
      department: departmentId,
      branch: branchId,
      subject: subjectId,
      academicYear: '2023-2024',
      semester: 3,
      status: 'ACTIVE',
      createdBy: facultyUser._id
    });
    activeSessionId = activeSession._id;

    const endedSession = await AttendanceSession.create({
      faculty: facultyUser._id,
      teachingAssignment: teachingAssignmentId,
      department: departmentId,
      branch: branchId,
      subject: subjectId,
      academicYear: '2023-2024',
      semester: 3,
      status: 'ENDED',
      createdBy: facultyUser._id
    });
    endedSessionId = endedSession._id;

    // Add 1 attendance to endedSession
    await Attendance.create({
      attendanceSession: endedSession._id,
      student: studentUser1._id,
      faculty: facultyUser._id,
      teachingAssignment: teachingAssignmentId,
      enrollment: enrollments[0]._id,
      subject: subjectId,
      branch: branchId,
      department: departmentId,
      semester: 3,
      academicYear: '2023-2024',
      status: 'PRESENT'
    });

  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  describe('POST /api/v1/faculty/attendance/sessions/:id/finalize', () => {
    it('should reject finalizing an ACTIVE session', async () => {
      const res = await request(app)
        .post(`/api/v1/faculty/attendance/sessions/${activeSessionId}/finalize`)
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/active session/i);
    });

    it('should reject if a different faculty tries to finalize', async () => {
      const res = await request(app)
        .post(`/api/v1/faculty/attendance/sessions/${endedSessionId}/finalize`)
        .set('Authorization', `Bearer ${otherFacultyToken}`);
      
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should successfully finalize an ENDED session by owner', async () => {
      const res = await request(app)
        .post(`/api/v1/faculty/attendance/sessions/${endedSessionId}/finalize`)
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.status).toBe('FINALIZED');
      expect(res.body.statistics.expected).toBe(2);
      expect(res.body.statistics.present).toBe(1);
      expect(res.body.statistics.absent).toBe(1);
      expect(res.body.statistics.attendancePercentage).toBe(50);
    });

    it('should be idempotent (calling again returns the same)', async () => {
      const res = await request(app)
        .post(`/api/v1/faculty/attendance/sessions/${endedSessionId}/finalize`)
        .set('Authorization', `Bearer ${adminToken}`); // Admin can also call it
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.statistics.attendancePercentage).toBe(50);
    });
  });

  describe('GET /api/v1/faculty/attendance/sessions/:id/final-summary', () => {
    it('should return final summary for finalized session', async () => {
      const res = await request(app)
        .get(`/api/v1/faculty/attendance/sessions/${endedSessionId}/final-summary`)
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('FINALIZED');
      expect(res.body.data.statistics.expected).toBe(2);
    });

    it('should reject fetching final summary for unfinalized session', async () => {
      const res = await request(app)
        .get(`/api/v1/faculty/attendance/sessions/${activeSessionId}/final-summary`)
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/not finalized/i);
    });
  });
});
