const mongoose = require('mongoose');
const User = require('../models/User');
const TeachingAssignment = require('../models/TeachingAssignment');
const AuditLog = require('../models/AuditLog');
const bcrypt = require('bcryptjs');
const Attendance = require('../models/Attendance');
const AttendanceSession = require('../models/AttendanceSession');
const StudentEnrollment = require('../models/StudentEnrollment');

exports.getDashboardData = async (req, res) => {
  try {
    const studentId = req.user.id;
    console.log('📊 Fetching student dashboard for:', studentId);

    const student = await User.findById(studentId)
      .select('email profile academicInfo createdAt');

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Find enrolled subjects through TeachingAssignments mapping to student's branch and semester
    let studentBranchId;
    let branchDisplayName = '';
    if (student.profile?.branch) {
      let bVal = student.profile.branch?._id || student.profile.branch;
      const Branch = require('../models/Branch');
      if (typeof bVal === 'string' && !mongoose.Types.ObjectId.isValid(bVal)) {
        const bDoc = await Branch.findOne({ $or: [{ code: bVal }, { name: bVal }] });
        if (bDoc) {
          studentBranchId = bDoc._id;
          branchDisplayName = bDoc.name || bDoc.code;
        } else {
          branchDisplayName = bVal;
        }
      } else if (mongoose.Types.ObjectId.isValid(bVal)) {
        studentBranchId = new mongoose.Types.ObjectId(bVal);
        const bDoc = await Branch.findById(studentBranchId);
        if (bDoc) branchDisplayName = bDoc.name || bDoc.code;
      }
    }

    const assignmentFilter = {
      isActive: true
    };
    if (studentBranchId) assignmentFilter.branch = studentBranchId;
    if (student.profile?.semester) assignmentFilter.semester = student.profile.semester;

    const activeAssignments = await TeachingAssignment.find(assignmentFilter)
      .populate('subject', 'name code')
      .populate('faculty', 'profile.fullName');

    // Count unique subjects and unique faculty members
    const uniqueSubjects = new Set(activeAssignments.map(a => a.subject?._id?.toString())).size;
    const uniqueFaculty = new Set(activeAssignments.map(a => a.faculty?._id?.toString())).size;

    // Fetch today's boundaries
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const Attendance = require('../models/Attendance');

    // Real data for Sprint 3.3
    const todaysLectures = await Attendance.countDocuments({
      student: studentId,
      markedAt: { $gte: startOfDay, $lte: endOfDay }
    });

    const totalAttendance = await Attendance.countDocuments({ student: studentId });
    // Assuming 100% for now if they have attendance, but this will require total session count for accurate percentage later.
    const attendancePercentage = totalAttendance > 0 ? 100 : 0; 
    const qrSessions = totalAttendance; // Temporarily map to total attendance

    const lastAttendance = await Attendance.findOne({ student: studentId }).sort({ markedAt: -1 }).select('markedAt status');

    res.json({
      success: true,
      data: {
        student: {
          name: student.profile?.fullName,
          email: student.email,
          department: student.profile?.department,
          branch: branchDisplayName || student.profile?.branch?.name || student.profile?.branch,
          semester: student.profile?.semester,
          division: student.academicInfo?.section,
          batch: student.academicInfo?.batch
        },
        statistics: {
          enrolledSubjects: uniqueSubjects,
          assignedFaculty: uniqueFaculty,
          todaysLectures,
          upcomingLectures: 0,
          attendancePercentage,
          qrSessions,
          lastAttendance: lastAttendance ? lastAttendance.markedAt : null,
          lastAttendanceStatus: lastAttendance ? lastAttendance.status : null
        }
      }
    });

  } catch (error) {
    console.error('❌ Student dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard data'
    });
  }
};

exports.deleteFaceEnrollment = async (req, res) => {
  try {
    const studentId = req.user.id || req.user._id;
    const student = await User.findById(studentId);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    student.faceDescriptor = undefined;
    student.faceRegistered = false;
    student.faceRegistrationDate = undefined;
    student.faceRegistrationCount = 0;
    student.faceData = {
      isRegistered: false,
      registeredAt: undefined,
      faceId: undefined,
      descriptor: undefined,
      lastUpdated: new Date()
    };
    student.faceConsent = {
      given: false,
      givenAt: student.faceConsent?.givenAt,
      withdrawnAt: new Date()
    };
    await student.save();

    res.json({
      success: true,
      message: 'Face enrollment deleted successfully',
      data: { faceRegistered: false }
    });
  } catch (error) {
    console.error('❌ Face enrollment deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to delete face enrollment'
    });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const studentId = req.user.id || req.user._id;

    const student = await User.findById(studentId)
      .populate('profile.branch', 'name')
      .select('profile email academicInfo createdAt lastLogin faceRegistered trustedDevices');

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found'
      });
    }

    const phone = student.profile?.phone || student.profile?.phoneNumber || '';
    const name = student.profile?.fullName || student.profile?.name || '';

    res.json({
      success: true,
      data: {
        name,
        email: student.email,
        phone,
        department: student.profile?.department,
        branch: student.profile?.branch?.name,
        semester: student.profile?.semester,
        division: student.academicInfo?.section,
        batch: student.academicInfo?.batch,
        rollNumber: student.profile?.rollNumber,
        profileImage: student.profile?.profileImage,
        createdDate: student.createdAt,
        lastLogin: student.lastLogin,
        faceRegistered: student.faceRegistered === true,
        trustedDevices: (student.trustedDevices || [])
          .filter(device => device.isApproved)
          .map(device => ({
            deviceName: device.deviceName,
            fingerprintSuffix: device.fingerprint?.slice(-6) || '',
            firstSeenAt: device.firstSeenAt,
            lastUsedAt: device.lastUsedAt
          }))
      }
    });

  } catch (error) {
    console.error('❌ Get student profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching profile data'
    });
  }
};

exports.getAttendanceHistory = async (req, res) => {
  try {
    const studentId = req.user._id;
    const requestedStatus = req.query.status?.toUpperCase();
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const allowedStatuses = ['PRESENT', 'ABSENT', 'EXCUSED'];
    if (requestedStatus && requestedStatus !== 'ALL' && !allowedStatuses.includes(requestedStatus)) {
      return res.status(400).json({
        success: false,
        message: 'status must be PRESENT, ABSENT, or EXCUSED'
      });
    }

    const [enrollments, attendanceRecords] = await Promise.all([
      StudentEnrollment.find({ student: studentId })
        .select('branch department semester academicYear division batch'),
      Attendance.find({ student: studentId })
        .populate('attendanceSession', 'startedAt endedAt status location')
        .populate('subject', 'name code')
        .populate('faculty', 'profile.fullName')
        .sort({ markedAt: -1 })
    ]);

    const enrollmentScopes = enrollments.map(enrollment => ({
      branch: enrollment.branch,
      department: enrollment.department,
      semester: enrollment.semester,
      academicYear: enrollment.academicYear
    }));
    const finalizedSessions = enrollmentScopes.length
      ? await AttendanceSession.find({
        status: 'FINALIZED',
        $or: enrollmentScopes
      })
        .populate('subject', 'name code')
        .populate('faculty', 'profile.fullName')
        .sort({ startedAt: -1 })
      : [];

    const historyBySession = new Map();
    attendanceRecords.forEach(record => {
      const session = record.attendanceSession;
      if (!session) return;
      const sessionId = session._id.toString();
      historyBySession.set(sessionId, {
        id: record._id.toString(),
        sessionId,
        subject: record.subject ? { name: record.subject.name, code: record.subject.code } : null,
        facultyName: record.faculty?.profile?.fullName || '—',
        sessionDate: session.startedAt || record.markedAt,
        markedAt: record.markedAt,
        sessionStatus: session.status,
        room: session.location?.room || '',
        status: record.status,
        source: record.source,
        verificationMethod: record.verificationMethod
      });
    });

    finalizedSessions.forEach(session => {
      const matchesEnrollment = enrollments.some(enrollment => (
        enrollment.branch.toString() === session.branch.toString()
        && enrollment.department.toString() === session.department.toString()
        && enrollment.semester === session.semester
        && enrollment.academicYear === session.academicYear
        && (!session.division || !enrollment.division || session.division === enrollment.division)
        && (!session.batch || !enrollment.batch || session.batch === enrollment.batch)
      ));
      if (!matchesEnrollment) return;

      const sessionId = session._id.toString();
      if (!historyBySession.has(sessionId)) {
        historyBySession.set(sessionId, {
          id: sessionId,
          sessionId,
          subject: session.subject ? { name: session.subject.name, code: session.subject.code } : null,
          facultyName: session.faculty?.profile?.fullName || '—',
          sessionDate: session.startedAt || session.createdAt,
          markedAt: null,
          sessionStatus: session.status,
          room: session.location?.room || '',
          status: 'ABSENT',
          source: null,
          verificationMethod: { qr: false, face: false, gps: false, liveness: false }
        });
      }
    });

    const allRecords = Array.from(historyBySession.values())
      .filter(record => !requestedStatus || requestedStatus === 'ALL' || record.status === requestedStatus)
      .sort((left, right) => new Date(right.sessionDate || 0) - new Date(left.sessionDate || 0));

    res.json({
      success: true,
      data: allRecords.slice(0, limit),
      pagination: {
        limit,
        total: allRecords.length,
        hasMore: allRecords.length > limit
      }
    });
  } catch (error) {
    console.error('Get student attendance history error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching attendance history'
    });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const studentId = req.user.id || req.user._id;
    const { name, phone, profileImage } = req.body;

    const updateFields = {};
    if (name) {
      updateFields['profile.fullName'] = name;
      updateFields['profile.name'] = name;
    }
    if (phone) {
      updateFields['profile.phoneNumber'] = phone;
      updateFields['profile.phone'] = phone;
    }
    if (profileImage) updateFields['profile.profileImage'] = profileImage;

    if (Object.keys(updateFields).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields provided for update'
      });
    }

    const updatedStudent = await User.findByIdAndUpdate(
      studentId,
      { $set: updateFields },
      { new: true, runValidators: false }
    ).select('profile');

    if (!updatedStudent) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    try {
      await AuditLog.create({
        action: 'update',
        entityType: 'USER',
        entityId: studentId,
        performedBy: studentId,
        targetUser: studentId,
        details: {
          message: 'Student updated their profile',
          updatedFields: Object.keys(updateFields)
        }
      });
    } catch (auditErr) {
      console.warn('AuditLog warning on profile update:', auditErr.message);
    }

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        name: updatedStudent.profile?.fullName || updatedStudent.profile?.name,
        phone: updatedStudent.profile?.phone || updatedStudent.profile?.phoneNumber,
        profileImage: updatedStudent.profile?.profileImage
      }
    });

  } catch (error) {
    console.error('❌ Update student profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating profile',
      error: error.message
    });
  }
};

exports.updatePassword = async (req, res) => {
  try {
    const studentId = req.user.id || req.user._id;
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide current, new, and confirm passwords'
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirm password do not match'
      });
    }

    const student = await User.findById(studentId).select('+password');
    
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, student.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Incorrect current password'
      });
    }

    const salt = await bcrypt.genSalt(10);
    student.password = await bcrypt.hash(newPassword, salt);
    await student.save({ validateBeforeSave: false });

    try {
      await AuditLog.create({
        action: 'update',
        entityType: 'USER',
        entityId: studentId,
        performedBy: studentId,
        targetUser: studentId,
        details: {
          message: 'Student changed their password'
        }
      });
    } catch (auditErr) {
      console.warn('AuditLog warning on password update:', auditErr.message);
    }

    res.json({
      success: true,
      message: 'Password updated successfully'
    });

  } catch (error) {
    console.error('❌ Student password update error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating password'
    });
  }
};

exports.getSubjects = async (req, res) => {
  try {
    const studentId = req.user.id || req.user._id;
    const { 
      page = 1, 
      limit = 10, 
      search = '', 
      semester,
      status
    } = req.query;

    const student = await User.findById(studentId).select('profile.branch profile.semester');
    if (!student || !student.profile) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found'
      });
    }

    let branchFilter;
    if (student.profile?.branch) {
      let bVal = student.profile.branch?._id || student.profile.branch;
      const Branch = require('../models/Branch');
      if (typeof bVal === 'string' && !mongoose.Types.ObjectId.isValid(bVal)) {
        const bDoc = await Branch.findOne({ $or: [{ code: bVal }, { name: bVal }] });
        if (bDoc) bVal = bDoc._id;
      }
      if (mongoose.Types.ObjectId.isValid(bVal)) {
        branchFilter = new mongoose.Types.ObjectId(bVal);
      }
    }

    const query = {};
    if (branchFilter) query.branch = branchFilter;
    if (semester || student.profile?.semester) {
      query.semester = semester ? Number(semester) : student.profile.semester;
    }

    if (status) {
      query.isActive = status === 'active';
    }

    const totalDocs = await TeachingAssignment.countDocuments(query);
    const totalPages = Math.ceil(totalDocs / limit);
    const skip = (page - 1) * limit;

    let assignments = await TeachingAssignment.find(query)
      .populate({
        path: 'subject',
        select: 'name code',
        match: search ? {
          $or: [
            { name: { $regex: search, $options: 'i' } },
            { code: { $regex: search, $options: 'i' } }
          ]
        } : {}
      })
      .populate('faculty', 'profile.fullName')
      .populate('department', 'name')
      .populate('branch', 'name')
      .skip(skip)
      .limit(Number(limit))
      .sort({ createdAt: -1 });

    // Filter out assignments where subject didn't match the search
    if (search) {
      assignments = assignments.filter(a => a.subject !== null);
    }

    const subjectsList = assignments.map(assignment => ({
      id: assignment._id,
      subjectCode: assignment.subject?.code,
      subjectName: assignment.subject?.name,
      facultyName: assignment.faculty?.profile?.fullName || 'Unassigned',
      department: assignment.department?.name,
      branch: assignment.branch?.name,
      semester: assignment.semester,
      academicSession: assignment.academicYear,
      status: assignment.isActive ? 'Active' : 'Inactive'
    }));

    res.json({
      success: true,
      data: subjectsList,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        totalPages,
        totalDocs
      }
    });

  } catch (error) {
    console.error('❌ Get student subjects error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subjects'
    });
  }
};

exports.getFaculty = async (req, res) => {
  try {
    const studentId = req.user.id || req.user._id;
    const { 
      page = 1, 
      limit = 10, 
      search = '',
      department
    } = req.query;

    const student = await User.findById(studentId).select('profile.branch profile.semester');
    if (!student || !student.profile) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found'
      });
    }

    let branchFilter;
    if (student.profile?.branch) {
      let bVal = student.profile.branch?._id || student.profile.branch;
      const Branch = require('../models/Branch');
      if (typeof bVal === 'string' && !mongoose.Types.ObjectId.isValid(bVal)) {
        const bDoc = await Branch.findOne({ $or: [{ code: bVal }, { name: bVal }] });
        if (bDoc) bVal = bDoc._id;
      }
      if (mongoose.Types.ObjectId.isValid(bVal)) {
        branchFilter = new mongoose.Types.ObjectId(bVal);
      }
    }

    const query = { isActive: true };
    if (branchFilter) query.branch = branchFilter;
    if (student.profile?.semester) query.semester = student.profile.semester;

    // Find teaching assignments for this student
    const assignments = await TeachingAssignment.find(query)
      .populate('subject', 'name')
      .populate({
        path: 'faculty',
        select: 'profile.fullName profile.department profile.designation profile.profileImage email'
      });

    // Group subjects by faculty
    const facultyMap = new Map();
    assignments.forEach(assignment => {
      if (!assignment.faculty) return;
      const fId = assignment.faculty._id.toString();
      
      if (!facultyMap.has(fId)) {
        facultyMap.set(fId, {
          faculty: assignment.faculty,
          subjects: []
        });
      }
      
      if (assignment.subject) {
        facultyMap.get(fId).subjects.push(assignment.subject.name);
      }
    });

    let facultyArray = Array.from(facultyMap.values()).map(item => ({
      id: item.faculty._id,
      name: item.faculty.profile?.fullName,
      email: item.faculty.email,
      department: item.faculty.profile?.department,
      designation: item.faculty.profile?.designation || 'Faculty',
      profileImage: item.faculty.profile?.profileImage,
      subjectsTaught: item.subjects
    }));

    // Apply search filter (client-side since we aggregated)
    if (search) {
      const searchLower = search.toLowerCase();
      facultyArray = facultyArray.filter(f => 
        f.name?.toLowerCase().includes(searchLower) ||
        f.email?.toLowerCase().includes(searchLower) ||
        f.subjectsTaught.some(s => s.toLowerCase().includes(searchLower))
      );
    }

    // Apply department filter
    if (department) {
      facultyArray = facultyArray.filter(f => f.department === department);
    }

    // Apply pagination
    const totalDocs = facultyArray.length;
    const totalPages = Math.ceil(totalDocs / limit);
    const skip = (page - 1) * limit;
    
    const paginatedFaculty = facultyArray.slice(skip, skip + Number(limit));

    res.json({
      success: true,
      data: paginatedFaculty,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        totalPages,
        totalDocs
      }
    });

  } catch (error) {
    console.error('❌ Get student faculty error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching faculty'
    });
  }
};

// Get active enrollment for the logged-in student
exports.getEnrollment = async (req, res) => {
  try {
    const studentId = req.user.id;
    const StudentEnrollment = require('../models/StudentEnrollment');

    const enrollment = await StudentEnrollment.findOne({
      student: studentId,
      status: 'ACTIVE'
    })
    .populate('department', 'name code')
    .populate('branch', 'name code');

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: 'No active enrollment found for this academic year.'
      });
    }

    res.json({
      success: true,
      data: enrollment
    });
  } catch (error) {
    console.error('❌ Error getting student enrollment:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching enrollment'
    });
  }
};
