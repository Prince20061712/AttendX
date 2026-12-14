const AttendanceCorrectionRequest = require('../models/AttendanceCorrectionRequest');
const AttendanceSession = require('../models/AttendanceSession');
const Attendance = require('../models/Attendance');
const StudentEnrollment = require('../models/StudentEnrollment');
const AuditLog = require('../models/AuditLog');
const User = require('../models/User');

// POST /api/v1/faculty/attendance/corrections
// Faculty submits an attendance correction request
exports.submitCorrectionRequest = async (req, res) => {
  try {
    const { sessionId, studentId, targetStatus, reason } = req.body;
    const isStudent = req.user.role === 'student';
    const requestedStudentId = isStudent ? req.user._id : studentId;
    const normalizedReason = typeof reason === 'string' ? reason.trim() : '';

    if (!sessionId || !requestedStudentId || !targetStatus || !normalizedReason) {
      return res.status(400).json({
        success: false,
        message: 'sessionId, targetStatus, and reason are required'
      });
    }

    if (normalizedReason.length < 5) {
      return res.status(400).json({
        success: false,
        message: 'Reason must be at least 5 characters long'
      });
    }

    if (!['PRESENT', 'ABSENT', 'EXCUSED', 'LATE'].includes(targetStatus)) {
      return res.status(400).json({
        success: false,
        message: 'targetStatus must be PRESENT, ABSENT, EXCUSED, or LATE'
      });
    }

    const session = await AttendanceSession.findById(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Attendance session not found'
      });
    }

    if (isStudent) {
      if (!['ENDED', 'FINALIZED'].includes(session.status)) {
        return res.status(400).json({
          success: false,
          message: 'Corrections can only be requested for completed attendance sessions'
        });
      }

      const enrollment = await StudentEnrollment.findOne({
        student: req.user._id,
        academicYear: session.academicYear,
        branch: session.branch,
        department: session.department,
        semester: session.semester
      });
      if (!enrollment
        || (session.division && enrollment.division && session.division !== enrollment.division)
        || (session.batch && enrollment.batch && session.batch !== enrollment.batch)) {
        return res.status(403).json({
          success: false,
          message: 'You are not enrolled in this attendance session'
        });
      }
    } else if (req.user.role !== 'admin' && session.faculty.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to request corrections for this session'
      });
    }

    const student = await User.findById(requestedStudentId);
    if (!student || student.role !== 'student') {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    const existingRequest = await AttendanceCorrectionRequest.findOne({
      session: sessionId,
      student: requestedStudentId,
      status: 'PENDING'
    });
    if (existingRequest) {
      return res.status(409).json({
        success: false,
        message: 'A pending correction request already exists for this session'
      });
    }

    if (isStudent) {
      const currentAttendance = await Attendance.findOne({
        attendanceSession: sessionId,
        student: requestedStudentId
      });
      if ((!currentAttendance && targetStatus === 'ABSENT')
        || (currentAttendance && currentAttendance.status === targetStatus)) {
        return res.status(400).json({
          success: false,
          message: 'The requested status does not change this attendance record'
        });
      }
    }

    const correction = await AttendanceCorrectionRequest.create({
      session: sessionId,
      student: requestedStudentId,
      requestedBy: req.user._id,
      targetStatus,
      reason: normalizedReason
    });

    return res.status(201).json({
      success: true,
      message: 'Attendance correction request submitted for administrative review',
      data: correction
    });
  } catch (error) {
    console.error('Submit correction error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error submitting correction request'
    });
  }
};

// GET /api/v1/attendance/corrections
// Admin views all, or Faculty views own
exports.getCorrections = async (req, res) => {
  try {
    const { status, sessionId, studentId } = req.query;
    const filter = {};

    if (req.user.role === 'faculty') {
      filter.requestedBy = req.user._id;
    } else if (req.user.role === 'student') {
      filter.student = req.user._id;
    }

    if (status) filter.status = status.toUpperCase();
    if (sessionId) filter.session = sessionId;
    if (studentId && req.user.role !== 'student') filter.student = studentId;

    const corrections = await AttendanceCorrectionRequest.find(filter)
      .populate({
        path: 'session',
        select: 'room startedAt endedAt status subject',
        populate: { path: 'subject', select: 'name code' }
      })
      .populate('student', 'profile.fullName profile.rollNumber email')
      .populate('requestedBy', 'profile.fullName email role')
      .populate('reviewedBy', 'profile.fullName email')
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: corrections.length,
      data: corrections
    });
  } catch (error) {
    console.error('Get corrections error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to retrieve correction requests'
    });
  }
};

// PATCH /api/v1/admin/attendance/corrections/:id
// Admin approves or rejects correction request
exports.reviewCorrection = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be APPROVED or REJECTED'
      });
    }

    const correction = await AttendanceCorrectionRequest.findById(id)
      .populate('session')
      .populate('student');

    if (!correction) {
      return res.status(404).json({
        success: false,
        message: 'Correction request not found'
      });
    }

    if (correction.status !== 'PENDING') {
      return res.status(400).json({
        success: false,
        message: `This correction request has already been ${correction.status}`
      });
    }

    correction.status = status;
    correction.reviewedBy = req.user._id;
    correction.reviewedAt = new Date();
    if (adminNotes) correction.adminNotes = adminNotes;
    await correction.save();

    // If APPROVED, update or create the Attendance record
    if (status === 'APPROVED') {
      const session = correction.session;
      const targetAttStatus = correction.targetStatus === 'LATE' ? 'PRESENT' : correction.targetStatus;

      let attendance = await Attendance.findOne({
        attendanceSession: session._id,
        student: correction.student._id
      });

      const previousStatus = attendance ? attendance.status : 'ABSENT';

      if (attendance) {
        attendance.status = targetAttStatus;
        attendance.markedAt = new Date();
        attendance.source = 'MANUAL';
        await attendance.save();
      } else {
        // Find enrollment if available
        const enrollment = await StudentEnrollment.findOne({
          student: correction.student._id,
          branch: session.branch,
          semester: session.semester
        });

        attendance = await Attendance.create({
          attendanceSession: session._id,
          student: correction.student._id,
          faculty: session.faculty,
          teachingAssignment: session.teachingAssignment,
          enrollment: enrollment?._id || session.teachingAssignment,
          subject: session.subject,
          branch: session.branch,
          department: session.department,
          semester: session.semester,
          academicYear: session.academicYear || '2025-2026',
          status: targetAttStatus,
          source: 'MANUAL',
          markedAt: new Date()
        });
      }

      // Log immutable audit entry
      await AuditLog.create({
        action: 'ATTENDANCE_CORRECTION_APPROVED',
        performedBy: req.user._id,
        targetUser: correction.student._id,
        entityType: 'Attendance',
        entityId: attendance._id,
        details: {
          correctionId: correction._id,
          sessionId: session._id,
          previousStatus,
          newStatus: targetAttStatus,
          facultyReason: correction.reason,
          adminNotes: adminNotes || ''
        }
      }).catch(err => console.warn('Audit log write error:', err.message));
    }

    return res.json({
      success: true,
      message: `Correction request ${status.toLowerCase()} successfully`,
      data: correction
    });
  } catch (error) {
    console.error('Review correction error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to review correction request'
    });
  }
};
