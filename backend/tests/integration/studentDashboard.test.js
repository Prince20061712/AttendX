const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../../server');
const User = require('../../models/User');
const TeachingAssignment = require('../../models/TeachingAssignment');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const Subject = require('../../models/Subject');
const { getMongoUri } = require('../../utils/mongoUri');

describe('Student Dashboard Integration', () => {
  let server;
  let token;
  let studentId;
  let adminId;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-student-dashboard');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    await User.deleteMany({});
    await TeachingAssignment.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});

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
    const branch = await Branch.create({ name: 'CSE', code: 'CSE', department: dept._id, createdBy: adminId });
    const subject1 = await Subject.create({ name: 'Sub1', code: 'S1', department: dept._id, credits: 3, year: 1, semester: 1, createdBy: adminId });
    const subject2 = await Subject.create({ name: 'Sub2', code: 'S2', department: dept._id, credits: 3, year: 1, semester: 1, createdBy: adminId });

    const student = await User.create({
      email: 'studentdash@example.com',
      password: 'StudentPass@123',
      role: 'student',
      isActive: true,
      isPending: false,
      profile: { fullName: 'Student Name', branch: 'CSE', department: 'CS', semester: 1 }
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

    server = app.listen(0);
    const loginRes = await request(server)
      .post('/api/auth/login')
      .send({ email: 'studentdash@example.com', password: 'StudentPass@123', role: 'student' });
    token = loginRes.body.data.token;

    await TeachingAssignment.create([
      { faculty: faculty._id, department: dept._id, branch: branch._id, subject: subject1._id, year: 1, semester: 1, academicYear: '2025-2026', createdBy: adminId },
      { faculty: faculty._id, department: dept._id, branch: branch._id, subject: subject2._id, year: 1, semester: 1, academicYear: '2025-2026', createdBy: adminId, isActive: false }
    ]);
  });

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
});
