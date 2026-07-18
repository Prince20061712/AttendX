const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../../server');
const User = require('../../models/User');
const TeachingAssignment = require('../../models/TeachingAssignment');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const Subject = require('../../models/Subject');
const { getMongoUri } = require('../../utils/mongoUri');

describe('Faculty Assignments Integration', () => {
  let server;
  let token;
  let facultyId;
  let otherFacultyId;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-assignments');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    await User.deleteMany({});
    await TeachingAssignment.deleteMany({});
    await Department.deleteMany({});
    await Branch.deleteMany({});
    await Subject.deleteMany({});

    const admin = new User({
      email: 'adminassgn@example.com',
      password: 'AdminPass@123',
      role: 'admin',
      isActive: true,
      isPending: false
    });
    await admin.save();

    const faculty = new User({
      email: 'facultyassgn@example.com',
      password: 'FacultyPass@123',
      role: 'faculty',
      isActive: true,
      isPending: false
    });
    await faculty.save();
    facultyId = faculty._id;

    const otherFaculty = new User({
      email: 'otherassgn@example.com',
      password: 'FacultyPass@123',
      role: 'faculty',
      isActive: true,
      isPending: false
    });
    await otherFaculty.save();
    otherFacultyId = otherFaculty._id;

    server = app.listen(0);
    const loginRes = await request(server)
      .post('/api/auth/login')
      .send({ email: 'facultyassgn@example.com', password: 'FacultyPass@123', role: 'faculty' });
    
    token = loginRes.body.data.token;

    const dept = await Department.create({ name: 'CS', code: 'CS', createdBy: admin._id });
    const branch = await Branch.create({ name: 'CSE', code: 'CSE', department: dept._id, createdBy: admin._id });
    const subject1 = await Subject.create({ name: 'Intro CS', code: 'CS101', department: dept._id, credits: 3, year: 1, semester: 1, createdBy: admin._id });
    const subject2 = await Subject.create({ name: 'Data Structures', code: 'CS201', department: dept._id, credits: 4, year: 2, semester: 3, createdBy: admin._id });

    await TeachingAssignment.create([
      { faculty: facultyId, department: dept._id, branch: branch._id, subject: subject1._id, year: 1, semester: 1, academicYear: '2025-2026', createdBy: admin._id, isActive: true },
      { faculty: facultyId, department: dept._id, branch: branch._id, subject: subject2._id, year: 2, semester: 3, academicYear: '2025-2026', createdBy: admin._id, isActive: false },
      { faculty: otherFacultyId, department: dept._id, branch: branch._id, subject: subject1._id, year: 1, semester: 1, academicYear: '2026-2027', createdBy: admin._id, isActive: true }
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    
  });

  it('should fetch only assignments belonging to the logged-in faculty', async () => {
    const res = await request(server)
      .get('/api/v1/faculty/assignments')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(2);
  });

  it('should filter assignments by status', async () => {
    const res = await request(server)
      .get('/api/v1/faculty/assignments?status=active')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].status).toBe('active');
  });

  it('should search assignments by subject name', async () => {
    const res = await request(server)
      .get('/api/v1/faculty/assignments?search=Data')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].subject.name).toBe('Data Structures');
  });
});
