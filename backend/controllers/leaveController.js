const LeaveRequest = require('../models/LeaveRequest');
const Attendance = require('../models/Attendance');
const AttendanceSession = require('../models/AttendanceSession');
const AuditLog = require('../models/AuditLog');

// POST /api/v1/student/leave/requests
// Student submits a leave application
exports.submitLeaveRequest = async (req, res) => {
  try {
    const { type, startDate, endDate, reason, documentUrl } = req.body;

    if (!type || !startDate || !endDate || !reason) {
      return res.status(400).json({
        success: false,
        message: 'type, startDate, endDate, and reason are required'
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid startDate or endDate format'
      });
    }

    if (start > end) {
      return res.status(400).json({
        success: false,
        message: 'startDate must be before or equal to endDate'
      });
    }

    const leave = await LeaveRequest.create({
      student: req.user._id,
      type,
      startDate: start,
      endDate: end,
      reason,
      documentUrl
    });

    return res.status(201).json({
      success: true,
      message: 'Leave application submitted successfully',
      data: leave
    });
  } catch (error) {
    console.error('Submit leave error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error submitting leave request'
    });
  }
};

// GET /api/v1/leave/requests
// Student views own, Admin views all
exports.getLeaves = async (req, res) => {
  try {
    const { status, type, studentId } = req.query;
    const filter = {};

    if (req.user.role === 'student') {
      filter.student = req.user._id;
    } else if (studentId) {
      filter.student = studentId;
    }

    if (status) filter.status = status.toUpperCase();
    if (type) filter.type = type.toUpperCase();

    const leaves = await LeaveRequest.find(filter)
      .populate('student', 'name email rollNumber branch semester')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: leaves.length,
      data: leaves
    });
  } catch (error) {
    console.error('Get leaves error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to retrieve leave applications'
    });
  }
};

// PATCH /api/v1/admin/leave/requests/:id
// Admin approves or rejects leave application
exports.reviewLeave = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, remarks } = req.body;

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be APPROVED or REJECTED'
      });
    }

    const leave = await LeaveRequest.findById(id).populate('student');
    if (!leave) {
      return res.status(404).json({
        success: false,
        message: 'Leave application not found'
      });
    }

    if (leave.status !== 'PENDING') {
      return res.status(400).json({
        success: false,
        message: `This leave application has already been ${leave.status}`
      });
    }

    leave.status = status;
    leave.reviewedBy = req.user._id;
    leave.reviewedAt = new Date();
    if (remarks) leave.remarks = remarks;
    await leave.save();

    // If APPROVED, mark any existing attendance records within leave period as EXCUSED
    let excusedRecordsCount = 0;
    if (status === 'APPROVED') {
      // Normalize start to beginning of day and end to end of day
      const startOfDay = new Date(leave.startDate);
      startOfDay.setHours(0, 0, 0, 0);

      const endOfDay = new Date(leave.endDate);
      endOfDay.setHours(23, 59, 59, 999);

      const updateRes = await Attendance.updateMany(
        {
          student: leave.student._id,
          markedAt: { $gte: startOfDay, $lte: endOfDay },
          status: { $ne: 'PRESENT' } // don't downgrade present to excused
        },
        {
          $set: { status: 'EXCUSED' }
        }
      );

      excusedRecordsCount = updateRes.modifiedCount || 0;

      // Log audit trail
      await AuditLog.create({
        action: 'LEAVE_APPLICATION_APPROVED',
        performedBy: req.user._id,
        targetUser: leave.student._id,
        entityType: 'LeaveRequest',
        entityId: leave._id,
        details: {
          leaveType: leave.type,
          startDate: leave.startDate,
          endDate: leave.endDate,
          excusedAttendanceRecords: excusedRecordsCount,
          remarks: remarks || ''
        }
      }).catch(err => console.warn('Audit log write error:', err.message));
    }

    return res.json({
      success: true,
      message: `Leave application ${status.toLowerCase()} successfully`,
      data: {
        leave,
        excusedRecordsCount
      }
    });
  } catch (error) {
    console.error('Review leave error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to review leave application'
    });
  }
};

