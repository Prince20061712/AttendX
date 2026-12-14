const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../../server');
const User = require('../../models/User');
const TeachingAssignment = require('../../models/TeachingAssignment');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const Subject = require('../../models/Subject');
const { getMongoUri } = require('../../utils/mongoUri');

describe('Faculty Dashboard Integration', () => {
  let server;
  let token;
  let facultyId;
  let adminToken;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-dashboard');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    // Ensure clean state
    await User.deleteMany({});
    await TeachingAssignment.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});

    // Create admin to get admin token (if needed) or just create faculty manually
    const admin = new User({
      email: 'admindash@example.com',
      password: 'AdminPass@123',
      role: 'admin',
      isActive: true,
      isPending: false,
      profile: { fullName: 'Admin', department: 'Administration' }
    });
    await admin.save();
    
    // Create faculty
    const faculty = new User({
      email: 'facultydash@example.com',
      password: 'FacultyPass@123',
      role: 'faculty',
      isActive: true,
      isPending: false,
      profile: { fullName: 'Faculty Name', department: 'CS' }
    });
    await faculty.save();
    facultyId = faculty._id;

    // Login faculty to get token
    server = app.listen(0);
    const loginRes = await request(server)
      .post('/api/auth/login')
      .send({ email: 'facultydash@example.com', password: 'FacultyPass@123', role: 'faculty' });
    
    token = loginRes.body.data.token;

    // Create mock assignments
    const dept = await Department.create({ name: 'CS', code: 'CS', createdBy: admin._id });
    const branch = await Branch.create({ name: 'CSE', code: 'CSE', department: dept._id, createdBy: admin._id });
    const subject1 = await Subject.create({ name: 'Sub1', code: 'S1', department: dept._id, credits: 3, year: 1, semester: 1, createdBy: admin._id });
    const subject2 = await Subject.create({ name: 'Sub2', code: 'S2', department: dept._id, credits: 3, year: 1, semester: 1, createdBy: admin._id });

    await TeachingAssignment.create([
      { faculty: facultyId, department: dept._id, branch: branch._id, subject: subject1._id, year: 1, semester: 1, academicYear: '2025-2026', createdBy: admin._id },
      { faculty: facultyId, department: dept._id, branch: branch._id, subject: subject2._id, year: 1, semester: 1, academicYear: '2025-2026', createdBy: admin._id, isActive: false }
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    
  });

  it('should fetch dashboard data with correct schema and placeholders', async () => {
    const res = await request(server)
      .get('/api/v1/faculty/dashboard')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.faculty.name).toBe('Faculty Name');
    
    const stats = res.body.data.statistics;
    expect(stats).toBeDefined();
    expect(stats.activeAssignments).toBe(1); // Only 1 is active
    expect(stats.assignedSubjects).toBe(1); // 1 active assignment
    expect(stats.todaysLectures).toBe(0);
    expect(stats.upcomingLectures).toBe(0);
    expect(stats.attendancePercentage).toBe(0);
    expect(stats.qrSessions).toBe(0);
  });

  it('should return branch details for assigned subjects', async () => {
    const res = await request(server)
      .get('/api/v1/faculty/subjects')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].branch).toMatchObject({ name: 'CSE', code: 'CSE' });
  });
});
