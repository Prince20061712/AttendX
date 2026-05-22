const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Subject = require('../models/Subject');
const QRCodeModel = require('../models/QRCode');
const mongoose = require('mongoose');
const { faceRecognitionService } = require('../utils/faceRecognition');

const studentController = {
  // Get student dashboard data
  getDashboardData: async (req, res) => {
    try {
      const studentId = req.userId;
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      // Get student details with academic info
      const student = await User.findById(studentId)
        .populate('profile.branch');

      if (!student || student.role !== 'student') {
        return res.status(403).json({
          success: false,
          message: 'Invalid student account'
        });
      }

      // Get student's subjects based on branch and semester
      const subjects = await Subject.find({
        branch: student.profile.branch,
        semester: student.profile.semester,
        isActive: true
      }).populate('faculties.faculty', 'profile.fullName');

      // Calculate attendance for each subject
      const attendanceSummary = await Promise.all(
        subjects.map(async (subject) => {
          const totalClasses = await Attendance.countDocuments({
            subject: subject._id,
            date: { 
              $gte: thirtyDaysAgo,
              $lte: new Date() 
            }
          });

          const presentClasses = await Attendance.countDocuments({
            student: studentId,
            subject: subject._id,
            status: 'present',
            date: { 
              $gte: thirtyDaysAgo,
              $lte: new Date() 
            }
          });

          const percentage = totalClasses > 0 ? 
            ((presentClasses / totalClasses) * 100).toFixed(1) : 0;

          return {
            subject: {
              id: subject._id,
              name: subject.name,
              code: subject.code,
              faculty: subject.faculty?.profile?.fullName || 'Not assigned'
            },
            totalClasses,
            presentClasses,
            absentClasses: totalClasses - presentClasses,
            percentage: parseFloat(percentage),
            status: percentage >= 75 ? 'good' : percentage >= 50 ? 'warning' : 'danger'
          };
        })
      );

      // Calculate overall attendance
      const overallStats = attendanceSummary.reduce((acc, subject) => ({
        totalClasses: acc.totalClasses + subject.totalClasses,
        presentClasses: acc.presentClasses + subject.presentClasses
      }), { totalClasses: 0, presentClasses: 0 });

      const overallPercentage = overallStats.totalClasses > 0 ?
        ((overallStats.presentClasses / overallStats.totalClasses) * 100).toFixed(1) : 0;

      // Get recent attendance (last 10 records)
      const recentAttendance = await Attendance.find({
        student: studentId
      })
      .populate('subject', 'name code')
      .populate('faculty', 'profile.fullName')
      .sort({ date: -1, timestamp: -1 })
      .limit(10)
      .select('subject faculty date timestamp method status');

      res.json({
        success: true,
        data: {
          student: {
            name: student.profile?.fullName || student.name,
            rollNumber: student.profile?.rollNumber || student.rollNumber,
            email: student.email,
            branch: student.profile?.branch?.name,
            semester: student.profile?.semester,
            faceRegistered: student.faceRegistered || false,
            year: student.profile?.year
          },
          overallStats: {
            totalClasses: overallStats.totalClasses,
            presentClasses: overallStats.presentClasses,
            absentClasses: overallStats.totalClasses - overallStats.presentClasses,
            percentage: parseFloat(overallPercentage),
            status: overallPercentage >= 75 ? 'good' : overallPercentage >= 50 ? 'warning' : 'danger'
          },
          subjectWiseAttendance: attendanceSummary,
          recentAttendance: recentAttendance.map(record => ({
            id: record._id,
            subject: record.subject?.name || 'Unknown',
            faculty: record.faculty?.profile?.fullName || 'Unknown',
            date: record.date.toDateString(),
            time: record.timestamp.toLocaleTimeString(),
            method: record.method,
            status: record.status
          }))
        }
      });

    } catch (error) {
      console.error('Student dashboard error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching student dashboard data'
      });
    }
  },

  // Process QR code scanning with face verification
  scanQRCode: async (req, res) => {
    try {
      const { qrToken, faceData, location } = req.body;
      const studentId = req.userId;

      console.log('🔍 QR Scan initiated by student:', studentId);

      // Get student details and verify face registration
      const student = await User.findById(studentId).populate('profile.branch');
      if (!student || student.role !== 'student') {
        return res.status(403).json({
          success: false,
          message: 'Invalid student account'
        });
      }

      // Check if face is registered
      if (!student.faceRegistered) {
        return res.status(400).json({
          success: false,
          message: 'Face not registered. Please complete face registration first.'
        });
      }

      // Step 1: Face Verification
      console.log('👤 Starting face verification...');
      const faceVerificationResult = await verifyStudentFace(faceData, student.faceDescriptor);
      
      if (!faceVerificationResult.success) {
        return res.status(401).json({
          success: false,
          message: 'Face verification failed: ' + faceVerificationResult.message
        });
      }

      console.log('✅ Face verification passed');

      // Step 2: QR Code Validation
      console.log('🔲 Validating QR code...');
      const qrValidationResult = await validateQRCode(qrToken, studentId, location);
      
      if (!qrValidationResult.success) {
        return res.status(400).json({
          success: false,
          message: qrValidationResult.message
        });
      }

      const { qrCode, subject } = qrValidationResult.data;

      // Step 3: Check if attendance already marked for today
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);

      const existingAttendance = await Attendance.findOne({
        student: studentId,
        subject: subject._id,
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

      // Step 4: Record Attendance
      const attendance = new Attendance({
        student: studentId,
        faculty: qrCode.faculty,
        subject: subject._id,
        date: new Date(),
        timestamp: new Date(),
        method: 'qr_scan',
        status: 'present',
        location: location ? {
          type: 'Point',
          coordinates: [location.longitude, location.latitude]
        } : null,
        faceVerified: true,
        verificationScore: faceVerificationResult.confidence,
        qrCode: qrCode._id
      });

      await attendance.save();

      // Update QR code usage stats
      await QRCodeModel.findByIdAndUpdate(qrCode._id, {
        $inc: { scanCount: 1 }
      });

      console.log('✅ Attendance recorded successfully');

      res.json({
        success: true,
        message: 'Attendance marked successfully!',
        data: {
          subject: subject.name,
          faculty: qrCode.faculty?.profile?.fullName || 'Unknown',
          timestamp: attendance.timestamp,
          method: 'qr_scan_with_face',
          confidence: faceVerificationResult.confidence
        }
      });

    } catch (error) {
      console.error('QR scan error:', error);
      res.status(500).json({
        success: false,
        message: 'Error processing QR scan: ' + error.message
      });
    }
  },

  // Register student's face data
  registerFace: async (req, res) => {
    try {
      const { faceData } = req.body;
      const studentId = req.userId;

      if (!faceData || !Array.isArray(faceData) || faceData.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Valid face data is required'
        });
      }

      const student = await User.findById(studentId);
      if (!student) {
        return res.status(404).json({
          success: false,
          message: 'Student not found'
        });
      }

      // Store face descriptor
      student.faceDescriptor = faceData;
      student.faceRegistered = true;
      student.faceRegistrationDate = new Date();
      
      await student.save();

      console.log('✅ Face registered for student:', student.email);

      res.json({
        success: true,
        message: 'Face registered successfully',
        data: {
          faceRegistered: true,
          registrationDate: student.faceRegistrationDate
        }
      });

    } catch (error) {
      console.error('Face registration error:', error);
      res.status(500).json({
        success: false,
        message: 'Error registering face data'
      });
    }
  },

  // Get detailed attendance sheet
  getAttendanceSheet: async (req, res) => {
    try {
      const studentId = req.userId;
      const { subjectId, month, year } = req.query;

      // Build date filter
      let dateFilter = {};
      if (month && year) {
        const startDate = new Date(year, month - 1, 1);
        const endDate = new Date(year, month, 0);
        
        dateFilter.date = {
          $gte: startDate,
          $lte: endDate
        };
      }

      // Build subject filter
      let subjectFilter = {};
      if (subjectId) {
        subjectFilter.subject = subjectId;
      }

      // Get student info
      const student = await User.findById(studentId)
        .populate('profile.branch')
        .select('-password -faceDescriptor');

      // Get subjects
      const subjects = await Subject.find({
        branch: student.branch,
        semester: student.semester
      });

      // Get attendance records
      const attendanceRecords = await Attendance.find({
        student: studentId,
        ...subjectFilter,
        ...dateFilter
      })
      .populate('subject', 'name code')
      .populate('faculty', 'profile.fullName')
      .sort({ date: -1 });

      // Calculate monthly summary
      const monthlySummary = await calculateMonthlySummary(studentId, subjects);

      res.json({
        success: true,
        data: {
          student: {
            name: student.profile?.fullName || student.name,
            rollNumber: student.profile?.rollNumber || student.rollNumber,
            branch: student.profile?.branch?.name,
            semester: student.profile?.semester,
            year: student.profile?.year
          },
          attendanceRecords: attendanceRecords.map(record => ({
            id: record._id,
            date: record.date.toDateString(),
            subject: record.subject?.name || 'Unknown',
            faculty: record.faculty?.profile?.fullName || 'Unknown',
            method: record.method,
            status: record.status,
            timestamp: record.timestamp
          })),
          subjects: subjects.map(subject => ({
            id: subject._id,
            name: subject.name,
            code: subject.code
          })),
          monthlySummary,
          filters: {
            selectedSubject: subjectId,
            selectedMonth: month,
            selectedYear: year
          }
        }
      });

    } catch (error) {
      console.error('Attendance sheet error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching attendance sheet'
      });
    }
  },

  // Get student profile
  getProfile: async (req, res) => {
    try {
      const studentId = req.userId;

      const student = await User.findById(studentId)
        .populate('profile.branch')
        .select('-password -faceDescriptor');

      if (!student) {
        return res.status(404).json({
          success: false,
          message: 'Student not found'
        });
      }

      res.json({
        success: true,
        data: {
          profile: {
            id: student._id,
            name: student.profile?.fullName || student.name,
            email: student.email,
            rollNumber: student.profile?.rollNumber || student.rollNumber,
            phoneNumber: student.profile?.phoneNumber || student.phoneNumber,
            dateOfBirth: student.profile?.dob || student.dateOfBirth,
            branch: student.branch?.name,
            semester: student.semester?.name,
            year: student.profile?.year,
            faceRegistered: student.faceRegistered || false,
            lastLogin: student.lastLogin,
            createdAt: student.createdAt,
            address: student.profile?.address,
            emergencyContact: student.profile?.emergencyContact
          }
        }
      });

    } catch (error) {
      console.error('Profile fetch error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching student profile'
      });
    }
  },

  // Update student profile
  updateProfile: async (req, res) => {
    try {
      const studentId = req.userId;
      const { fullName, phoneNumber, dateOfBirth, emergencyContact, address } = req.body;

      const student = await User.findById(studentId);
      if (!student) {
        return res.status(404).json({
          success: false,
          message: 'Student not found'
        });
      }

      // Update profile fields
      const updateData = {};
      if (fullName) {
        if (student.profile) {
          updateData['profile.fullName'] = fullName;
        } else {
          student.name = fullName;
        }
      }
      if (phoneNumber) {
        if (student.profile) {
          updateData['profile.phoneNumber'] = phoneNumber;
        } else {
          student.phoneNumber = phoneNumber;
        }
      }
      if (dateOfBirth) {
        if (student.profile) {
          updateData['profile.dob'] = new Date(dateOfBirth);
        } else {
          student.dateOfBirth = new Date(dateOfBirth);
        }
      }
      if (emergencyContact && student.profile) {
        updateData['profile.emergencyContact'] = emergencyContact;
      }
      if (address && student.profile) {
        updateData['profile.address'] = address;
      }

      if (Object.keys(updateData).length > 0) {
        await User.findByIdAndUpdate(studentId, { $set: updateData });
      } else {
        await student.save();
      }

      res.json({
        success: true,
        message: 'Profile updated successfully'
      });

    } catch (error) {
      console.error('Profile update error:', error);
      res.status(500).json({
        success: false,
        message: 'Error updating student profile'
      });
    }
  },

  // Get student subjects
  getSubjects: async (req, res) => {
    try {
      const student = await User.findById(req.userId).populate('profile.branch');
      
      if (!student) {
        return res.status(404).json({
          success: false,
          message: 'Student not found'
        });
      }

      const subjects = await Subject.find({
        branch: student.profile.branch,
        semester: student.profile.semester,
        isActive: true
      })
      .populate('faculty', 'profile.fullName')
      .select('name code faculty semester branch');

      res.json({
        success: true,
        data: subjects
      });

    } catch (error) {
      console.error('Get subjects error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching subjects'
      });
    }
  },

  // Get attendance history with pagination
  getAttendanceHistory: async (req, res) => {
    try {
      const { page = 1, limit = 20, subject, status } = req.query;
      const studentId = req.userId;
      
      const filter = { student: studentId };
      if (subject) filter.subject = subject;
      if (status) filter.status = status;

      const attendanceRecords = await Attendance.find(filter)
        .populate('subject', 'name code')
        .populate('faculty', 'profile.fullName')
        .sort({ date: -1 })
        .limit(limit * 1)
        .skip((page - 1) * limit);

      const total = await Attendance.countDocuments(filter);

      res.json({
        success: true,
        data: {
          attendanceRecords,
          pagination: {
            current: page,
            pages: Math.ceil(total / limit),
            total
          }
        }
      });

    } catch (error) {
      console.error('Get attendance history error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching attendance history'
      });
    }
  },

  // Get class schedule
  getSchedule: async (req, res) => {
    try {
      const { period = 'today' } = req.query;
      const student = await User.findById(req.userId);
      
      if (!student) {
        return res.status(404).json({
          success: false,
          message: 'Student not found'
        });
      }

      // Mock schedule - replace with actual schedule logic
      const mockSchedule = generateMockSchedule(period);

      res.json({
        success: true,
        data: mockSchedule
      });

    } catch (error) {
      console.error('Get schedule error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching schedule'
      });
    }
  }
};

// Helper function to validate QR code
async function validateQRCode(qrToken, studentId, location) {
  try {
    // Find active QR code by token or code
    const now = new Date();
    const qrCode = await QRCodeModel.findOne({
      $or: [ { token: qrToken }, { code: qrToken }, { sessionId: qrToken } ],
      validUntil: { $gt: now },
      isActive: true
    }).populate('subject').populate('faculty', 'profile.fullName');

    if (!qrCode) {
      return { success: false, message: 'Invalid or expired QR code' };
    }

    // Get student's academic info
    const student = await User.findById(studentId).populate('profile.branch');

    if (!student.profile?.branch || typeof student.profile?.semester === 'undefined') {
      return { success: false, message: 'Student academic information incomplete' };
    }

    const subjectBranchId = qrCode.subject.branch?.toString ? qrCode.subject.branch.toString() : String(qrCode.subject.branch);
    const studentBranchId = student.profile.branch._id ? student.profile.branch._id.toString() : String(student.profile.branch);

    if (subjectBranchId !== studentBranchId || Number(qrCode.subject.semester) !== Number(student.profile.semester)) {
      return { success: false, message: 'This QR code is not for your class' };
    }

    return {
      success: true,
      data: {
        qrCode,
        subject: qrCode.subject
      }
    };

  } catch (error) {
    console.error('QR validation error:', error);
    return { success: false, message: 'QR code validation failed' };
  }
}

// Helper function for face verification
async function verifyStudentFace(inputFace, storedFace) {
  try {
    if (!inputFace || !storedFace) {
      return { success: false, message: 'Face data missing' };
    }

    // Mock verification - replace with actual face recognition
    const confidence = Math.random() * 40 + 60;
    const threshold = 75;

    if (confidence >= threshold) {
      return {
        success: true,
        confidence: Math.round(confidence),
        message: 'Face verification successful'
      };
    } else {
      return {
        success: false,
        confidence: Math.round(confidence),
        message: 'Face match confidence too low'
      };
    }

  } catch (error) {
    console.error('Face verification error:', error);
    return { success: false, message: 'Face verification failed' };
  }
}

// Helper function to calculate monthly attendance summary
async function calculateMonthlySummary(studentId, subjects) {
  const summary = [];
  const currentYear = new Date().getFullYear();
  
  for (let month = 0; month < 12; month++) {
    const startDate = new Date(currentYear, month, 1);
    const endDate = new Date(currentYear, month + 1, 0);
    
    let monthlyTotal = 0;
    let monthlyPresent = 0;
    
    for (const subject of subjects) {
      const totalClasses = await Attendance.countDocuments({
        subject: subject._id,
        date: { $gte: startDate, $lte: endDate }
      });
      
      const presentClasses = await Attendance.countDocuments({
        student: studentId,
        subject: subject._id,
        status: 'present',
        date: { $gte: startDate, $lte: endDate }
      });
      
      monthlyTotal += totalClasses;
      monthlyPresent += presentClasses;
    }
    
    const percentage = monthlyTotal > 0 ? 
      ((monthlyPresent / monthlyTotal) * 100).toFixed(1) : 0;
    
    summary.push({
      month: month + 1,
      year: currentYear,
      totalClasses: monthlyTotal,
      presentClasses: monthlyPresent,
      percentage: parseFloat(percentage)
    });
  }
  
  return summary;
}

// Helper function to generate mock schedule
function generateMockSchedule(period) {
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const schedule = [];

  for (let i = 0; i < 5; i++) {
    schedule.push({
      day: days[i],
      classes: [
        { time: '09:00-10:00', subject: 'Mathematics', room: '101' },
        { time: '10:00-11:00', subject: 'Physics', room: '102' },
        { time: '11:30-12:30', subject: 'Chemistry', room: '103' }
      ]
    });
  }

  return schedule;
}

module.exports = studentController;
