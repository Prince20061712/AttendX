const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../../server');
const User = require('../../models/User');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const StudentEnrollment = require('../../models/StudentEnrollment');
const { getMongoUri } = require('../../utils/mongoUri');

jest.setTimeout(30000);

describe('Student Enrollment API', () => {
  let adminToken, facultyToken, studentToken;
  let adminUser, facultyUser, studentUser;
  let departmentId, branchId;

  beforeAll(async () => {
    const uri = getMongoUri('mongodb://127.0.0.1:27017/smart-attendance-test-enroll');
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });

    // Create test admin
    adminUser = await User.create({
      email: 'admin_enrollment@attendx.com',
      password: 'password123',
      role: 'admin',
      isWhitelisted: true,
      isPending: false,
      isActive: true,
      profile: { fullName: 'Admin User' }
    });
    
    // Create test faculty
    facultyUser = await User.create({
      email: 'faculty_enrollment@attendx.com',
      password: 'password123',
      role: 'faculty',
      isWhitelisted: true,
      isPending: false,
      isActive: true,
      profile: { fullName: 'Faculty User' }
    });
    
    // Create test student
    studentUser = await User.create({
      email: 'student_enrollment@attendx.com',
      password: 'password123',
      role: 'student',
      isWhitelisted: true,
      isPending: false,
      isActive: true,
      profile: { fullName: 'Student User', rollNumber: 'STU001' }
    });

    // Login users
    const adminRes = await request(app).post('/api/v1/auth/login').send({ email: adminUser.email, password: 'password123' });
    adminToken = adminRes.body.token;

    const facultyRes = await request(app).post('/api/v1/auth/login').send({ email: facultyUser.email, password: 'password123' });
    facultyToken = facultyRes.body.token;

    const studentRes = await request(app).post('/api/v1/auth/login').send({ email: studentUser.email, password: 'password123' });
    studentToken = studentRes.body.token;

    // Create Department and Branch
    const dept = await Department.create({
      name: 'Computer Science & Engineering',
      code: 'CSE',
      description: 'Test Department'
    });
    departmentId = dept._id;

    const brnch = await Branch.create({
      name: 'Computer Science',
      code: 'CS',
      department: departmentId
    });
    branchId = brnch._id;
  });

  afterAll(async () => {
    await User.deleteMany({ email: { $in: ['admin_enrollment@attendx.com', 'faculty_enrollment@attendx.com', 'student_enrollment@attendx.com'] } });
    if (departmentId) await Department.deleteMany({ _id: departmentId });
    if (branchId) await Branch.deleteMany({ _id: branchId });
    if (studentUser) await StudentEnrollment.deleteMany({ student: studentUser._id });
    await mongoose.connection.close();
  });

  afterEach(async () => {
    if (studentUser) await StudentEnrollment.deleteMany({ student: studentUser._id });
  });

  describe('Admin Enrollment CRUD', () => {
    it('should allow admin to create an enrollment', async () => {
      const res = await request(app)
        .post('/api/v1/admin/enrollments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          student: studentUser._id,
          department: departmentId,
          branch: branchId,
          semester: 1,
          division: 'A',
          batch: 'B1',
          academicYear: '2023-2024'
        });
      
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.student.toString()).toBe(studentUser._id.toString());

      const updatedStudent = await User.findById(studentUser._id);
      expect(String(updatedStudent.profile.branch)).toBe(String(branchId));
      expect(updatedStudent.profile.department).toBe('Computer Science & Engineering');
      expect(updatedStudent.profile.semester).toBe(1);
    });

    it('should prevent duplicate active enrollments in the same academic year', async () => {
      await request(app)
        .post('/api/v1/admin/enrollments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          student: studentUser._id,
          department: departmentId,
          branch: branchId,
          semester: 1,
          academicYear: '2023-2024'
        });

      const res = await request(app)
        .post('/api/v1/admin/enrollments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          student: studentUser._id,
          department: departmentId,
          branch: branchId,
          semester: 2, // different semester, same year
          academicYear: '2023-2024'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/duplicate/i);
    });
  });

  describe('Student Enrollment API', () => {
    it('should allow student to fetch their own active enrollment', async () => {
      await request(app)
        .post('/api/v1/admin/enrollments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          student: studentUser._id,
          department: departmentId,
          branch: branchId,
          semester: 3,
          academicYear: '2023-2024'
        });

      const res = await request(app)
        .get('/api/v1/student/enrollment')
        .set('Authorization', `Bearer ${studentToken}`);
      
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.semester).toBe(3);
    });
  });
});
