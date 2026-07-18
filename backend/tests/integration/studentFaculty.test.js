const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../../server');
const User = require('../../models/User');
const TeachingAssignment = require('../../models/TeachingAssignment');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const Subject = require('../../models/Subject');
const { getMongoUri } = require('../../utils/mongoUri');

describe('Student Faculty Integration', () => {
  let server;
  let token;
  let adminId;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-student-faculty');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    await User.deleteMany({});
    await TeachingAssignment.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});

    const admin = await User.create({
      email: 'adminfac@example.com',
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

    await User.create({
      email: 'studentfac@example.com',
      password: 'StudentPass@123',
      role: 'student',
      isActive: true,
      isPending: false,
      profile: { fullName: 'Student Fac', branch: 'CSE', department: 'CS', semester: 1 }
    });

    const faculty1 = await User.create({
      email: 'faculty1fac@example.com',
      password: 'FacultyPass@123',
      role: 'faculty',
      isActive: true,
      isPending: false,
      profile: { fullName: 'Faculty One', department: 'CS', designation: 'Professor' }
    });

    const faculty2 = await User.create({
      email: 'faculty2fac@example.com',
      password: 'FacultyPass@123',
      role: 'faculty',
      isActive: true,
      isPending: false,
      profile: { fullName: 'Faculty Two', department: 'CS', designation: 'Assistant Professor' }
    });

    server = app.listen(0);
    const loginRes = await request(server)
      .post('/api/auth/login')
      .send({ email: 'studentfac@example.com', password: 'StudentPass@123', role: 'student' });
    token = loginRes.body.data.token;

    await TeachingAssignment.create([
      { faculty: faculty1._id, department: dept._id, branch: branch._id, subject: subject1._id, year: 1, semester: 1, academicYear: '2025-2026', createdBy: adminId },
      { faculty: faculty2._id, department: dept._id, branch: branch._id, subject: subject2._id, year: 1, semester: 1, academicYear: '2025-2026', createdBy: adminId }
    ]);
  });

  afterAll(async () => {
    if (server) server.close();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('should fetch assigned faculty list', async () => {
    const res = await request(server)
      .get('/api/v1/student/faculty')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(2);
    const names = res.body.data.map(f => f.name).sort();
    expect(names).toEqual(['Faculty One', 'Faculty Two']);
  });

  it('should search assigned faculty', async () => {
    const res = await request(server)
      .get('/api/v1/student/faculty?search=One')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].name).toBe('Faculty One');
  });
});
