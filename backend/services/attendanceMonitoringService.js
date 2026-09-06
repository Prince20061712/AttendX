const mongoose = require('mongoose');
const AttendanceSession = require('../models/AttendanceSession');
const StudentEnrollment = require('../models/StudentEnrollment');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const { ApiError } = require('../utils/errors');

/**
 * Service for real-time attendance monitoring.
 * All methods check that the requesting faculty is the session owner
 * or that the requester is an admin.
 */
class AttendanceMonitoringService {
  /**
   * Verify that the session exists and that the user is authorized.
   * Throws ApiError if not.
   */
  static async _authorizeSession(sessionId, user) {
    const session = await AttendanceSession.findById(sessionId)
      .populate('teachingAssignment', 'faculty branch semester academicYear')
      .lean();

    if (!session) {
      throw new ApiError(404, 'Attendance session not found');
    }

    // Admin can access any session
    if (user.role === 'admin' || user.isSystemAdmin) {
      return session;
    }

    // Faculty can only access sessions they own
    const facultyId = session.faculty?._id || session.faculty || session.teachingAssignment?.faculty?._id || session.teachingAssignment?.faculty;
    const reqUserId = (user._id || user.id || '').toString();
    if (!facultyId || facultyId.toString() !== reqUserId) {
      throw new ApiError(403, 'You are not authorized to monitor this session');
    }

    return session;
  }

  /**
   * Get session summary: expected, present, absent, percentage, duration.
   */
  static async getSessionSummary(sessionId, user) {
    const session = await this._authorizeSession(sessionId, user);

    const expectedPipeline = [
      {
        $match: {
          branch: session.branch,
          semester: session.semester,
          academicYear: session.academicYear,
          status: 'ACTIVE',
        },
      },
      { $count: 'count' },
    ];
    const expectedResult = await StudentEnrollment.aggregate(expectedPipeline);
    const expected = expectedResult.length > 0 ? expectedResult[0].count : 0;

    // Present count: distinct students with attendance record for this session
    const present = await Attendance.distinct('student', { attendanceSession: sessionId, status: 'PRESENT' }).then(ids => ids.length);

    const absent = Math.max(0, expected - present);
    const percentage = expected > 0 ? (present / expected) * 100 : 0;

    const durationSeconds = session.status === 'ACTIVE'
      ? Math.floor((Date.now() - new Date(session.startedAt).getTime()) / 1000)
      : session.endedAt
        ? Math.floor((new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime()) / 1000)
        : 0;

    return {
      session: {
        status: session.status,
        startedAt: session.startedAt,
        endedAt: session.endedAt || null,
        durationSeconds,
      },
      summary: {
        expected,
        present,
        absent,
        attendancePercentage: Math.round(percentage * 100) / 100,
      },
    };
  }

  /**
   * Get paginated list of students with their attendance status.
   * Supports search (name, rollNumber), filter (status), sorting, pagination.
   */
  static async getStudentList(sessionId, user, query = {}) {
    const session = await this._authorizeSession(sessionId, user);
    // 1. Get all active enrolled students for the session's branch/semester
    const matchEnrollment = {
      branch: session.branch,
      semester: session.semester,
      academicYear: session.academicYear,
      status: 'ACTIVE',
    };

    // Apply search filter (name or roll number)
    let searchFilter = {};
    if (query.search) {
      const searchRegex = new RegExp(query.search, 'i');
      searchFilter = {
        $or: [
          { 'student.profile.fullName': searchRegex },
          { 'student.profile.rollNumber': searchRegex },
        ],
      };
    }

    // Pagination
    const page = parseInt(query.page, 10) || 1;
    const limit = parseInt(query.limit, 10) || 20;
    const skip = (page - 1) * limit;

    // Sorting
    let sort = { 'student.profile.rollNumber': 1 }; // default
    if (query.sortBy === 'name') {
      sort = { 'student.profile.fullName': query.sortOrder === 'desc' ? -1 : 1 };
    } else if (query.sortBy === 'rollNumber') {
      sort = { 'student.profile.rollNumber': query.sortOrder === 'desc' ? -1 : 1 };
    } else if (query.sortBy === 'markedAt') {
      // sort by attendance time; students without attendance go last
      sort = { markedAt: query.sortOrder === 'desc' ? -1 : 1 };
    }

    // Aggregate: join enrollments -> users -> attendance records for this session
    const pipeline = [
      {
        $match: matchEnrollment,
      },
      {
        $lookup: {
          from: 'users',
          localField: 'student',
          foreignField: '_id',
          as: 'student',
        },
      },
      { $unwind: '$student' },
      // Apply search filter on student data
      { $match: searchFilter },
      // Left outer join with attendance for this session
      {
        $lookup: {
          from: 'attendances',
          let: { studentId: '$student._id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$student', '$$studentId'] },
                    { $eq: ['$attendanceSession', session._id] },
                  ],
                },
              },
            },
            { $limit: 1 },
          ],
          as: 'attendance',
        },
      },
      { $unwind: { path: '$attendance', preserveNullAndEmptyArrays: true } },
      // Compute status
      {
        $addFields: {
          status: {
            $cond: {
              if: '$attendance._id',
              then: 'PRESENT',
              else: 'ABSENT',
            },
          },
          markedAt: '$attendance.createdAt',
        },
      },
      // Apply status filter if provided
      ...(query.status && query.status !== 'ALL'
        ? [{ $match: { status: query.status } }]
        : []),
      // Project required fields
      {
        $project: {
          _id: '$student._id',
          rollNumber: '$student.profile.rollNumber',
          fullName: '$student.profile.fullName',
          email: '$student.email',
          status: 1,
          markedAt: 1,
        },
      },
      { $sort: sort },
      { $facet: {
        metadata: [{ $count: 'total' }],
        data: [{ $skip: skip }, { $limit: limit }],
      } },
    ];

    const result = await StudentEnrollment.aggregate(pipeline);
    const total = result[0]?.metadata[0]?.total || 0;
    const students = result[0]?.data || [];

    return {
      students,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get recent attendance events (max 10) for the session.
   */
  static async getRecentFeed(sessionId, user) {
    await this._authorizeSession(sessionId, user);

    const events = await Attendance.find({ attendanceSession: sessionId, status: 'PRESENT' })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('student', 'profile.fullName profile.rollNumber')
      .lean();

    // Format response
    return events.map(event => ({
      student: event.student?.profile?.fullName || 'Unknown',
      rollNumber: event.student?.profile?.rollNumber || '',
      markedAt: event.createdAt || event.markedAt,
      status: 'PRESENT',
    }));
  }
}

module.exports = AttendanceMonitoringService;
