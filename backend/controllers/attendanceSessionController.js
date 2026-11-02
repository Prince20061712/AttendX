const AttendanceSession = require('../models/AttendanceSession');
const TeachingAssignment = require('../models/TeachingAssignment');
const AuditLog = require('../models/AuditLog');

// Get active assignments for the faculty
exports.getAssignments = async (req, res) => {
  try {
    const facultyId = req.user.id;

    const assignments = await TeachingAssignment.find({
      faculty: facultyId,
      isActive: true
    })
    .populate('subject', 'name code')
    .populate('branch', 'name code')
    .populate('department', 'name code')
    .sort({ 'createdAt': -1 });

    res.json({
      success: true,
      data: assignments
    });

  } catch (error) {
    console.error('❌ Error fetching teaching assignments:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching assignments'
    });
  }
};

// Create a new active session
exports.createSession = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const targetAssignmentId = req.body.teachingAssignmentId || req.body.subjectId;

    if (!targetAssignmentId) {
      return res.status(400).json({ success: false, message: 'Teaching Assignment ID or Subject ID is required' });
    }

    const mongoose = require('mongoose');
    let assignment = null;
    if (mongoose.Types.ObjectId.isValid(targetAssignmentId)) {
      assignment = await TeachingAssignment.findOne({
        _id: targetAssignmentId,
        faculty: facultyId,
        isActive: true
      });
      if (!assignment) {
        assignment = await TeachingAssignment.findOne({
          subject: targetAssignmentId,
          faculty: facultyId,
          isActive: true
        });
      }
    }

    if (!assignment) {
      return res.status(403).json({ success: false, message: 'You are not authorized for this teaching assignment or course' });
    }

    // Check if faculty already has an active session
    const existingSession = await AttendanceSession.findOne({
      faculty: facultyId,
      status: 'ACTIVE'
    });

    if (existingSession) {
      return res.status(400).json({
        success: false,
        message: 'You already have an active attendance session. End it before starting a new one.',
        activeSessionId: existingSession._id
      });
    }

    // Parse location if provided
    let sessionLocation = undefined;
    if (req.body.location) {
      if (Array.isArray(req.body.location.coordinates) && req.body.location.coordinates.length === 2) {
        sessionLocation = {
          coordinates: req.body.location.coordinates,
          radius: Number(req.body.location.radius) || 50,
          room: req.body.location.room || req.body.room || null
        };
      } else if (typeof req.body.location.latitude === 'number' && typeof req.body.location.longitude === 'number') {
        sessionLocation = {
          coordinates: [req.body.location.longitude, req.body.location.latitude],
          radius: Number(req.body.location.radius) || 50,
          room: req.body.location.room || req.body.room || null
        };
      }
    } else if (typeof req.body.latitude === 'number' && typeof req.body.longitude === 'number') {
      sessionLocation = {
        coordinates: [req.body.longitude, req.body.latitude],
        radius: Number(req.body.radius) || 50,
        room: req.body.room || null
      };
    }

    // Create session
    const session = new AttendanceSession({
      faculty: facultyId,
      teachingAssignment: assignment._id,
      department: assignment.department,
      branch: assignment.branch,
      subject: assignment.subject,
      academicYear: assignment.academicYear,
      semester: assignment.semester,
      division: assignment.division,
      batch: assignment.batch,
      ...(sessionLocation && { location: sessionLocation }),
      createdBy: facultyId
    });

    await session.save();

    // Audit Log
    await AuditLog.create({
      action: 'session_started',
      performedBy: facultyId,
      targetUser: facultyId,
      reason: 'Faculty started a live attendance session',
      metadata: { sessionId: session._id, assignmentId: assignment._id },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    // Populate for response
    await session.populate('subject', 'name code');
    await session.populate('branch', 'name code');

    res.status(201).json({
      success: true,
      message: 'Attendance session started successfully',
      data: session
    });

  } catch (error) {
    console.error('❌ Error creating attendance session:', error);
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'An active session for this assignment already exists.'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Error creating attendance session'
    });
  }
};

// Get current active session
exports.getCurrentSession = async (req, res) => {
  try {
    const facultyId = req.user.id;
    
    const session = await AttendanceSession.findOne({
      faculty: facultyId,
      status: 'ACTIVE'
    })
    .populate('subject', 'name code')
    .populate('branch', 'name code');

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'No active attendance session found'
      });
    }

    res.json({
      success: true,
      data: session
    });

  } catch (error) {
    console.error('❌ Error getting current session:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting current session'
    });
  }
};

// Get history of sessions
exports.getHistory = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { page = 1, limit = 10, status } = req.query;

    const query = { faculty: facultyId };
    if (status) {
      query.status = status;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [sessions, total] = await Promise.all([
      AttendanceSession.find(query)
        .populate('subject', 'name code')
        .populate('branch', 'name code')
        .sort({ startedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      AttendanceSession.countDocuments(query)
    ]);

    res.json({
      success: true,
      data: sessions,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('❌ Error getting session history:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting session history'
    });
  }
};

// End an active session
exports.endSession = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { id } = req.params;

    const session = await AttendanceSession.findOne({
      _id: id,
      faculty: facultyId,
      status: 'ACTIVE'
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found or already ended'
      });
    }

    const endedAt = new Date();
    // Duration in minutes
    const duration = Math.round((endedAt - session.startedAt) / 60000);

    session.status = 'ENDED';
    session.endedAt = endedAt;
    session.duration = duration;
    session.endedBy = facultyId;

    await session.save();

    await AuditLog.create({
      action: 'session_ended',
      performedBy: facultyId,
      targetUser: facultyId,
      reason: 'Faculty ended a live attendance session',
      metadata: { sessionId: session._id, duration },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({
      success: true,
      message: 'Session ended successfully',
      data: {
        sessionId: session._id,
        duration,
        endedAt
      }
    });

  } catch (error) {
    console.error('❌ Error ending session:', error);
    res.status(500).json({
      success: false,
      message: 'Error ending session'
    });
  }
};

// Get expected students for a live session
exports.getExpectedStudents = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { sessionId } = req.params;

    // 1. Find the session and verify ownership
    const session = await AttendanceSession.findOne({
      _id: sessionId,
      faculty: facultyId
    });

    if (!session) {
      return res.status(404).json({ success: false, message: 'Session not found or you are not authorized' });
    }

    // 2. Find eligible active enrollments based on session criteria
    const StudentEnrollment = require('../models/StudentEnrollment');
    const enrollments = await StudentEnrollment.find({
      academicYear: session.academicYear,
      semester: session.semester,
      branch: session.branch,
      department: session.department,
      status: 'ACTIVE'
    })
    .populate('student', 'email profile.fullName profile.rollNumber faceRegistered')
    .sort({ 'student.profile.rollNumber': 1 });

    // Extract students and format for response
    const eligibleStudents = enrollments
      .filter(e => e.student) // safety check
      .map(e => ({
        _id: e.student._id,
        fullName: e.student.profile?.fullName,
        rollNumber: e.student.profile?.rollNumber,
        email: e.student.email,
        faceRegistered: e.student.faceRegistered,
        batch: e.batch,
        division: e.division,
        enrollmentId: e._id
      }));

    // 3. Fetch current attendance records for this session
    const Attendance = require('../models/Attendance');
    const attendanceRecords = await Attendance.find({ attendanceSession: sessionId }).select('student status markedAt');
    const attendanceMap = {};
    attendanceRecords.forEach(record => {
       attendanceMap[record.student.toString()] = {
          status: record.status,
          markedAt: record.markedAt
       };
    });

    // 4. Merge attendance status into eligible students list
    let presentCount = 0;
    const finalStudents = eligibleStudents.map(student => {
       const record = attendanceMap[student._id.toString()];
       if (record && record.status === 'PRESENT') presentCount++;
       return {
          ...student,
          attendanceStatus: record ? record.status : 'PENDING',
          markedAt: record ? record.markedAt : null
       };
    });

    res.json({
      success: true,
      data: finalStudents,
      stats: {
         expectedCount: finalStudents.length,
         presentCount: presentCount,
         absentCount: finalStudents.length - presentCount
      }
    });

  } catch (error) {
    console.error('❌ Error getting expected students:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting expected students'
    });
  }
};

const QRRotationService = require('../services/qrRotationService');

// Start QR Generation for an active session
exports.startSessionQR = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { id } = req.params;

    // Verify ownership
    const session = await AttendanceSession.findOne({ _id: id, faculty: facultyId });
    if (!session || session.status !== 'ACTIVE') {
      return res.status(403).json({ success: false, message: 'Invalid or inactive session' });
    }

    const qrData = await QRRotationService.rotateQR(id);
    
    res.json({
      success: true,
      message: 'QR rotation started',
      data: qrData
    });
  } catch (error) {
    console.error('❌ Error starting session QR:', error);
    res.status(500).json({ success: false, message: error.message || 'Error starting QR' });
  }
};

// Get current active QR for a session
exports.getCurrentSessionQR = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { id } = req.params;

    // Verify ownership
    const session = await AttendanceSession.findOne({ _id: id, faculty: facultyId });
    if (!session || session.status !== 'ACTIVE') {
      return res.status(403).json({ success: false, message: 'Invalid or inactive session' });
    }

    const qrData = await QRRotationService.getCurrentQR(id);
    
    res.json({
      success: true,
      data: qrData
    });
  } catch (error) {
    console.error('❌ Error getting current session QR:', error);
    res.status(500).json({ success: false, message: error.message || 'Error getting QR' });
  }
};

// Stop QR generation
exports.stopSessionQR = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { id } = req.params;

    // Verify ownership
    const session = await AttendanceSession.findOne({ _id: id, faculty: facultyId });
    if (!session) {
      return res.status(403).json({ success: false, message: 'Invalid session' });
    }

    await QRRotationService.stopRotation(id);
    
    res.json({
      success: true,
      message: 'QR rotation stopped'
    });
  } catch (error) {
    console.error('❌ Error stopping session QR:', error);
    res.status(500).json({ success: false, message: error.message || 'Error stopping QR' });
  }
};
