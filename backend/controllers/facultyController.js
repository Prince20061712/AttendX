// server/controllers/facultyController.js
const QRCode = require('qrcode');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const Subject = require('../models/Subject');
const FacultySubject = require('../models/FacultySubject');
const QRCodeModel = require('../models/QRCode');
const mongoose = require('mongoose');
const AuditLog = require('../models/AuditLog');
const TeachingAssignment = require('../models/TeachingAssignment');

// ==================== DASHBOARD & PROFILE ====================

exports.getDashboardData = async (req, res) => {
  try {
    const facultyId = req.user.id;
    console.log('📊 Fetching faculty dashboard for:', facultyId);

    // Get faculty details
    const faculty = await User.findById(facultyId)
      .select('email profile.fullName profile.department facultyId');

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty not found'
      });
    }

    // Get assigned subjects (using TeachingAssignment)
    const activeAssignments = await TeachingAssignment.find({
      faculty: facultyId,
      isActive: true
    });

    // Count unique subjects
    const uniqueSubjects = new Set(activeAssignments.map(a => a.subject.toString())).size;

    // Placeholder data for Sprint 3 compatibility
    const todaysLectures = 0;
    const upcomingLectures = 0;
    const attendancePercentage = 0;
    const qrSessions = 0;

    res.json({
      success: true,
      data: {
        faculty: {
          name: faculty.profile.fullName,
          email: faculty.email,
          department: faculty.profile.department,
          facultyId: faculty.facultyId
        },
        statistics: {
          assignedSubjects: uniqueSubjects,
          activeAssignments: activeAssignments.length,
          todaysLectures,
          upcomingLectures,
          attendancePercentage,
          qrSessions
        }
      }
    });

  } catch (error) {
    console.error('❌ Faculty dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard data'
    });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const facultyId = req.user.id;

    const faculty = await User.findById(facultyId)
      .populate('profile.department', 'name')
      .select('profile.fullName email profile.phoneNumber profile.department facultyId profile.designation profile.profileImage createdAt lastLogin');

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty profile not found'
      });
    }

    res.json({
      success: true,
      data: {
        name: faculty.profile.fullName,
        email: faculty.email,
        phone: faculty.profile.phoneNumber,
        department: faculty.profile.department,
        employeeId: faculty.facultyId,
        designation: faculty.profile.designation,
        address: faculty.profile.address,
        profileImage: faculty.profile.profileImage,
        createdDate: faculty.createdAt,
        lastLogin: faculty.lastLogin
      }
    });

  } catch (error) {
    console.error('❌ Get faculty profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching faculty profile'
    });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { name, phone, profileImage, address } = req.body;

    const faculty = await User.findById(facultyId);
    
    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty not found'
      });
    }

    // Update only allowed fields
    if (name) faculty.profile.fullName = name;
    if (phone) faculty.profile.phoneNumber = phone;
    if (profileImage) faculty.profile.profileImage = profileImage;
    if (address) faculty.profile.address = address;

    await faculty.save();

    await AuditLog.create({
      action: 'update',
      performedBy: req.user.id,
      targetUser: req.user.id,
      reason: 'Faculty updated their own profile',
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        name: faculty.profile.fullName,
        phone: faculty.profile.phoneNumber,
        profileImage: faculty.profile.profileImage,
        address: faculty.profile.address
      }
    });

  } catch (error) {
    console.error('❌ Update faculty profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating faculty profile'
    });
  }
};

exports.updatePassword = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'All password fields are required' });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New password and confirm password do not match' });
    }

    const faculty = await User.findById(facultyId).select('+password');
    if (!faculty) {
      return res.status(404).json({ success: false, message: 'Faculty not found' });
    }

    const isMatch = await faculty.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Incorrect current password' });
    }

    faculty.password = newPassword;
    await faculty.save();

    await AuditLog.create({
      action: 'update',
      performedBy: req.user.id,
      targetUser: req.user.id,
      reason: 'Faculty changed password',
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({
      success: true,
      message: 'Password updated successfully'
    });

  } catch (error) {
    console.error('❌ Update password error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating password'
    });
  }
};

exports.getAssignments = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { 
      page = 1, 
      limit = 10, 
      search = '', 
      status, 
      academicYear, 
      semester,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const query = { faculty: facultyId };
    
    if (status) {
      query.isActive = status === 'active';
    }
    
    if (academicYear) {
      query.academicYear = academicYear;
    }
    
    if (semester) {
      query.semester = Number(semester);
    }

    const pageNumber = parseInt(page, 10) || 1;
    const limitNumber = parseInt(limit, 10) || 10;
    const skip = (pageNumber - 1) * limitNumber;

    const sortObj = {};
    sortObj[sortBy] = sortOrder === 'asc' ? 1 : -1;

    let totalAssignments = await TeachingAssignment.countDocuments(query);
    let assignments = await TeachingAssignment.find(query)
      .populate('department', 'name code')
      .populate('branch', 'name code')
      .populate('subject', 'name code credits')
      .sort(sortObj)
      .skip(skip)
      .limit(limitNumber);

    // Manual search filtering if required
    if (search) {
      const searchRegex = new RegExp(search, 'i');
      assignments = assignments.filter(a => {
        return (a.subject && a.subject.name.match(searchRegex)) || 
               (a.department && a.department.name.match(searchRegex)) ||
               (a.branch && a.branch.name.match(searchRegex));
      });
      totalAssignments = assignments.length;
    }

    const formattedAssignments = assignments.map(a => ({
      id: a._id,
      department: a.department,
      branch: a.branch,
      subject: a.subject,
      semester: a.semester,
      division: a.division,
      batch: a.batch,
      room: a.room,
      academicSession: a.academicYear,
      status: a.isActive ? 'active' : 'inactive',
      createdAt: a.createdAt
    }));

    res.json({
      success: true,
      data: formattedAssignments,
      pagination: {
        total: totalAssignments,
        page: pageNumber,
        pages: Math.ceil(totalAssignments / limitNumber),
        limit: limitNumber
      }
    });

  } catch (error) {
    console.error('❌ Get assignments error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching assignments'
    });
  }
};

// ==================== SUBJECT MANAGEMENT ====================

exports.getSubjects = async (req, res) => {
  try {
    const facultyId = req.user.id;

    const assignedSubjects = await FacultySubject.find({
      faculty: facultyId,
      isActive: true
    })
    .populate('subject', 'name code credits description year semester branch')
    .populate('branch', 'name code')
    .populate('faculty', 'profile.fullName email')
    .sort({ academicYear: -1, year: 1, semester: 1 });

    // Format for frontend
    const formattedSubjects = assignedSubjects.map(assignment => ({
      _id: assignment._id,
      subject: assignment.subject,
      branch: assignment.branch,
      year: assignment.year,
      semester: assignment.semester,
      academicYear: assignment.academicYear,
      teachingHours: assignment.teachingHours,
      lectureSchedule: assignment.lectureSchedule,
      assignedAt: assignment.assignedAt
    }));

    res.json({
      success: true,
      data: formattedSubjects
    });

  } catch (error) {
    console.error('❌ Get faculty subjects error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching assigned subjects'
    });
  }
};

exports.getAvailableSubjects = async (req, res) => {
  try {
    const { branch, year, semester } = req.query;
    
    const filter = { isActive: true };
    if (branch) filter.branch = branch;
    if (year) filter.year = parseInt(year);
    if (semester) filter.semester = parseInt(semester);

    const subjects = await Subject.find(filter)
      .sort({ year: 1, semester: 1, name: 1 });

    res.json({
      success: true,
      data: subjects
    });

  } catch (error) {
    console.error('❌ Get available subjects error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching available subjects'
    });
  }
};

// ==================== STUDENT MANAGEMENT ====================

exports.getStudents = async (req, res) => {
  try {
    const { branch, year, semester, search } = req.query;
    
    const filter = { 
      role: 'student', 
      isActive: true 
    };

    if (branch) filter['profile.branch'] = branch;
    if (year) filter.year = parseInt(year);
    if (semester) filter['profile.semester'] = parseInt(semester);
    
    if (search) {
      filter.$or = [
        { email: { $regex: search, $options: 'i' } },
        { 'profile.fullName': { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } },
        { 'profile.rollNumber': { $regex: search, $options: 'i' } }
      ];
    }

    const students = await User.find(filter)
      .select('-password -faceDescriptor')
      .sort({ 'profile.fullName': 1 })
      .limit(100); // Limit for performance

    // Format students for frontend
    const formattedStudents = students.map(student => ({
      _id: student._id,
      name: student.profile.fullName,
      email: student.email,
      studentId: student.studentId,
      rollNumber: student.profile.rollNumber,
      branch: student.profile.branch,
      year: student.year,
      semester: student.profile.semester,
      isActive: student.isActive
    }));

    res.json({
      success: true,
      data: formattedStudents
    });

  } catch (error) {
    console.error('❌ Get students error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching students'
    });
  }
};

// ==================== QR CODE MANAGEMENT ====================

exports.generateQRCode = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { subjectId, branch, year, semester, duration = 15, location, lectureTopic } = req.body;

    console.log('🎫 Generating QR code for faculty:', facultyId);

    // Validation
    if (!subjectId || !branch || !year || !semester) {
      return res.status(400).json({
        success: false,
        message: 'Subject, branch, year, and semester are required'
      });
    }

    // Check if faculty is assigned to this subject
    const assignment = await FacultySubject.findOne({
      faculty: facultyId,
      subject: subjectId,
      branch: branch,
      year: parseInt(year),
      semester: parseInt(semester),
      isActive: true
    });

    if (!assignment) {
      return res.status(403).json({
        success: false,
        message: 'You are not assigned to teach this subject for the specified branch, year, and semester'
      });
    }

    // Get subject details
    const subject = await Subject.findById(subjectId);
    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found'
      });
    }

    // Stop any existing active QR codes for this faculty
    await QRCodeModel.updateMany(
      { 
        faculty: facultyId, 
        isActive: true 
      },
      { 
        isActive: false,
        status: 'expired',
        validUntil: new Date()
      }
    );

    // Create new QR code record
    const qrSession = new QRCodeModel({
      faculty: facultyId,
      subject: subjectId,
      branch: branch,
      year: parseInt(year),
      semester: parseInt(semester),
      duration: parseInt(duration),
      location: (location && typeof location === 'object') ? location : undefined,
      lectureTopic: lectureTopic || subject.name,
      academicYear: subject.academicYear || (new Date().getFullYear().toString()),
      validFrom: new Date(),
      validUntil: new Date(Date.now() + parseInt(duration) * 60000),
      isActive: true
    });

    await qrSession.save();

    // Generate QR code data
    const qrData = JSON.stringify({
      sessionId: qrSession._id.toString(),
      facultyId: facultyId,
      subjectId: subjectId,
      subject: subject.name,
      code: qrSession.code || qrSession._id.toString(),
      timestamp: Date.now()
    });

    // Generate QR code image
    const qrCodeImage = await QRCode.toDataURL(qrData);

    console.log('✅ QR code generated successfully for session:', qrSession._id);

    res.json({
      success: true,
      message: 'QR code generated successfully',
      data: {
        qrSession: {
          _id: qrSession._id,
          subject: subject.name,
          branch: branch,
          year: year,
          semester: semester,
          duration: duration,
          expiresAt: qrSession.validUntil,
          lectureTopic: qrSession.lectureTopic,
          location: qrSession.location,
          code: qrSession.code
        },
        qrCode: qrCodeImage,
        expiresAt: qrSession.validUntil
      }
    });

  } catch (error) {
    console.error('❌ Generate QR code error:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating QR code: ' + error.message
    });
  }
};

exports.getActiveQRCodes = async (req, res) => {
  try {
    const facultyId = req.user.id;

    const activeSessions = await QRCodeModel.find({
      faculty: facultyId,
      isActive: true,
      validUntil: { $gt: new Date() }
    })
    .populate('subject', 'name code')
    .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: activeSessions
    });

  } catch (error) {
    console.error('❌ Get active QR codes error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching active QR codes'
    });
  }
};

exports.stopQRCode = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { qrId } = req.params;

    const qrSession = await QRCodeModel.findOne({
      _id: qrId,
      faculty: facultyId
    });

    if (!qrSession) {
      return res.status(404).json({
        success: false,
        message: 'QR session not found'
      });
    }

    qrSession.isActive = false;
    qrSession.stoppedAt = new Date();
    await qrSession.save();

    res.json({
      success: true,
      message: 'QR session stopped successfully',
      data: {
        sessionId: qrSession._id,
        stoppedAt: qrSession.stoppedAt
      }
    });

  } catch (error) {
    console.error('❌ Stop QR code error:', error);
    res.status(500).json({
      success: false,
      message: 'Error stopping QR session'
    });
  }
};

exports.processQRScan = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { qrData, studentId } = req.body;

    console.log('📱 Processing QR scan for student:', studentId);

    if (!qrData || !studentId) {
      return res.status(400).json({
        success: false,
        message: 'QR data and student ID are required'
      });
    }

    // Parse QR data
    let parsedData;
    try {
      parsedData = JSON.parse(qrData);
    } catch (parseError) {
      return res.status(400).json({
        success: false,
        message: 'Invalid QR code data'
      });
    }

    const { sessionId, facultyId: qrFacultyId, subjectId, timestamp } = parsedData;

    // Validate session
    if (qrFacultyId !== facultyId) {
      return res.status(403).json({
        success: false,
        message: 'QR code not generated by you'
      });
    }

    const qrSession = await QRCodeModel.findOne({
      _id: sessionId,
      faculty: facultyId,
      isActive: true,
      validUntil: { $gt: new Date() }
    });

    if (!qrSession) {
      return res.status(400).json({
        success: false,
        message: 'QR session expired or invalid'
      });
    }

    // Check if student exists
    const student = await User.findOne({
      _id: studentId,
      role: 'student',
      isActive: true
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found or inactive'
      });
    }

    // Check if attendance already marked for this session
    const existingAttendance = await Attendance.findOne({
      student: studentId,
      qrSession: sessionId
    });

    if (existingAttendance) {
      return res.status(400).json({
        success: false,
        message: 'Attendance already marked for this session'
      });
    }

    // Create attendance record
    const attendance = new Attendance({
      student: studentId,
      subject: qrSession.subject,
      faculty: facultyId,
      qrSession: sessionId,
      date: new Date(),
      status: 'present',
      markedBy: facultyId,
      method: 'qr',
      branch: qrSession.branch,
      year: qrSession.year,
      semester: qrSession.semester
    });

    await attendance.save();

    // Populate for response
    await attendance.populate('student', 'profile.fullName studentId profile.rollNumber');
    await attendance.populate('subject', 'name code');

    console.log('✅ Attendance marked successfully for:', student.profile.fullName);

    res.json({
      success: true,
      message: 'Attendance marked successfully',
      data: {
        attendance: {
          _id: attendance._id,
          student: attendance.student.profile.fullName,
          rollNumber: attendance.student.profile.rollNumber,
          subject: attendance.subject.name,
          date: attendance.date,
          status: attendance.status
        },
        session: {
          subject: attendance.subject.name,
          lectureTopic: qrSession.lectureTopic,
          location: qrSession.location
        }
      }
    });

  } catch (error) {
    console.error('❌ Process QR scan error:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing QR scan: ' + error.message
    });
  }
};

// ==================== ATTENDANCE MANAGEMENT ====================

exports.getAttendanceRecords = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { subjectId, branch, year, semester, date, page = 1, limit = 20 } = req.query;

    const filter = { 
      faculty: facultyId,
      markedBy: facultyId
    };

    if (subjectId) filter.subject = subjectId;
    if (branch) filter.branch = branch;
    if (year) filter.year = parseInt(year);
    if (semester) filter.semester = parseInt(semester);
    if (date) {
      const startDate = new Date(date);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);
      filter.date = { $gte: startDate, $lte: endDate };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [attendance, total] = await Promise.all([
      Attendance.find(filter)
        .populate('student', 'profile.fullName studentId profile.rollNumber profile.branch')
        .populate('subject', 'name code')
        .sort({ date: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Attendance.countDocuments(filter)
    ]);

    res.json({
      success: true,
      data: attendance,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('❌ Get attendance records error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching attendance records'
    });
  }
};

exports.getAttendanceHistory = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { days = 30, subjectId } = req.query;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const filter = {
      faculty: facultyId,
      date: { $gte: startDate }
    };

    if (subjectId) filter.subject = subjectId;

    const attendanceHistory = await Attendance.aggregate([
      {
        $match: filter
      },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
            subject: '$subject',
            status: '$status'
          },
          count: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: 'subjects',
          localField: '_id.subject',
          foreignField: '_id',
          as: 'subject'
        }
      },
      {
        $unwind: '$subject'
      },
      {
        $group: {
          _id: {
            date: '$_id.date',
            subject: '$subject.name'
          },
          present: {
            $sum: {
              $cond: [{ $eq: ['$_id.status', 'present'] }, '$count', 0]
            }
          },
          total: { $sum: '$count' }
        }
      },
      {
        $project: {
          date: '$_id.date',
          subject: '$_id.subject',
          present: 1,
          total: 1,
          percentage: {
            $round: [
              {
                $multiply: [
                  { $divide: ['$present', '$total'] },
                  100
                ]
              },
              2
            ]
          }
        }
      },
      {
        $sort: { date: -1 }
      }
    ]);

    res.json({
      success: true,
      data: attendanceHistory
    });

  } catch (error) {
    console.error('❌ Get attendance history error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching attendance history'
    });
  }
};

exports.markManualAttendance = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { studentId, subjectId, date, status, branch, year, semester, notes } = req.body;

    console.log('📝 Marking manual attendance for student:', studentId);

    // Validation
    if (!studentId || !subjectId || !status) {
      return res.status(400).json({
        success: false,
        message: 'Student, subject, and status are required'
      });
    }

    // Check if faculty is assigned to this subject
    const assignment = await FacultySubject.findOne({
      faculty: facultyId,
      subject: subjectId,
      isActive: true
    });

    if (!assignment) {
      return res.status(403).json({
        success: false,
        message: 'You are not assigned to teach this subject'
      });
    }

    // Check if student exists
    const student = await User.findOne({
      _id: studentId,
      role: 'student',
      isActive: true
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found or inactive'
      });
    }

    // Check for existing attendance for the same date and subject
    const attendanceDate = date ? new Date(date) : new Date();
    attendanceDate.setHours(0, 0, 0, 0);
    const nextDay = new Date(attendanceDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const existingAttendance = await Attendance.findOne({
      student: studentId,
      subject: subjectId,
      date: { $gte: attendanceDate, $lt: nextDay }
    });

    if (existingAttendance) {
      // Update existing record
      existingAttendance.status = status;
      existingAttendance.notes = notes;
      existingAttendance.markedBy = facultyId;
      existingAttendance.method = 'manual';
      await existingAttendance.save();

      await existingAttendance.populate('student', 'profile.fullName studentId');
      await existingAttendance.populate('subject', 'name code');

      console.log('✅ Attendance updated for:', student.profile.fullName);

      return res.json({
        success: true,
        message: 'Attendance updated successfully',
        data: existingAttendance
      });
    }

    // Create new attendance record
    const attendance = new Attendance({
      student: studentId,
      subject: subjectId,
      faculty: facultyId,
      date: attendanceDate,
      status: status,
      markedBy: facultyId,
      method: 'manual',
      branch: branch || assignment.branch,
      year: year || assignment.year,
      semester: semester || assignment.semester,
      notes: notes
    });

    await attendance.save();

    // Populate for response
    await attendance.populate('student', 'profile.fullName studentId profile.rollNumber');
    await attendance.populate('subject', 'name code');

    console.log('✅ Manual attendance marked for:', student.profile.fullName);

    res.json({
      success: true,
      message: 'Attendance marked successfully',
      data: attendance
    });

  } catch (error) {
    console.error('❌ Mark manual attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking manual attendance: ' + error.message
    });
  }
};

exports.getClassAttendance = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { sessionId } = req.params;

    const qrSession = await QRCodeModel.findOne({
      _id: sessionId,
      faculty: facultyId
    }).populate('subject', 'name code');

    if (!qrSession) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    const attendance = await Attendance.find({
      qrSession: sessionId
    })
    .populate('student', 'profile.fullName studentId profile.rollNumber profile.branch')
    .sort({ date: -1 });

    const presentStudents = attendance.filter(record => record.status === 'present');
    const absentStudents = attendance.filter(record => record.status === 'absent');

    res.json({
      success: true,
      data: {
        session: {
          _id: qrSession._id,
          subject: qrSession.subject.name,
          branch: qrSession.branch,
          year: qrSession.year,
          semester: qrSession.semester,
          lectureTopic: qrSession.lectureTopic,
          location: qrSession.location,
          createdAt: qrSession.createdAt,
          expiresAt: qrSession.validUntil
        },
        summary: {
          total: attendance.length,
          present: presentStudents.length,
          absent: absentStudents.length,
          percentage: attendance.length > 0 ? Math.round((presentStudents.length / attendance.length) * 100) : 0
        },
        attendance: attendance
      }
    });

  } catch (error) {
    console.error('❌ Get class attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching class attendance'
    });
  }
};

// ==================== BULK ATTENDANCE OPERATIONS ====================

exports.addStudentManualAttendance = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const { students, subjectId, date, branch, year, semester } = req.body;

    console.log('📝 Adding manual attendance for', students?.length, 'students');

    if (!students || !Array.isArray(students) || students.length === 0 || !subjectId) {
      return res.status(400).json({
        success: false,
        message: 'Students array and subject ID are required'
      });
    }

    // Check if faculty is assigned to this subject
    const assignment = await FacultySubject.findOne({
      faculty: facultyId,
      subject: subjectId,
      isActive: true
    });

    if (!assignment) {
      return res.status(403).json({
        success: false,
        message: 'You are not assigned to teach this subject'
      });
    }

    const results = {
      success: [],
      failed: []
    };

    const attendanceDate = date ? new Date(date) : new Date();
    attendanceDate.setHours(0, 0, 0, 0);

    for (const studentData of students) {
      try {
        const { studentId, status, notes } = studentData;

        if (!studentId || !status) {
          results.failed.push({
            studentId: studentId || 'N/A',
            reason: 'Student ID and status are required'
          });
          continue;
        }

        // Check if student exists
        const student = await User.findOne({
          _id: studentId,
          role: 'student',
          isActive: true
        });

        if (!student) {
          results.failed.push({
            studentId,
            reason: 'Student not found or inactive'
          });
          continue;
        }

        // Check for existing attendance
        const nextDay = new Date(attendanceDate);
        nextDay.setDate(nextDay.getDate() + 1);

        const existingAttendance = await Attendance.findOne({
          student: studentId,
          subject: subjectId,
          date: { $gte: attendanceDate, $lt: nextDay }
        });

        if (existingAttendance) {
          // Update existing
          existingAttendance.status = status;
          existingAttendance.notes = notes;
          existingAttendance.markedBy = facultyId;
          existingAttendance.method = 'manual';
          await existingAttendance.save();

          results.success.push({
            studentId,
            name: student.profile.fullName,
            status: status,
            action: 'updated'
          });
        } else {
          // Create new
          const attendance = new Attendance({
            student: studentId,
            subject: subjectId,
            faculty: facultyId,
            date: attendanceDate,
            status: status,
            markedBy: facultyId,
            method: 'manual',
            branch: branch || assignment.branch,
            year: year || assignment.year,
            semester: semester || assignment.semester,
            notes: notes
          });

          await attendance.save();
          results.success.push({
            studentId,
            name: student.profile.fullName,
            status: status,
            action: 'created'
          });
        }

      } catch (error) {
        console.error('❌ Error processing student attendance:', studentData.studentId, error.message);
        results.failed.push({
          studentId: studentData.studentId || 'N/A',
          reason: error.message
        });
      }
    }

    res.json({
      success: true,
      message: `Processed ${results.success.length} students successfully, ${results.failed.length} failed`,
      data: results
    });

  } catch (error) {
    console.error('❌ Add student manual attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing bulk attendance: ' + error.message
    });
  }
};

module.exports = exports;