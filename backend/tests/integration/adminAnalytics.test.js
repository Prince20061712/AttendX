const User = require('../../models/User');
const Department = require('../../models/Department');
const Branch = require('../../models/Branch');
const Subject = require('../../models/Subject');
const TeachingAssignment = require('../../models/TeachingAssignment');
const AttendanceSession = require('../../models/AttendanceSession');
const StudentEnrollment = require('../../models/StudentEnrollment');
const Attendance = require('../../models/Attendance');
const AuditLog = require('../../models/AuditLog');
const adminController = require('../../controllers/adminController');

describe('Admin dashboard analytics', () => {
  let branch;
  let students;
  let activeSession;

  const createResponse = () => ({
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis()
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Department.deleteMany({}),
      Branch.deleteMany({}),
      Subject.deleteMany({}),
      TeachingAssignment.deleteMany({}),
      AttendanceSession.deleteMany({}),
      StudentEnrollment.deleteMany({}),
      Attendance.deleteMany({}),
      AuditLog.deleteMany({})
    ]);

    const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const admin = await User.create({
      email: `analytics-admin-${suffix}@test.com`,
      password: 'Password123!',
      role: 'admin',
      isActive: true,
      profile: { fullName: 'Analytics Admin' }
    });
    const faculty = await User.create({
      email: `analytics-faculty-${suffix}@test.com`,
      password: 'Password123!',
      role: 'faculty',
      isActive: true,
      profile: { fullName: 'Analytics Faculty' }
    });
    students = await User.create([
      {
        email: `analytics-student-one-${suffix}@test.com`,
        role: 'student',
        isActive: true,
        profile: { fullName: 'Student One' }
      },
      {
        email: `analytics-student-two-${suffix}@test.com`,
        role: 'student',
        isActive: true,
        profile: { fullName: 'Student Two' }
      }
    ]);

    const department = await Department.create({
      name: `Analytics Department ${suffix}`,
      code: `AD${suffix.slice(-5)}`,
      createdBy: admin._id
    });
    branch = await Branch.create({
      name: `Analytics Branch ${suffix}`,
      code: `AB${suffix.slice(-5)}`,
      department: department._id,
      createdBy: admin._id
    });
    const subject = await Subject.create({
      name: 'Analytics Subject',
      code: `AS${suffix.slice(-5)}`,
      department: department._id,
      branch: branch._id,
      semester: 2,
      credits: 3,
      createdBy: admin._id
    });
    const teachingAssignment = await TeachingAssignment.create({
      faculty: faculty._id,
      department: department._id,
      branch: branch._id,
      subject: subject._id,
      semester: 2,
      division: 'B',
      academicYear: '2025-2026',
      createdBy: admin._id
    });

    const enrollments = await StudentEnrollment.create(students.map(student => ({
      student: student._id,
      department: department._id,
      branch: branch._id,
      semester: 2,
      division: 'B',
      academicYear: '2025-2026',
      status: 'ACTIVE',
      createdBy: admin._id
    })));
    activeSession = await AttendanceSession.create({
      faculty: faculty._id,
      teachingAssignment: teachingAssignment._id,
      department: department._id,
      branch: branch._id,
      subject: subject._id,
      academicYear: '2025-2026',
      semester: 2,
      division: 'B',
      status: 'ACTIVE',
      createdBy: admin._id
    });

    await Attendance.create([
      {
        attendanceSession: activeSession._id,
        student: students[0]._id,
        faculty: faculty._id,
        teachingAssignment: teachingAssignment._id,
        enrollment: enrollments[0]._id,
        subject: subject._id,
        branch: branch._id,
        department: department._id,
        semester: 2,
        division: 'B',
        academicYear: '2025-2026',
        status: 'PRESENT',
        markedAt: new Date()
      },
      {
        attendanceSession: activeSession._id,
        student: students[1]._id,
        faculty: faculty._id,
        teachingAssignment: teachingAssignment._id,
        enrollment: enrollments[1]._id,
        subject: subject._id,
        branch: branch._id,
        department: department._id,
        semester: 2,
        division: 'B',
        academicYear: '2025-2026',
        status: 'ABSENT',
        markedAt: new Date()
      }
    ]);

    const oldSession = await AttendanceSession.create({
      faculty: faculty._id,
      teachingAssignment: teachingAssignment._id,
      department: department._id,
      branch: branch._id,
      subject: subject._id,
      academicYear: '2025-2026',
      semester: 2,
      division: 'B',
      status: 'FINALIZED',
      startedAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
      endedAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
      createdBy: admin._id
    });
    await Attendance.create({
      attendanceSession: oldSession._id,
      student: students[0]._id,
      faculty: faculty._id,
      teachingAssignment: teachingAssignment._id,
      enrollment: enrollments[0]._id,
      subject: subject._id,
      branch: branch._id,
      department: department._id,
      semester: 2,
      division: 'B',
      academicYear: '2025-2026',
      status: 'PRESENT',
      markedAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000)
    });
    await AuditLog.create({
      action: 'ATTENDANCE_SESSION_STARTED',
      performedBy: admin._id,
      entityType: 'AttendanceSession',
      entityId: activeSession._id
    });
  });

  it('returns dashboard aggregates from active enrollments and attendance records', async () => {
    const response = createResponse();
    await adminController.getDashboardData({ query: {} }, response);
    const result = response.json.mock.calls[0][0];

    expect(response.status).not.toHaveBeenCalled();
    expect(result.success).toBe(true);
    expect(result.data.stats).toMatchObject({
      totalUsers: 4,
      totalStudents: 2,
      totalFaculty: 1,
      activeSessions: 1,
      todayAttendance: 2,
      expectedAttendance: 2,
      attendanceRate: 50
    });
    expect(result.data.branchStats).toEqual([
      expect.objectContaining({
        branch: branch.name,
        studentCount: 2,
        attendancePercentage: 50
      })
    ]);
    expect(result.data.weeklyTrend).toHaveLength(7);
    expect(result.data.weeklyTrend.reduce((sum, day) => sum + day.attendance, 0)).toBe(2);
    expect(result.data.recentActivities[0]).toMatchObject({
      action: 'ATTENDANCE_SESSION_STARTED',
      actor: 'Analytics Admin'
    });
  });

  it('filters analytics to the requested date range and returns empty arrays without records', async () => {
    const response = createResponse();
    await adminController.getAnalytics({ query: { period: 'week' } }, response);
    const result = response.json.mock.calls[0][0];

    expect(response.status).not.toHaveBeenCalled();
    expect(result.data.attendanceTrend).toHaveLength(1);
    expect(result.data.attendanceTrend[0]).toMatchObject({ total: 2, present: 1, attendancePercentage: 50 });
    expect(result.data.branchComparison).toEqual([
      expect.objectContaining({ branch: branch.name, total: 2, present: 1, attendancePercentage: 50 })
    ]);

    await Attendance.deleteMany({});
    const emptyResponse = createResponse();
    await adminController.getAnalytics({ query: { period: 'week' } }, emptyResponse);
    const emptyResult = emptyResponse.json.mock.calls[0][0];
    expect(emptyResult.data.attendanceTrend).toEqual([]);
    expect(emptyResult.data.branchComparison).toEqual([]);
    expect(await Attendance.countDocuments()).toBe(0);
    expect(await AttendanceSession.exists({ _id: activeSession._id })).not.toBeNull();
  });
});
