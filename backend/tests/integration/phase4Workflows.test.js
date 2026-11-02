const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../../app');
const config = require('../../config');
const User = require('../../models/User');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const Subject = require('../../models/Subject');
const TeachingAssignment = require('../../models/TeachingAssignment');
const StudentEnrollment = require('../../models/StudentEnrollment');
const AttendanceSession = require('../../models/AttendanceSession');
const Attendance = require('../../models/Attendance');
const AttendanceCorrectionRequest = require('../../models/AttendanceCorrectionRequest');
const LeaveRequest = require('../../models/LeaveRequest');
const AuditLog = require('../../models/AuditLog');

describe('Phase 4: Academic Workflows, Exceptions & Automated Communications', () => {
  let adminToken, facultyToken, studentToken;
  let adminUser, facultyUser, studentUser;
  let department, branch, subject, assignment, enrollment, session;

  beforeAll(async () => {
    // Clean collections
    await AttendanceCorrectionRequest.deleteMany({});
    await LeaveRequest.deleteMany({});
    await Attendance.deleteMany({});
    await AttendanceSession.deleteMany({});
    await AuditLog.deleteMany({});

    // 1. Create Admin
    adminUser = await User.create({
      name: 'Academic Dean Admin',
      email: 'dean.admin@attendx.test',
      password: 'AdminPassword123!',
      role: 'admin',
      isPending: false,
      isActive: true
    });
    adminToken = jwt.sign({ id: adminUser._id, role: 'admin' }, config.jwt.secret);

    // 2. Create Faculty
    facultyUser = await User.create({
      name: 'Prof. Turing',
      email: 'turing.faculty@attendx.test',
      password: 'FacultyPassword123!',
      role: 'faculty',
      isPending: false,
      isActive: true,
      employeeId: 'FAC_P4_01'
    });
    facultyToken = jwt.sign({ id: facultyUser._id, role: 'faculty' }, config.jwt.secret);

    // 3. Create Student
    studentUser = await User.create({
      name: 'Alice Student',
      email: 'alice.student@attendx.test',
      password: 'StudentPassword123!',
      role: 'student',
      isPending: false,
      isActive: true,
      rollNumber: 'ROLL_P4_01',
      guardianEmail: 'guardian.alice@attendx.test'
    });
    studentToken = jwt.sign({ id: studentUser._id, role: 'student' }, config.jwt.secret);

    // 4. Academic Core
    const timestamp = Date.now();
    department = await Department.create({
      name: `Dept Phase4 ${timestamp}`,
      code: `DP4_${timestamp}`
    });

    branch = await Branch.create({
      name: `Branch Phase4 ${timestamp}`,
      code: `BP4_${timestamp}`,
      department: department._id
    });

    subject = await Subject.create({
      name: `Distributed Systems Phase4 ${timestamp}`,
      code: `CS401_${timestamp}`,
      department: department._id,
      branch: branch._id,
      semester: 6,
      academicYear: '2025-2026'
    });

    assignment = await TeachingAssignment.create({
      faculty: facultyUser._id,
      subject: subject._id,
      branch: branch._id,
      department: department._id,
      semester: 6,
      academicYear: '2025-2026'
    });

    enrollment = await StudentEnrollment.create({
      student: studentUser._id,
      branch: branch._id,
      department: department._id,
      semester: 6,
      academicYear: '2025-2026',
      status: 'ACTIVE',
      createdBy: adminUser._id
    });

    // 5. Create Attendance Session
    session = await AttendanceSession.create({
      teachingAssignment: assignment._id,
      faculty: facultyUser._id,
      subject: subject._id,
      branch: branch._id,
      department: department._id,
      semester: 6,
      academicYear: '2025-2026',
      room: 'Room 401',
      status: 'ACTIVE',
      startTime: new Date(),
      createdBy: facultyUser._id
    });
  });

  afterAll(async () => {
    await AttendanceCorrectionRequest.deleteMany({});
    await LeaveRequest.deleteMany({});
    await Attendance.deleteMany({});
    await AttendanceSession.deleteMany({});
    await User.deleteMany({ email: { $regex: /@attendx\.test$/ } });
  });

  describe('Step 4.1: Attendance Correction & Manual Override Workflow', () => {
    let correctionId;

    it('should allow faculty to submit an attendance correction request with justification', async () => {
      const res = await request(app)
        .post('/api/v1/faculty/attendance/corrections')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({
          sessionId: session._id,
          studentId: studentUser._id,
          targetStatus: 'PRESENT',
          reason: 'Student device battery died during rotating QR scan in lecture room'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('PENDING');
      expect(res.body.data.targetStatus).toBe('PRESENT');
      correctionId = res.body.data._id;
    });

    it('should reject correction request with short or missing reason', async () => {
      const res = await request(app)
        .post('/api/v1/faculty/attendance/corrections')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({
          sessionId: session._id,
          studentId: studentUser._id,
          targetStatus: 'PRESENT',
          reason: 'bad'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should allow admin to list pending correction requests', async () => {
      const res = await request(app)
        .get('/api/v1/admin/attendance/corrections?status=PENDING')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data.some(c => c._id === correctionId)).toBe(true);
    });

    it('should allow admin to approve correction, updating attendance and writing audit log', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/attendance/corrections/${correctionId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'APPROVED',
          adminNotes: 'Verified with faculty attendance log'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('APPROVED');

      // Verify Attendance collection was updated
      const attendance = await Attendance.findOne({
        attendanceSession: session._id,
        student: studentUser._id
      });
      expect(attendance).not.toBeNull();
      expect(attendance.status).toBe('PRESENT');
      expect(attendance.source).toBe('MANUAL');

      // Verify AuditLog entry
      const audit = await AuditLog.findOne({
        action: 'ATTENDANCE_CORRECTION_APPROVED',
        targetUser: studentUser._id
      });
      expect(audit).not.toBeNull();
      expect(audit.performedBy.toString()).toBe(adminUser._id.toString());
    });
  });

  describe('Step 4.2: Student Leave & On-Duty Excuse Management', () => {
    let leaveId;
    let pastSession;

    beforeAll(async () => {
      // Create a past session where student was recorded ABSENT
      pastSession = await AttendanceSession.create({
        teachingAssignment: assignment._id,
        faculty: facultyUser._id,
        subject: subject._id,
        branch: branch._id,
        department: department._id,
        semester: 6,
        academicYear: '2025-2026',
        room: 'Room 401',
        status: 'FINALIZED',
        startTime: new Date('2026-10-25T10:00:00Z'),
        createdBy: facultyUser._id
      });

      await Attendance.create({
        attendanceSession: pastSession._id,
        student: studentUser._id,
        faculty: facultyUser._id,
        teachingAssignment: assignment._id,
        enrollment: enrollment._id,
        subject: subject._id,
        branch: branch._id,
        department: department._id,
        semester: 6,
        academicYear: '2025-2026',
        status: 'ABSENT',
        source: 'QR',
        markedAt: new Date('2026-10-25T10:05:00Z')
      });
    });

    it('should allow student to submit a medical leave application', async () => {
      const res = await request(app)
        .post('/api/v1/student/leave/requests')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          type: 'MEDICAL',
          startDate: '2026-10-24',
          endDate: '2026-10-26',
          reason: 'Severe viral fever certified by campus medical officer',
          documentUrl: 'https://docs.attendx.test/med-cert-401.pdf'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('PENDING');
      expect(res.body.data.type).toBe('MEDICAL');
      leaveId = res.body.data._id;
    });

    it('should allow student to view their submitted leave requests', async () => {
      const res = await request(app)
        .get('/api/v1/student/leave/requests')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });

    it('should allow admin to approve leave and automatically flag matching sessions as EXCUSED', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/leave/requests/${leaveId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'APPROVED',
          remarks: 'Valid medical certificate verified'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.leave.status).toBe('APPROVED');
      expect(res.body.data.excusedRecordsCount).toBeGreaterThanOrEqual(1);

      // Verify the past session attendance status is now EXCUSED
      const updatedAtt = await Attendance.findOne({
        attendanceSession: pastSession._id,
        student: studentUser._id
      });
      expect(updatedAtt).not.toBeNull();
      expect(updatedAtt.status).toBe('EXCUSED');
    });
  });

  describe('Step 4.3: Defaulter Risk Detection & Automated Warning Engine', () => {
    beforeAll(async () => {
      // Add more sessions so student has a defined low attendance percentage (<75%)
      // Currently student has: 1 PRESENT (correction), 1 EXCUSED (leave)
      // Let's add 6 ABSENT sessions so total = 8, attended = 2 (25% -> CRITICAL)
      for (let i = 1; i <= 6; i++) {
        const dummySess = await AttendanceSession.create({
          teachingAssignment: assignment._id,
          faculty: facultyUser._id,
          subject: subject._id,
          branch: branch._id,
          department: department._id,
          semester: 6,
          academicYear: '2025-2026',
          room: `Room 40${i}`,
          status: 'FINALIZED',
          startTime: new Date(`2026-10-1${i}T10:00:00Z`),
          createdBy: facultyUser._id
        });

        await Attendance.create({
          attendanceSession: dummySess._id,
          student: studentUser._id,
          faculty: facultyUser._id,
          teachingAssignment: assignment._id,
          enrollment: enrollment._id,
          subject: subject._id,
          branch: branch._id,
          department: department._id,
          semester: 6,
          academicYear: '2025-2026',
          status: 'ABSENT',
          source: 'QR',
          markedAt: new Date(`2026-10-1${i}T10:00:00Z`)
        });
      }
    });

    it('should identify student as a defaulter when below 75% threshold', async () => {
      const res = await request(app)
        .get('/api/v1/reports/defaulters?threshold=75')
        .set('Authorization', `Bearer ${facultyToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);

      const studentDefaulter = res.body.data.find(d => d.student._id.toString() === studentUser._id.toString());
      expect(studentDefaulter).toBeDefined();
      expect(studentDefaulter.stats.percentage).toBeLessThan(75);
      expect(studentDefaulter.severity).toBe('CRITICAL');
      expect(studentDefaulter.stats.excusedCount).toBeGreaterThanOrEqual(1);
    });

    it('should dispatch automated warning emails to defaulters', async () => {
      const res = await request(app)
        .post('/api/v1/reports/defaulters/send-warnings')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ threshold: 75 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.sentCount).toBeGreaterThanOrEqual(1);
      expect(res.body.results[0].dispatched).toBe(true);
    });
  });
});
