const mongoose = require('mongoose');
const AttendanceSession = require('../models/AttendanceSession');
const StudentEnrollment = require('../models/StudentEnrollment');
const Attendance = require('../models/Attendance');
const AuditLog = require('../models/AuditLog');
const { ApiError } = require('../utils/errors');

class AttendanceFinalizationService {
  /**
   * Validates if a user is authorized to finalize this session.
   * Only admin or the faculty who owns the session can finalize.
   */
  static _checkAuthorization(session, user) {
    if (user.role === 'admin' || user.isSystemAdmin) return true;
    
    const facultyId = session.faculty?._id || session.faculty || session.teachingAssignment?.faculty?._id || session.teachingAssignment?.faculty;
    const reqUserId = (user._id || user.id || '').toString();
    if (!facultyId || facultyId.toString() !== reqUserId) {
      throw new ApiError(403, 'You are not authorized to finalize this session');
    }
  }

  /**
   * Finalizes an attendance session.
   * If already finalized, returns the existing statistics idempotently.
   * @param {string} sessionId 
   * @param {Object} user 
   * @returns {Object} statistics
   */
  static async finalizeSession(sessionId, user) {
    const session = await AttendanceSession.findById(sessionId);
    
    if (!session) {
      throw new ApiError(404, 'Attendance session not found');
    }

    // 1. Authorization
    this._checkAuthorization(session, user);

    // 2. Idempotency Check
    if (session.status === 'FINALIZED' || session.finalized) {
      return {
        expected: session.finalStatistics.expected,
        present: session.finalStatistics.present,
        absent: session.finalStatistics.absent,
        attendancePercentage: session.finalStatistics.attendancePercentage
      };
    }

    // 3. State Check
    if (session.status === 'ACTIVE') {
      throw new ApiError(400, 'Cannot finalize an active session. Please end the session first.');
    }

    // 4. Calculate Final Statistics
    // Expected students: active enrollments for the branch/semester/academicYear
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
    const present = await Attendance.distinct('student', { session: session._id, status: 'PRESENT' }).then(ids => ids.length);
    // Wait, the Attendance model uses 'attendanceSession' for the reference, not 'session'.
    const presentCount = await Attendance.distinct('student', { attendanceSession: session._id, status: 'PRESENT' }).then(ids => ids.length);

    const absent = Math.max(0, expected - presentCount);
    const percentage = expected > 0 ? (presentCount / expected) * 100 : 0;
    const roundedPercentage = Math.round(percentage * 100) / 100;

    const finalStats = {
      expected: expected,
      present: presentCount,
      absent: absent,
      attendancePercentage: roundedPercentage
    };

    // 5. Update Session
    session.status = 'FINALIZED';
    session.finalized = true;
    session.finalizedAt = new Date();
    session.finalizedBy = user.id;
    session.finalStatistics = finalStats;

    await session.save();

    // 6. Audit Log
    await AuditLog.create({
      action: 'session_finalized',
      performedBy: user.id,
      targetUser: user.id, // Or null, but required by schema if not modified
      reason: 'Faculty finalized the attendance session',
      metadata: new Map([
        ['sessionId', session._id.toString()],
        ['expected', finalStats.expected.toString()],
        ['present', finalStats.present.toString()],
        ['absent', finalStats.absent.toString()],
        ['percentage', finalStats.attendancePercentage.toString()]
      ])
    });

    return finalStats;
  }
}

module.exports = AttendanceFinalizationService;
