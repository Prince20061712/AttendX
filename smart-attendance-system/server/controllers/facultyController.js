const QRCode = require('qrcode');
const crypto = require('crypto');
const User = require('../models/User');
const Subject = require('../models/Subject');
const Attendance = require('../models/Attendance');
const QRCodeModel = require('../models/QRCode');

// Helper function for face verification (placeholder)
const verifyFaceMatch = async (inputFace, storedFace) => {
  try {
    // TODO: Integrate with actual face recognition API
    console.log('👤 Face verification called - integrate with face recognition service');
    
    if (!inputFace || !storedFace) {
      return false;
    }
    
    // Mock implementation - replace with actual face comparison logic
    const similarityThreshold = 0.8;
    const similarity = calculateFaceSimilarity(inputFace, storedFace);
    
    return similarity >= similarityThreshold;
    
  } catch (error) {
    console.error('Face verification error:', error);
    return false;
  }
};

// Mock face similarity calculation
const calculateFaceSimilarity = (face1, face2) => {
  // This is a placeholder - implement actual face recognition logic
  return Math.random() * 0.5 + 0.5; // Returns 0.5 to 1.0
};

// Generate QR code image
const generateQRImage = async (data) => {
  try {
    return await QRCode.toDataURL(data);
  } catch (error) {
    console.error('QR image generation error:', error);
    throw new Error('Failed to generate QR image');
  }
};

const facultyController = {
  // Get faculty dashboard data
  getDashboardData: async (req, res) => {
    try {
      const facultyId = req.user.id;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      console.log('📊 Fetching faculty dashboard for:', facultyId);

      // Get faculty's assigned subjects with proper population
      const facultySubjects = await Subject.find({ 
        faculty: facultyId, 
        isActive: true 
      }).populate('branch semester');

      // Get today's attendance count
      const todayAttendance = await Attendance.countDocuments({
        faculty: facultyId,
        date: { 
          $gte: today, 
          $lt: tomorrow 
        },
        status: 'present'
      });

      // Get total students across assigned subjects
      const branchIds = facultySubjects.map(subject => subject.branch?._id).filter(Boolean);
      const semesterIds = facultySubjects.map(subject => subject.semester?._id).filter(Boolean);

      const totalStudents = await User.countDocuments({
        role: 'student',
        isActive: true,
        $or: [
          { 'profile.branch': { $in: branchIds } },
          { 'profile.semester': { $in: semesterIds } }
        ]
      });

      // Get recent attendance activities
      const recentActivities = await Attendance.find({
        faculty: facultyId
      })
      .populate('student', 'profile.fullName email profile.rollNumber')
      .populate('subject', 'name code')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

      // Get active QR codes
      const activeQRCodes = await QRCodeModel.countDocuments({
        faculty: facultyId,
        isActive: true,
        validUntil: { $gt: new Date() }
      });

      // Calculate subject-wise statistics
      const subjectStats = await Promise.all(
        facultySubjects.map(async (subject) => {
          const attendanceCount = await Attendance.countDocuments({
            subject: subject._id,
            faculty: facultyId
          });
          
          const presentCount = await Attendance.countDocuments({
            subject: subject._id,
            faculty: facultyId,
            status: 'present'
          });

          return {
            id: subject._id,
            name: subject.name,
            code: subject.code,
            branch: subject.branch?.name || 'N/A',
            semester: subject.semester?.name || 'N/A',
            totalLectures: attendanceCount,
            presentCount: presentCount,
            attendancePercentage: attendanceCount > 0 ? 
              Math.round((presentCount / attendanceCount) * 100) : 0
          };
        })
      );

      res.json({
        success: true,
        data: {
          overview: {
            totalSubjects: facultySubjects.length,
            todayAttendance,
            totalStudents,
            activeQRCodes,
            upcomingClasses: 0 // Would need schedule integration
          },
          subjectStats,
          recentActivities: recentActivities.map(activity => ({
            id: activity._id,
            studentName: activity.student?.profile?.fullName || 'Unknown Student',
            subjectName: activity.subject?.name || 'Unknown Subject',
            status: activity.status,
            date: activity.date,
            time: activity.createdAt.toLocaleTimeString(),
            method: activity.method
          }))
        }
      });

    } catch (error) {
      console.error('❌ Faculty dashboard error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching faculty dashboard data'
      });
    }
  },

  // Get faculty profile
  getProfile: async (req, res) => {
    try {
      const faculty = await User.findById(req.user.id)
        .select('-password -temporaryPassword -faceDescriptor')
        .populate('assignedSubjects', 'name code year semester branch');

      if (!faculty) {
        return res.status(404).json({
          success: false,
          message: 'Faculty not found'
        });
      }

      res.json({
        success: true,
        data: faculty
      });

    } catch (error) {
      console.error('❌ Get faculty profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching faculty profile'
      });
    }
  },

  // Update faculty profile
  updateProfile: async (req, res) => {
    try {
      const { fullName, phoneNumber, dateOfBirth, department, assignedSubjects } = req.body;

      const updateData = {
        'profile.fullName': fullName,
        'profile.phoneNumber': phoneNumber,
        'profile.dateOfBirth': dateOfBirth,
        'profile.department': department
      };

      // Remove empty fields
      Object.keys(updateData).forEach(key => {
        if (updateData[key] === undefined || updateData[key] === null) {
          delete updateData[key];
        }
      });

      const faculty = await User.findByIdAndUpdate(
        req.user.id,
        { $set: updateData },
        { new: true, runValidators: true }
      ).select('-password -temporaryPassword -faceDescriptor');

      // Update assigned subjects if provided
      if (assignedSubjects && Array.isArray(assignedSubjects)) {
        faculty.assignedSubjects = assignedSubjects;
        await faculty.save();
      }

      res.json({
        success: true,
        message: 'Profile updated successfully',
        data: faculty
      });

    } catch (error) {
      console.error('❌ Update faculty profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Error updating faculty profile'
      });
    }
  },

  // Get faculty's assigned subjects
  getFacultySubjects: async (req, res) => {
    try {
      const facultyId = req.user.id;

      const subjects = await Subject.find({ 
        faculty: facultyId,
        isActive: true 
      })
      .populate('branch', 'name')
      .populate('semester', 'name')
      .sort({ year: 1, semester: 1, name: 1 });

      res.json({
        success: true,
        data: subjects.map(subject => ({
          id: subject._id,
          name: subject.name,
          code: subject.code,
          branch: subject.branch?.name,
          semester: subject.semester?.name,
          year: subject.year,
          credits: subject.credits
        }))
      });

    } catch (error) {
      console.error('❌ Faculty subjects error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching faculty subjects'
      });
    }
  },

  // Generate QR code for attendance
  generateQRCode: async (req, res) => {
    try {
      const { subjectId, duration = 30, location } = req.body;
      const facultyId = req.user.id;

      console.log('🎫 Generating QR code for subject:', subjectId);

      // Validate subject exists and faculty is assigned to it
      const subject = await Subject.findOne({
        _id: subjectId,
        faculty: facultyId,
        isActive: true
      }).populate('branch semester');

      if (!subject) {
        return res.status(403).json({
          success: false,
          message: 'Subject not found or you are not assigned to this subject'
        });
      }

      if (duration < 1 || duration > 240) {
        return res.status(400).json({
          success: false,
          message: 'Duration must be between 1 and 240 minutes'
        });
      }

      // Generate unique token and QR code
      const token = crypto.randomBytes(20).toString('hex');
      const validFrom = new Date();
      const validUntil = new Date(validFrom.getTime() + duration * 60000);

      // Create QR code record
      const qrCode = new QRCodeModel({
        faculty: facultyId,
        subject: subjectId,
        code: token,
        duration: duration,
        validFrom: validFrom,
        validUntil: validUntil,
        location: location ? {
          type: 'Point',
          coordinates: [location.longitude, location.latitude],
          radius: location.radius || 25
        } : null,
        sessionId: `session_${Date.now()}`,
        academicYear: subject.year,
        branch: subject.branch?.name,
        semester: subject.semester
      });

      await qrCode.save();

      // Generate QR code data
      const qrData = JSON.stringify({
        code: token,
        subjectId: subjectId,
        facultyId: facultyId,
        validUntil: validUntil.getTime(),
        sessionId: qrCode.sessionId
      });

      const qrImage = await generateQRImage(qrData);

      res.json({
        success: true,
        message: 'QR code generated successfully',
        data: {
          qrCode: token,
          qrImage: qrImage,
          subject: {
            name: subject.name,
            code: subject.code,
            branch: subject.branch?.name,
            semester: subject.semester?.name
          },
          validity: {
            from: validFrom,
            until: validUntil,
            duration: duration
          },
          location: qrCode.location
        }
      });

    } catch (error) {
      console.error('❌ QR generation error:', error);
      res.status(500).json({
        success: false,
        message: 'Error generating QR code'
      });
    }
  },

  // Get active QR codes
  getActiveQRCodes: async (req, res) => {
    try {
      const facultyId = req.user.id;

      const qrCodes = await QRCodeModel.find({
        faculty: facultyId,
        isActive: true,
        validUntil: { $gt: new Date() }
      })
      .populate('subject', 'name code year semester branch')
      .sort({ createdAt: -1 });

      res.json({
        success: true,
        data: qrCodes.map(qr => ({
          id: qr._id,
          code: qr.code,
          subject: qr.subject.name,
          validFrom: qr.validFrom,
          validUntil: qr.validUntil,
          scannedCount: qr.scannedCount,
          maxScans: qr.maxScans,
          location: qr.location,
          isActive: qr.isValid()
        }))
      });

    } catch (error) {
      console.error('❌ Get active QR codes error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching active QR codes'
      });
    }
  },

  // Stop/Deactivate QR code
  stopQRCode: async (req, res) => {
    try {
      const { qrId } = req.params;
      const facultyId = req.user.id;

      const qrCode = await QRCodeModel.findOneAndUpdate(
        { 
          _id: qrId, 
          faculty: facultyId,
          isActive: true 
        },
        { 
          isActive: false,
          status: 'cancelled'
        },
        { new: true }
      );

      if (!qrCode) {
        return res.status(404).json({
          success: false,
          message: 'QR code not found or already inactive'
        });
      }

      res.json({
        success: true,
        message: 'QR code stopped successfully',
        data: {
          id: qrCode._id,
          code: qrCode.code,
          stoppedAt: new Date()
        }
      });

    } catch (error) {
      console.error('❌ Stop QR code error:', error);
      res.status(500).json({
        success: false,
        message: 'Error stopping QR code'
      });
    }
  },

  // Process QR code scan from student
  processQRScan: async (req, res) => {
    try {
      const { code, faceData, location } = req.body;
      const studentId = req.user.id;

      console.log('📱 Processing QR scan for student:', studentId);

      // Find active QR code
      const qrCode = await QRCodeModel.findOne({
        code: code,
        isActive: true,
        validUntil: { $gt: new Date() },
        scannedCount: { $lt: '$maxScans' }
      }).populate('subject faculty');

      if (!qrCode) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired QR code'
        });
      }

      // Verify QR code is still valid
      if (!qrCode.isValid()) {
        return res.status(400).json({
          success: false,
          message: 'QR code is no longer valid'
        });
      }

      // Get student details
      const student = await User.findById(studentId);
      if (!student || student.role !== 'student') {
        return res.status(403).json({
          success: false,
          message: 'Invalid student account'
        });
      }

      // Verify face data if student has registered face
      if (student.faceRegistered && faceData) {
        const faceMatch = await verifyFaceMatch(faceData, student.faceDescriptor);
        if (!faceMatch) {
          return res.status(401).json({
            success: false,
            message: 'Face verification failed'
          });
        }
      } else if (student.faceRegistered && !faceData) {
        return res.status(400).json({
          success: false,
          message: 'Face verification required for this student'
        });
      }

      // Check location validity if QR code has location constraints
      if (qrCode.location && location) {
        const isLocationValid = qrCode.isLocationValid(
          location.latitude, 
          location.longitude
        );
        
        if (!isLocationValid) {
          return res.status(400).json({
            success: false,
            message: 'You are not in the valid location range for this QR code'
          });
        }
      }

      // Check if attendance already marked for today
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);

      const existingAttendance = await Attendance.findOne({
        student: studentId,
        subject: qrCode.subject._id,
        date: {
          $gte: todayStart,
          $lte: todayEnd
        }
      });

      if (existingAttendance) {
        return res.status(400).json({
          success: false,
          message: 'Attendance already marked for today'
        });
      }

      // Create attendance record
      const attendance = new Attendance({
        student: studentId,
        faculty: qrCode.faculty._id,
        subject: qrCode.subject._id,
        qrCode: qrCode._id,
        date: new Date(),
        status: 'present',
        method: 'qr_scan',
        location: location || null,
        sessionId: qrCode.sessionId
      });

      await attendance.save();

      // Increment scan count
      qrCode.scannedCount += 1;
      qrCode.updateStatus();
      await qrCode.save();

      res.json({
        success: true,
        message: 'Attendance marked successfully',
        data: {
          subject: qrCode.subject.name,
          faculty: qrCode.faculty.profile?.fullName,
          timestamp: attendance.createdAt,
          method: 'QR Scan'
        }
      });

    } catch (error) {
      console.error('❌ QR scan processing error:', error);
      res.status(500).json({
        success: false,
        message: 'Error processing QR scan'
      });
    }
  },

  // Manual attendance marking by faculty
  markManualAttendance: async (req, res) => {
    try {
      const { studentEmail, subjectId, date = new Date(), notes } = req.body;
      const facultyId = req.user.id;

      console.log('✍️ Manual attendance marking for:', studentEmail);

      // Verify faculty is assigned to the subject
      const subject = await Subject.findOne({
        _id: subjectId,
        faculty: facultyId,
        isActive: true
      });

      if (!subject) {
        return res.status(403).json({
          success: false,
          message: 'You are not assigned to this subject'
        });
      }

      // Find student by email
      const student = await User.findOne({
        email: studentEmail.toLowerCase(),
        role: 'student',
        isActive: true
      });

      if (!student) {
        return res.status(404).json({
          success: false,
          message: 'Student not found or account is inactive'
        });
      }

      // Check if attendance already exists for the date
      const attendanceDate = new Date(date);
      attendanceDate.setHours(0, 0, 0, 0);
      
      const attendanceEnd = new Date(attendanceDate);
      attendanceEnd.setHours(23, 59, 59, 999);

      const existingAttendance = await Attendance.findOne({
        student: student._id,
        subject: subjectId,
        date: {
          $gte: attendanceDate,
          $lte: attendanceEnd
        }
      });

      if (existingAttendance) {
        return res.status(400).json({
          success: false,
          message: 'Attendance already marked for this date'
        });
      }

      // Create manual attendance record
      const attendance = new Attendance({
        student: student._id,
        faculty: facultyId,
        subject: subjectId,
        date: attendanceDate,
        status: 'present',
        method: 'manual',
        notes: notes || 'Manual entry by faculty',
        markedBy: facultyId
      });

      await attendance.save();

      res.json({
        success: true,
        message: 'Manual attendance marked successfully',
        data: {
          student: student.profile?.fullName || student.name,
          subject: subject.name,
          date: attendanceDate.toDateString(),
          method: 'manual'
        }
      });

    } catch (error) {
      console.error('❌ Manual attendance error:', error);
      res.status(500).json({
        success: false,
        message: 'Error marking manual attendance'
      });
    }
  },

  // Get attendance records for a subject
  getAttendanceRecords: async (req, res) => {
    try {
      const { subjectId, startDate, endDate, studentId } = req.query;
      const facultyId = req.user.id;

      // Verify faculty has access to the subject
      const subject = await Subject.findOne({
        _id: subjectId,
        faculty: facultyId,
        isActive: true
      });

      if (!subject) {
        return res.status(403).json({
          success: false,
          message: 'Access denied to this subject'
        });
      }

      // Build date filter
      const dateFilter = {};
      if (startDate && endDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        
        dateFilter.date = { $gte: start, $lte: end };
      }

      // Build student filter
      const studentFilter = studentId ? { student: studentId } : {};

      // Get attendance records
      const attendanceRecords = await Attendance.find({
        subject: subjectId,
        faculty: facultyId,
        ...dateFilter,
        ...studentFilter
      })
      .populate('student', 'profile.fullName email profile.rollNumber profile.branch')
      .populate('faculty', 'profile.fullName email')
      .sort({ date: -1, createdAt: -1 })
      .lean();

      // Get unique students for this subject
      const students = await User.find({
        role: 'student',
        isActive: true,
        'profile.branch': subject.branch,
        'profile.year': subject.year,
        'profile.semester': subject.semester
      }).select('profile.fullName email profile.rollNumber');

      // Calculate attendance summary
      const attendanceSummary = students.map(student => {
        const studentRecords = attendanceRecords.filter(record => 
          record.student._id.toString() === student._id.toString()
        );
        
        const presentCount = studentRecords.filter(record => record.status === 'present').length;
        
        return {
          student: {
            id: student._id,
            name: student.profile.fullName,
            email: student.email,
            rollNumber: student.profile.rollNumber
          },
          totalClasses: attendanceRecords.length,
          presentCount: presentCount,
          absentCount: attendanceRecords.length - presentCount,
          attendancePercentage: attendanceRecords.length > 0 ? 
            Math.round((presentCount / attendanceRecords.length) * 100) : 0
        };
      });

      res.json({
        success: true,
        data: {
          subject: {
            name: subject.name,
            code: subject.code,
            branch: subject.branch,
            year: subject.year,
            semester: subject.semester
          },
          attendanceRecords: attendanceRecords.map(record => ({
            id: record._id,
            studentName: record.student.profile.fullName,
            studentRollNo: record.student.profile.rollNumber,
            date: record.date,
            status: record.status,
            method: record.method,
            timestamp: record.createdAt
          })),
          summary: attendanceSummary,
          totalRecords: attendanceRecords.length,
          dateRange: { startDate, endDate }
        }
      });

    } catch (error) {
      console.error('❌ Attendance records error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching attendance records'
      });
    }
  },

  // Get available subjects (not assigned to faculty)
  getAvailableSubjects: async (req, res) => {
    try {
      const { year, branch, semester } = req.query;
      const facultyId = req.user.id;
      
      const filter = { 
        isActive: true,
        faculty: { $ne: facultyId } // Subjects not assigned to this faculty
      };

      if (year) filter.year = parseInt(year);
      if (branch) filter.branch = branch;
      if (semester) filter.semester = parseInt(semester);

      const subjects = await Subject.find(filter)
        .select('name code year semester branch credits')
        .sort({ year: 1, semester: 1, branch: 1, name: 1 });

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
  },

  // Get class attendance by session ID
  getClassAttendance: async (req, res) => {
    try {
      const { sessionId } = req.params;
      const facultyId = req.user.id;

      const attendance = await Attendance.find({ 
        sessionId: sessionId,
        faculty: facultyId 
      })
        .populate('student', 'profile.fullName email profile.rollNumber profile.branch')
        .populate('subject', 'name code')
        .sort({ createdAt: 1 });

      // Get session details from QR code
      const qrSession = await QRCodeModel.findOne({ 
        sessionId: sessionId,
        faculty: facultyId 
      }).populate('subject');

      res.json({
        success: true,
        data: {
          session: qrSession ? {
            subject: qrSession.subject.name,
            generatedAt: qrSession.createdAt,
            validUntil: qrSession.validUntil,
            totalScans: qrSession.scannedCount
          } : null,
          attendance: attendance.map(record => ({
            id: record._id,
            studentName: record.student.profile.fullName,
            rollNumber: record.student.profile.rollNumber,
            timestamp: record.createdAt,
            status: record.status,
            method: record.method
          })),
          summary: {
            totalStudents: attendance.length,
            presentCount: attendance.filter(a => a.status === 'present').length,
            absentCount: attendance.filter(a => a.status === 'absent').length
          }
        }
      });

    } catch (error) {
      console.error('❌ Get class attendance error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching class attendance'
      });
    }
  },

  // Manual student attendance addition
  addStudentManualAttendance: async (req, res) => {
    try {
      const { studentEmail, subjectId, reason } = req.body;
      const facultyId = req.user.id;

      // Find student by email
      const student = await User.findOne({ 
        email: studentEmail.toLowerCase(), 
        role: 'student',
        isActive: true 
      });

      if (!student) {
        return res.status(404).json({
          success: false,
          message: 'Student not found. Please ask admin to add this student first.'
        });
      }

      // Verify faculty has access to the subject
      const subject = await Subject.findOne({
        _id: subjectId,
        faculty: facultyId
      });

      if (!subject) {
        return res.status(403).json({
          success: false,
          message: 'You are not assigned to this subject'
        });
      }

      // Check if attendance already exists for today
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);

      const existingAttendance = await Attendance.findOne({
        student: student._id,
        subject: subjectId,
        date: { $gte: todayStart, $lte: todayEnd }
      });

      if (existingAttendance) {
        return res.status(400).json({
          success: false,
          message: 'Attendance already marked for this student today'
        });
      }

      // Create manual attendance record
      const attendance = new Attendance({
        student: student._id,
        faculty: facultyId,
        subject: subjectId,
        date: new Date(),
        status: 'present',
        method: 'manual_faculty',
        notes: `Manual addition by faculty: ${reason || 'No reason provided'}`
      });

      await attendance.save();

      res.json({
        success: true,
        message: 'Student attendance marked manually',
        data: {
          student: student.profile.fullName,
          subject: subject.name,
          attendanceId: attendance._id,
          timestamp: attendance.createdAt
        }
      });

    } catch (error) {
      console.error('❌ Add student manual attendance error:', error);
      res.status(500).json({
        success: false,
        message: 'Error adding student attendance manually'
      });
    }
  },
  // Get students for faculty
getStudents: async (req, res) => {
  try {
    const { subjectId, branch, semester } = req.query;
    const facultyId = req.user.id;

    // Get faculty's subjects to determine which students to show
    const facultySubjects = await Subject.find({ 
      faculty: facultyId,
      isActive: true 
    });

    if (facultySubjects.length === 0) {
      return res.json({
        success: true,
        data: {
          students: [],
          total: 0
        }
      });
    }

    // Build student filter based on faculty's subjects
    const studentFilter = {
      role: 'student',
      isActive: true,
      $or: facultySubjects.map(subject => ({
        'profile.branch': subject.branch,
        'profile.year': subject.year,
        'profile.semester': subject.semester
      }))
    };

    // Apply additional filters if provided
    if (branch) studentFilter['profile.branch'] = branch;
    if (semester) studentFilter['profile.semester'] = semester;

    const students = await User.find(studentFilter)
      .select('profile.fullName email profile.rollNumber profile.branch profile.year profile.semester')
      .sort({ 'profile.rollNumber': 1 });

    // If subjectId is provided, get attendance for that subject
    let attendanceData = [];
    if (subjectId) {
      const subject = await Subject.findById(subjectId);
      if (subject) {
        // Get recent attendance for this subject
        attendanceData = await Attendance.find({
          subject: subjectId,
          faculty: facultyId
        })
        .populate('student', 'profile.fullName email')
        .sort({ date: -1 })
        .limit(100);
      }
    }

    res.json({
      success: true,
      data: {
        students: students.map(student => ({
          id: student._id,
          name: student.profile.fullName,
          email: student.email,
          rollNumber: student.profile.rollNumber,
          branch: student.profile.branch,
          year: student.profile.year,
          semester: student.profile.semester
        })),
        attendance: attendanceData,
        total: students.length
      }
    });

  } catch (error) {
    console.error('❌ Get students error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching students'
    });
  }
},

  // Get attendance history with pagination
  getAttendanceHistory: async (req, res) => {
    try {
      const { subject, startDate, endDate, page = 1, limit = 20 } = req.query;
      const facultyId = req.user.id;

      const filter = { faculty: facultyId };

      if (subject) filter.subject = subject;
      if (startDate || endDate) {
        filter.date = {};
        if (startDate) filter.date.$gte = new Date(startDate);
        if (endDate) filter.date.$lte = new Date(endDate);
      }

      const skip = (parseInt(page) - 1) * parseInt(limit);

      const [attendance, total] = await Promise.all([
        Attendance.find(filter)
          .populate('student', 'profile.fullName email profile.rollNumber')
          .populate('subject', 'name code')
          .sort({ date: -1, createdAt: -1 })
          .skip(skip)
          .limit(parseInt(limit))
          .lean(),
        Attendance.countDocuments(filter)
      ]);

      res.json({
        success: true,
        data: {
          attendance,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            pages: Math.ceil(total / parseInt(limit))
          }
        }
      });

    } catch (error) {
      console.error('❌ Get attendance history error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching attendance history'
      });
    }
  }
};

module.exports = facultyController;