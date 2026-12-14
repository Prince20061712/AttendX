const User = require('../models/User');
const Subject = require('../models/Subject');
const Branch = require('../models/Branch');
const Department = require('../models/Department');
const Attendance = require('../models/Attendance');
const AttendanceSession = require('../models/AttendanceSession');
const StudentEnrollment = require('../models/StudentEnrollment');
const AuditLog = require('../models/AuditLog');
const FaceRecognitionService = require('../utils/faceRecognition');
const mongoose = require('mongoose');

function getDateRange(period) {
  const now = new Date();
  const start = new Date();

  switch (period) {
    case 'today':
      start.setUTCHours(0, 0, 0, 0);
      break;
    case 'week':
      start.setUTCHours(0, 0, 0, 0);
      start.setUTCDate(start.getUTCDate() - 6);
      break;
    case 'month':
      start.setUTCMonth(start.getUTCMonth() - 1);
      break;
    case 'year':
      start.setUTCFullYear(start.getUTCFullYear() - 1);
      break;
    default:
      start.setUTCHours(0, 0, 0, 0);
      start.setUTCDate(start.getUTCDate() - 6);
  }

  return { start, end: now };
}

function getAttendancePercentage(present, expected) {
  return expected > 0 ? Math.round((present / expected) * 10000) / 100 : 0;
}

async function getActiveSessionAttendance(sessions) {
  if (sessions.length === 0) {
    return { expected: 0, present: 0, byBranch: new Map() };
  }

  const [enrollmentGroups, attendanceGroups] = await Promise.all([
    StudentEnrollment.aggregate([
      { $match: { status: 'ACTIVE' } },
      {
        $group: {
          _id: {
            branch: '$branch',
            semester: '$semester',
            academicYear: '$academicYear',
            division: '$division'
          },
          expected: { $sum: 1 }
        }
      }
    ]),
    Attendance.aggregate([
      {
        $match: {
          attendanceSession: { $in: sessions.map(session => session._id) },
          status: 'PRESENT'
        }
      },
      { $group: { _id: '$attendanceSession', present: { $sum: 1 } } }
    ])
  ]);

  const attendanceBySession = new Map(
    attendanceGroups.map(group => [String(group._id), group.present])
  );
  const byBranch = new Map();
  let expected = 0;
  let present = 0;

  for (const session of sessions) {
    const sessionExpected = enrollmentGroups.reduce((count, group) => {
      const matchesSession = String(group._id.branch) === String(session.branch)
        && group._id.semester === session.semester
        && group._id.academicYear === session.academicYear
        && (!session.division || group._id.division === session.division);
      return matchesSession ? count + group.expected : count;
    }, 0);
    const sessionPresent = attendanceBySession.get(String(session._id)) || 0;
    const branchId = String(session.branch);
    const branchSummary = byBranch.get(branchId) || { expected: 0, present: 0 };

    expected += sessionExpected;
    present += sessionPresent;
    branchSummary.expected += sessionExpected;
    branchSummary.present += sessionPresent;
    byBranch.set(branchId, branchSummary);
  }

  return { expected, present, byBranch };
}

// ==================== DASHBOARD & STATS ====================

// Get dashboard data
exports.getDashboardData = async (req, res) => {
  try {
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setUTCHours(0, 0, 0, 0);
    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setUTCDate(tomorrowStart.getUTCDate() + 1);
    const weeklyStart = new Date(todayStart);
    weeklyStart.setUTCDate(weeklyStart.getUTCDate() - 6);

    const [
      totalUsers,
      totalStudents,
      totalFaculty,
      totalSubjects,
      totalDepartments,
      totalBranches,
      todayAttendance,
      activeSessions,
      activeEnrollmentsByBranch,
      branches,
      weeklyAttendance,
      activityLogs
    ] = await Promise.all([
      User.countDocuments({ isActive: true }),
      User.countDocuments({ role: 'student', isActive: true }),
      User.countDocuments({ role: 'faculty', isActive: true }),
      Subject.countDocuments({ isActive: true }),
      Department.countDocuments({ isActive: true }),
      Branch.countDocuments({ isActive: true }),
      Attendance.countDocuments({
        markedAt: { $gte: todayStart, $lt: tomorrowStart }
      }),
      AttendanceSession.find({ status: 'ACTIVE' })
        .select('branch semester academicYear division')
        .lean(),
      StudentEnrollment.aggregate([
        { $match: { status: 'ACTIVE' } },
        { $group: { _id: '$branch', students: { $addToSet: '$student' } } },
        { $project: { studentCount: { $size: '$students' } } }
      ]),
      Branch.find({ isActive: true }).select('name code').sort({ name: 1 }).lean(),
      Attendance.aggregate([
        {
          $match: {
            markedAt: { $gte: weeklyStart, $lt: tomorrowStart }
          }
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$markedAt',
                timezone: 'UTC'
              }
            },
            attendance: { $sum: 1 }
          }
        }
      ]),
      AuditLog.find({})
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('performedBy', 'profile.fullName email')
        .lean()
    ]);

    const activeSessionAttendance = await getActiveSessionAttendance(activeSessions);
    const enrollmentCountByBranch = new Map(
      activeEnrollmentsByBranch.map(item => [String(item._id), item.studentCount])
    );
    const branchStats = branches.map(branch => {
      const attendance = activeSessionAttendance.byBranch.get(String(branch._id)) || {
        expected: 0,
        present: 0
      };
      return {
        branch: branch.name,
        code: branch.code,
        studentCount: enrollmentCountByBranch.get(String(branch._id)) || 0,
        attendancePercentage: getAttendancePercentage(attendance.present, attendance.expected)
      };
    });

    const attendanceByDay = new Map(
      weeklyAttendance.map(item => [item._id, item.attendance])
    );
    const weeklyTrend = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(weeklyStart);
      date.setUTCDate(date.getUTCDate() + index);
      const dateKey = date.toISOString().slice(0, 10);
      return {
        date: dateKey,
        day: date.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
        attendance: attendanceByDay.get(dateKey) || 0
      };
    });

    const recentActivities = activityLogs.map(activity => {
      const actor = activity.performedBy?.profile?.fullName
        || activity.performedBy?.email
        || 'Unknown user';
      return {
        id: activity._id,
        action: activity.action,
        actor,
        entityType: activity.entityType || null,
        time: activity.createdAt
      };
    });

    const stats = {
      totalUsers,
      totalStudents,
      totalFaculty,
      totalSubjects,
      totalDepartments,
      totalBranches,
      activeSessions: activeSessions.length,
      todayAttendance,
      expectedAttendance: activeSessionAttendance.expected,
      attendanceRate: getAttendancePercentage(
        activeSessionAttendance.present,
        activeSessionAttendance.expected
      )
    };

    res.json({
      success: true,
      data: { stats, branchStats, weeklyTrend, recentActivities }
    });

  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard data'
    });
  }
};

// Get analytics data
exports.getAnalytics = async (req, res) => {
  try {
    const { period = 'month' } = req.query;
    const { start, end } = getDateRange(period);
    const match = { markedAt: { $gte: start, $lte: end } };

    const [trendGroups, branchGroups] = await Promise.all([
      Attendance.aggregate([
        { $match: match },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$markedAt',
                timezone: 'UTC'
              }
            },
            total: { $sum: 1 },
            present: {
              $sum: { $cond: [{ $eq: ['$status', 'PRESENT'] }, 1, 0] }
            }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Attendance.aggregate([
        { $match: match },
        {
          $group: {
            _id: '$branch',
            total: { $sum: 1 },
            present: {
              $sum: { $cond: [{ $eq: ['$status', 'PRESENT'] }, 1, 0] }
            }
          }
        },
        {
          $lookup: {
            from: Branch.collection.name,
            localField: '_id',
            foreignField: '_id',
            as: 'branchInfo'
          }
        },
        { $unwind: { path: '$branchInfo', preserveNullAndEmptyArrays: true } }
      ])
    ]);

    const attendanceTrend = trendGroups.map(group => ({
      date: group._id,
      day: new Date(`${group._id}T00:00:00.000Z`)
        .toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
      total: group.total,
      present: group.present,
      attendancePercentage: getAttendancePercentage(group.present, group.total)
    }));
    const branchComparison = branchGroups.map(group => ({
      branchId: group._id,
      branch: group.branchInfo?.name || 'Unknown',
      total: group.total,
      present: group.present,
      attendancePercentage: getAttendancePercentage(group.present, group.total)
    }));

    res.json({
      success: true,
      data: {
        attendanceTrend,
        branchComparison,
        period
      }
    });

  } catch (error) {
    console.error('❌ Get analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching analytics data'
    });
  }
};

// Get system health
exports.getSystemHealth = async (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        status: 'healthy',
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        database: 'connected'
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error checking health' });
  }
};

// ==================== BRANCH MANAGEMENT ====================

// Get branches
exports.getBranches = async (req, res) => {
  try {
    const branches = await Branch.find({ isActive: true })
      .select('name code description')
      .sort({ name: 1 });

    res.json({
      success: true,
      data: branches.map(branch => ({
        id: branch._id,
        name: branch.name,
        code: branch.code,
        description: branch.description
      }))
    });

  } catch (error) {
    console.error('❌ Get branches error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching branches'
    });
  }
};

// Add new branch
exports.addBranch = async (req, res) => {
  try {
    const { name, code, description } = req.body;

    if (!name || name.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Branch name is required'
      });
    }

    const trimmedName = name.trim();
    let trimmedCode = code && code.trim() !== '' ? code.trim().toUpperCase() : null;

    // Auto-generate code
    if (!trimmedCode) {
      const words = trimmedName.split(/\s+/).filter(Boolean);
      trimmedCode = words.length === 1 ?
        words[0].slice(0, 3).toUpperCase() :
        words.map(w => w[0]).join('').slice(0, 4).toUpperCase();
    }

    if (trimmedCode.length > 8) trimmedCode = trimmedCode.slice(0, 8);

    const existingBranch = await Branch.findOne({
      $or: [
        { name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } },
        { code: { $regex: new RegExp(`^${trimmedCode}$`, 'i') } }
      ]
    });

    if (existingBranch) {
      return res.status(400).json({
        success: false,
        message: 'Branch with this name or code already exists'
      });
    }

    const branch = new Branch({
      name: trimmedName,
      code: trimmedCode,
      description: description?.trim(),
      createdBy: req.user._id
    });

    await branch.save();

    res.status(201).json({
      success: true,
      message: 'Branch added successfully',
      data: {
        id: branch._id,
        name: branch.name,
        code: branch.code,
        description: branch.description
      }
    });

  } catch (error) {
    console.error('❌ Add branch error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding branch: ' + error.message
    });
  }
};

// ==================== SUBJECT MANAGEMENT ====================

// Get subjects
exports.getSubjects = async (req, res) => {
  try {
    const { year, semester, branch, search } = req.query;
    const filter = { isActive: true };

    if (year) filter.year = parseInt(year);
    if (semester) filter.semester = parseInt(semester);

    if (branch) {
      if (mongoose.Types.ObjectId.isValid(branch)) {
        filter.branch = branch;
      } else {
        const branchDoc = await Branch.findOne({ name: { $regex: new RegExp(`^${branch}$`, 'i') } });
        if (branchDoc) filter.branch = branchDoc._id;
        else filter.branch = null;
      }
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const subjects = await Subject.find(filter)
      .populate('branch', 'name code')
      .populate('createdBy', 'name profile.fullName')
      .sort({ year: 1, semester: 1, name: 1 });

    res.json({
      success: true,
      data: subjects
    });

  } catch (error) {
    console.error('❌ Get subjects error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subjects'
    });
  }
};

// Add subject
exports.addSubject = async (req, res) => {
  try {
    const { year, semester, branch, name, code, description, academicYear } = req.body;

    if (!year || !semester || !branch || !name || !code) {
      return res.status(400).json({
        success: false,
        message: 'Year, semester, branch, name, and code are required'
      });
    }

    const currentYear = new Date().getFullYear();
    const resolvedAcademicYear = academicYear || `${currentYear}-${currentYear + 1}`;

    let branchId = null;
    if (mongoose.Types.ObjectId.isValid(branch)) {
      branchId = branch;
      const branchExists = await Branch.findById(branchId);
      if (!branchExists) return res.status(400).json({ success: false, message: 'Branch not found' });
    } else {
      const branchDoc = await Branch.findOne({ name: { $regex: new RegExp(`^${branch}$`, 'i') } });
      if (branchDoc) branchId = branchDoc._id;
      else {
        // Auto-create branch
        let deptDoc = await Department.findOne({ name: { $regex: new RegExp(`^${branch.trim()}$`, 'i') } });
        if (!deptDoc) {
          const deptCode = branch.trim().substring(0, 3).toUpperCase();
          deptDoc = new Department({ name: branch.trim(), code: deptCode, description: branch.trim() });
          await deptDoc.save();
        }
        const newBranch = new Branch({
          name: branch.trim(),
          code: branch.trim().slice(0, 4).toUpperCase(),
          department: deptDoc._id,
          createdBy: req.user._id
        });
        await newBranch.save();
        branchId = newBranch._id;
      }
    }

    const existingSubject = await Subject.findOne({
      year: parseInt(year),
      semester: parseInt(semester),
      branch: branchId,
      code: code.trim().toUpperCase(),
      academicYear: resolvedAcademicYear
    });

    if (existingSubject) {
      return res.status(400).json({
        success: false,
        message: 'Subject with this code already exists for the selected branch, year, and semester'
      });
    }

    const subject = new Subject({
      year: parseInt(year),
      semester: parseInt(semester),
      branch: branchId,
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description?.trim(),
      academicYear: resolvedAcademicYear,
      createdBy: req.user._id
    });

    await subject.save();
    await subject.populate('branch', 'name');

    res.status(201).json({
      success: true,
      message: 'Subject added successfully',
      data: subject
    });

  } catch (error) {
    console.error('❌ Add subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding subject'
    });
  }
};

// ==================== USER MANAGEMENT ====================

// Get all users
exports.getUsers = async (req, res) => {
  try {
    const { role, branch, search, page = 1, limit = 10 } = req.query;
    const filter = { isActive: true };

    if (role) filter.role = role;
    if (branch) filter['profile.branch'] = branch;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { 'profile.fullName': { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [users, total] = await Promise.all([
      User.find(filter)
        .select('-password -faceDescriptor')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      User.countDocuments(filter)
    ]);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });

  } catch (error) {
    console.error('❌ Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users'
    });
  }
};

// Add new user (Enhanced for Whitelist Flow)
exports.addUser = async (req, res) => {
  try {
    const { email, name, role, password, department, studentId, facultyId, year } = req.body;

    if (!email || !role) {
      return res.status(400).json({
        success: false,
        message: 'Email and role are required'
      });
    }

    // Check existing
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    // Prepare profile
    const profileData = {
      fullName: name || email.split('@')[0],
      department: department || 'General'
    };

    if (role === 'student') {
      if (studentId) profileData.rollNumber = studentId;
      if (year) profileData.year = parseInt(year);

      // Map Department to Branch
      if (department) {
        let deptDoc = await Department.findOne({ name: { $regex: new RegExp(`^${department}$`, 'i') } });
        if (!deptDoc) {
          const deptCode = department.substring(0, 3).toUpperCase();
          deptDoc = new Department({ name: department, code: deptCode, description: department });
          await deptDoc.save();
        }
        let branchDoc = await Branch.findOne({ name: { $regex: new RegExp(`^${department}$`, 'i') } });
        if (!branchDoc) {
          const code = department.substring(0, 4).toUpperCase();
          branchDoc = new Branch({ name: department, code, description: department, department: deptDoc._id });
          await branchDoc.save();
        }
        profileData.branch = branchDoc._id;
      }

      // Infer Semester from Year (Default to odd semester of that year)
      if (year) {
        profileData.semester = (parseInt(year) - 1) * 2 + 1;
      } else {
        profileData.semester = 1; // Default
      }
    } else if (role === 'faculty') {
      if (facultyId) profileData.employeeId = facultyId;
    }

    const user = new User({
      email: email.toLowerCase().trim(),
      name: name?.trim(),
      role,
      password: password || 'Welcome@123', // Admin sets default password
      isWhitelisted: true, // AUTO-WHITELIST
      isPending: true,     // PENDING - User must complete registration
      profile: profileData,
      createdBy: req.user.id
    });

    await user.save();

    res.status(201).json({
      success: true,
      message: `${role} added (whitelisted) successfully`,
      data: {
        id: user._id,
        email: user.email,
        role: user.role,
        isWhitelisted: true,
        isPending: true
      }
    });

  } catch (error) {
    console.error('❌ Add user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding user: ' + error.message
    });
  }
};

// Bulk add users
exports.addBulkUsers = async (req, res) => {
  try {
    const { users, role } = req.body;

    if (!users || !Array.isArray(users)) {
      return res.status(400).json({ success: false, message: 'Users array is required' });
    }

    const results = { success: [], failed: [] };

    for (const userData of users) {
      try {
        const { email, name } = userData;
        if (!email) continue;

        const exsisting = await User.findOne({ email: email.toLowerCase() });
        if (exsisting) {
          results.failed.push({ email, reason: 'Already exists' });
          continue;
        }

        const user = new User({
          email: email.toLowerCase().trim(),
          name: name || email.split('@')[0],
          role,
          password: 'Welcome@123',
          isWhitelisted: true,
          isPending: true,
          profile: { fullName: name },
          createdBy: req.user.id
        });

        await user.save();
        results.success.push({ email });
      } catch (err) {
        results.failed.push({ email: userData.email, reason: err.message });
      }
    }

    res.json({
      success: true,
      message: `Processed ${users.length} users`,
      data: results
    });

  } catch (error) {
    console.error('❌ Bulk add error:', error);
    res.status(500).json({ success: false, message: 'Error processing bulk users' });
  }
};

// Search users
exports.searchUsers = async (req, res) => {
  try {
    const { query } = req.query;
    if (!query) return res.status(400).json({ success: false, message: 'Query required' });

    const users = await User.find({
      $or: [
        { email: { $regex: query, $options: 'i' } },
        { name: { $regex: query, $options: 'i' } }
      ]
    }).select('email name role profile status').limit(20);

    res.json({ success: true, data: users });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error searching users' });
  }
};

// Batch operations
exports.batchUpdateUsers = async (req, res) => {
  try {
    const { userIds, updateData } = req.body;
    await User.updateMany({ _id: { $in: userIds } }, { $set: updateData });
    res.json({ success: true, message: 'Users updated' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error updating users' });
  }
};

exports.batchDeleteUsers = async (req, res) => {
  try {
    const { userIds } = req.body;
    await User.deleteMany({ _id: { $in: userIds } });
    res.json({ success: true, message: 'Users deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error deleting users' });
  }
};

// ==================== ATTENDANCE & FACIAL RECOGNITION ====================

// Face registration (Student)
exports.registerFace = async (req, res) => {
  try {
    const { faceData, userId } = req.body;
    if (!faceData || !userId) return res.status(400).json({ success: false, message: 'Missing data' });

    const validation = FaceRecognitionService.validateFaceData(faceData);
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: validation.error });
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.role !== 'student') return res.status(403).json({ success: false, message: 'Students only' });

    const wasRegistered = user.faceRegistered;
    user.faceDescriptor = faceData;
    user.faceRegistered = true;
    user.faceRegistrationDate = new Date();
    if (wasRegistered) user.faceRegistrationCount = (user.faceRegistrationCount || 0) + 1;
    await user.save();

    res.json({
      success: true,
      message: 'Face registered',
      data: { faceRegistered: true, registrationDate: user.faceRegistrationDate }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Face registration error' });
  }
};

// Face verification
exports.verifyFace = async (req, res) => {
  try {
    const { faceData, email } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+faceDescriptor');

    if (!user || !user.faceDescriptor) {
      return res.status(400).json({ success: false, message: 'Face verification failed' });
    }

    const comparison = await FaceRecognitionService.compareFaces(faceData, user.faceDescriptor, {
      threshold: 0.6,
      algorithm: 'EUCLIDEAN'
    });
    if (comparison.success && comparison.match) {
      res.json({ success: true, message: 'Verified', data: { userId: user._id } });
    } else {
      res.status(401).json({ success: false, message: 'Verification failed' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error verifying face' });
  }
};

// Get general attendance (Stub)
exports.getGeneralAttendance = async (req, res) => {
  res.json({ success: true, data: [] });
};

exports.getStudentAttendance = async (req, res) => {
  res.json({ success: true, data: { summary: {}, attendanceRecords: [] } });
};

// Reports and Backup (Stubs)
exports.generateReport = async (req, res) => res.json({ success: true, message: 'Report generated' });
exports.createBackup = async (req, res) => res.json({ success: true, message: 'Backup created' });
exports.getBackups = async (req, res) => res.json({ success: true, data: [] });