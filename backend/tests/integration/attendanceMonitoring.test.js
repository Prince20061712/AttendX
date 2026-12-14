const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../../server'); // Adjust to your actual server export
const AttendanceSession = require('../../models/AttendanceSession');
const StudentEnrollment = require('../../models/StudentEnrollment');
const Attendance = require('../../models/Attendance');
const User = require('../../models/User');
const { getMongoUri } = require('../../utils/mongoUri');

jest.setTimeout(30000);

describe('Attendance Monitoring Integration', () => {
  let adminToken, facultyToken;
  let adminUser, facultyUser, studentUser1, studentUser2;
  let activeSessionId;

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
      email: 'admin_mon@test.com',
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
      email: 'fac_mon@test.com',
      password: 'Password123!',
      role: 'faculty',
      profile: { fullName: 'Faculty User', employeeId: 'FAC001', facultyId: 'FAC001' },
      isEmailVerified: true,
      accountStatus: 'active',
      isPending: false,
      isWhitelisted: true
    });
    
    const branchId = new mongoose.Types.ObjectId();
    
    studentUser1 = await User.create({
      email: 'stu1_mon@test.com',
      password: 'Password123!',
      role: 'student',
      profile: { fullName: 'Alice Student', rollNumber: 'R001', branch: branchId, semester: 3 },
      isEmailVerified: true,
      accountStatus: 'active',
      isPending: false
    });
    
    studentUser2 = await User.create({
      email: 'stu2_mon@test.com',
      password: 'Password123!',
      role: 'student',
      profile: { fullName: 'Bob Student', rollNumber: 'R002', branch: branchId, semester: 3 },
      isEmailVerified: true,
      accountStatus: 'active',
      isPending: false
    });

    // 3. Login to get tokens
    const adminLogin = await request(app).post('/api/auth/login').send({ email: 'admin_mon@test.com', password: 'Password123!' });
    if (!adminLogin.body.token) {
      console.error('Admin login failed:', adminLogin.body);
    }
    adminToken = adminLogin.body.token;
    
    const facLogin = await request(app).post('/api/auth/login').send({ email: 'fac_mon@test.com', password: 'Password123!' });
    facultyToken = facLogin.body.token;

    const departmentId = new mongoose.Types.ObjectId();
    const enrollments = await StudentEnrollment.create([
      { student: studentUser1._id, branch: branchId, semester: 3, academicYear: '2023-2024', status: 'ACTIVE', createdBy: adminUser._id, department: departmentId },
      { student: studentUser2._id, branch: branchId, semester: 3, academicYear: '2023-2024', status: 'ACTIVE', createdBy: adminUser._id, department: departmentId }
    ]);

    const teachingAssignmentId = new mongoose.Types.ObjectId();
    const subjectId = new mongoose.Types.ObjectId();

    // 5. Create active AttendanceSession
    const session = await AttendanceSession.create({
      faculty: facultyUser._id,
      teachingAssignment: teachingAssignmentId,
      department: departmentId,
      branch: branchId,
      subject: subjectId,
      academicYear: '2023-2024',
      semester: 3,
      status: 'ACTIVE',
      validUntil: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      currentQRToken: 'TEST_TOKEN_123',
      createdBy: facultyUser._id,
      updatedBy: facultyUser._id
    });
    activeSessionId = session._id.toString();

    // 6. Create one Attendance record (stu1 = Present)
    await Attendance.create({
      attendanceSession: session._id,
      student: studentUser1._id,
      enrollment: enrollments[0]._id,
      faculty: facultyUser._id,
      teachingAssignment: teachingAssignmentId,
      department: departmentId,
      branch: branchId,
      subject: subjectId,
      academicYear: '2023-2024',
      semester: 3,
      status: 'PRESENT',
      markedBy: facultyUser._id,
      verificationMethod: 'QR',
      qrTokenUsed: 'TEST_TOKEN_123',
      markedAt: new Date(),
      deviceInfo: {
        userAgent: 'test-agent',
        ip: '127.0.0.1'
      }
    });
  });

  afterAll(async () => {
    // Cleanup
    await User.deleteMany({ email: /_mon@test\.com$/ });
    await StudentEnrollment.deleteMany({ academicYear: '2023-2024' });
    await AttendanceSession.findByIdAndDelete(activeSessionId);
    await Attendance.deleteMany({ session: activeSessionId });
    await mongoose.connection.close();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  describe('GET /api/v1/faculty/attendance/sessions/:id/monitor', () => {
    it('should return session summary for authorized faculty', async () => {
      const res = await request(app)
        .get(`/api/v1/faculty/attendance/sessions/${activeSessionId}/monitor`)
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.summary).toBeDefined();
      expect(res.body.data.summary.expected).toBe(2);
      expect(res.body.data.summary.present).toBe(1);
      expect(res.body.data.summary.absent).toBe(1);
      expect(res.body.data.summary.attendancePercentage).toBe(50);
    });

    it('should allow admin access', async () => {
      const res = await request(app)
        .get(`/api/v1/faculty/attendance/sessions/${activeSessionId}/monitor`)
        .set('Authorization', `Bearer ${adminToken}`);
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe('GET /api/v1/faculty/attendance/sessions/:id/students', () => {
    it('should return paginated student list with correct status', async () => {
      const res = await request(app)
        .get(`/api/v1/faculty/attendance/sessions/${activeSessionId}/students`)
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.students).toHaveLength(2);
      
      const alice = res.body.data.students.find(s => s.rollNumber === 'R001');
      const bob = res.body.data.students.find(s => s.rollNumber === 'R002');
      
      expect(alice.status).toBe('PRESENT');
      expect(bob.status).toBe('ABSENT');
    });

    it('should correctly filter by status=ABSENT', async () => {
      const res = await request(app)
        .get(`/api/v1/faculty/attendance/sessions/${activeSessionId}/students?status=ABSENT`)
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.status).toBe(200);
      expect(res.body.data.students).toHaveLength(1);
      expect(res.body.data.students[0].rollNumber).toBe('R002');
    });
    
    it('should correctly search by name', async () => {
      const res = await request(app)
        .get(`/api/v1/faculty/attendance/sessions/${activeSessionId}/students?search=Alice`)
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.status).toBe(200);
      expect(res.body.data.students).toHaveLength(1);
      expect(res.body.data.students[0].fullName).toBe('Alice Student');
    });
  });

  describe('GET /api/v1/faculty/attendance/sessions/:id/feed', () => {
    it('should return recent present events', async () => {
      const res = await request(app)
        .get(`/api/v1/faculty/attendance/sessions/${activeSessionId}/feed`)
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1); // Alice is present
      expect(res.body.data[0].student).toBe('Alice Student');
      expect(res.body.data[0].status).toBe('PRESENT');
    });
  });

  describe('GET /api/v1/faculty/sessions/:id/export', () => {
    it('exports attendance rows and neutralizes spreadsheet formulas', async () => {
      try {
        await User.updateOne(
          { _id: studentUser1._id },
          { $set: { 'profile.fullName': '=HYPERLINK("x")' } }
        );

        const res = await request(app)
          .get(`/api/v1/faculty/sessions/${activeSessionId}/export`)
          .set('Authorization', `Bearer ${facultyToken}`);

        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toMatch(/text\/csv/);
        expect(res.text).toContain('"R001"');
        expect(res.text).toContain(`"'=HYPERLINK(""x"")"`);
      } finally {
        await User.updateOne(
          { _id: studentUser1._id },
          { $set: { 'profile.fullName': 'Alice Student' } }
        );
      }
    });

    it('rejects faculty who do not own the session', async () => {
      await User.create({
        email: 'other_fac_mon@test.com',
        password: 'Password123!',
        role: 'faculty',
        profile: { fullName: 'Other Faculty', employeeId: 'FAC002', facultyId: 'FAC002' },
        isEmailVerified: true,
        accountStatus: 'active',
        isPending: false,
        isWhitelisted: true
      });
      const login = await request(app)
        .post('/api/auth/login')
        .send({ email: 'other_fac_mon@test.com', password: 'Password123!' });

      const res = await request(app)
        .get(`/api/v1/faculty/sessions/${activeSessionId}/export`)
        .set('Authorization', `Bearer ${login.body.token}`);

      expect(login.body.token).toBeDefined();
      expect(res.status).toBe(403);
    });
  });
});
