const User = require('../models/User');
const Subject = require('../models/Subject');
const Attendance = require('../models/Attendance');
const mongoose = require('mongoose');

// Helper function to get date range
function getDateRange(period) {
  const now = new Date();
  const start = new Date();
  
  switch (period) {
    case 'today':
      start.setHours(0, 0, 0, 0);
      break;
    case 'week':
      start.setDate(now.getDate() - 7);
      break;
    case 'month':
      start.setMonth(now.getMonth() - 1);
      break;
    case 'year':
      start.setFullYear(now.getFullYear() - 1);
      break;
    default:
      start.setDate(now.getDate() - 7);
  }
  
  return { start, end: now };
}

// Face comparison function
const compareFaces = async (inputFace, storedFace) => {
  try {
    console.log('👤 Comparing faces...');
    
    if (!inputFace || !storedFace) {
      return false;
    }
    
    const similarityThreshold = 0.8;
    const similarity = calculateFaceSimilarity(inputFace, storedFace);
    
    return similarity >= similarityThreshold;
    
  } catch (error) {
    console.error('Face comparison error:', error);
    return false;
  }
};

// Mock face similarity calculation
const calculateFaceSimilarity = (face1, face2) => {
  return Math.random() * 0.5 + 0.5; // Returns 0.5 to 1.0
};

// ==================== DASHBOARD CONTROLLERS ====================

// Get dashboard data
exports.getDashboardData = async (req, res) => {
  try {
    const { period = 'week' } = req.params || req.query;
    const dateRange = getDateRange(period);

    console.log('📊 Fetching dashboard data for period:', period);

    // Get basic counts
    const [totalStudents, totalFaculty, totalSubjects, totalAdmins] = await Promise.all([
      User.countDocuments({ role: 'student', isActive: true }),
      User.countDocuments({ role: 'faculty', isActive: true }),
      Subject.countDocuments({ isActive: true }),
      User.countDocuments({ role: 'admin', isActive: true })
    ]);

    // Get today's attendance
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const todayStats = await Attendance.aggregate([
      {
        $match: {
          date: { $gte: todayStart, $lte: todayEnd }
        }
      },
      {
        $group: {
          _id: null,
          present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          total: { $sum: 1 }
        }
      }
    ]);

    const todayAttendance = todayStats.length > 0 ? todayStats[0] : { present: 0, total: 0 };

    // Get attendance statistics for the period
    const attendanceStats = await Attendance.aggregate([
      {
        $match: {
          date: { $gte: dateRange.start, $lte: dateRange.end }
        }
      },
      {
        $group: {
          _id: null,
          totalPresent: { 
            $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] }
          },
          totalRecords: { $sum: 1 }
        }
      }
    ]);

    const averageAttendance = attendanceStats.length > 0 && attendanceStats[0].totalRecords > 0
      ? Math.round((attendanceStats[0].totalPresent / attendanceStats[0].totalRecords) * 100)
      : 0;

    // Get branch-wise statistics
    const branchStats = await User.aggregate([
      {
        $match: { 
          role: 'student', 
          isActive: true,
          'profile.branch': { $exists: true, $ne: null }
        }
      },
      {
        $group: {
          _id: '$profile.branch',
          studentCount: { $sum: 1 }
        }
      },
      {
        $project: {
          branch: '$_id',
          studentCount: 1,
          _id: 0
        }
      }
    ]);

    // Mock weekly trend for dashboard
    const weeklyTrend = [
      { day: 'Mon', attendance: 80 },
      { day: 'Tue', attendance: 85 },
      { day: 'Wed', attendance: 82 },
      { day: 'Thu', attendance: 88 },
      { day: 'Fri', attendance: 75 }
    ];

    // Mock recent activities
    const recentActivities = [
      { time: '2 hours ago', message: 'New student registered: John Doe' },
      { time: '4 hours ago', message: 'QR code generated for Data Structures class' },
      { time: '1 day ago', message: 'Monthly attendance report generated' },
      { time: '2 days ago', message: 'New faculty member added: Dr. Smith' }
    ];

    // Mock branch attendance data
    const branchAttendance = [
      { branch: 'Computer Science', percentage: 88 },
      { branch: 'Data Science', percentage: 82 },
      { branch: 'AI & ML', percentage: 85 },
      { branch: 'IT', percentage: 80 }
    ];

    res.json({
      success: true,
      data: {
        overview: {
          totalStudents,
          totalFaculty,
          totalAdmins,
          totalSubjects,
          todayPresent: todayAttendance.present,
          todayTotal: todayAttendance.total,
          averageAttendance
        },
        branchStats,
        weeklyTrend,
        recentActivities,
        branchAttendance,
        period
      }
    });

  } catch (error) {
    console.error('❌ Dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard data',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// ==================== USER MANAGEMENT CONTROLLERS ====================

// Add user to whitelist
exports.addUser = async (req, res) => {
  try {
    const { email, role, name, branch, semester, rollNumber, phoneNumber, fullName } = req.body;

    // Use fullName if provided, otherwise use name
    const userName = fullName || name;

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    // Create whitelisted user
    const user = new User({
      email: email.toLowerCase(),
      role,
      isWhitelisted: true,
      isActive: true,
      isPending: false,
      profile: {
        fullName: userName || 'Pending User'
      }
    });

    // Add role-specific fields
    if (role === 'student') {
      user.profile.rollNumber = rollNumber;
      user.profile.branch = branch;
      user.profile.semester = semester;
    }

    if (phoneNumber) {
      user.profile.phoneNumber = phoneNumber;
    }

    await user.save();

    res.status(201).json({
      success: true,
      message: 'User added successfully',
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        profile: user.profile
      }
    });

  } catch (error) {
    console.error('❌ Add user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add user'
    });
  }
};

// Add bulk users
exports.addBulkUsers = async (req, res) => {
  try {
    const { users, role } = req.body;

    if (!users || !Array.isArray(users) || users.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Users array is required'
      });
    }

    if (!role) {
      return res.status(400).json({
        success: false,
        message: 'Role is required for bulk user creation'
      });
    }

    const results = {
      success: [],
      failed: []
    };

    for (const userData of users) {
      try {
        const { email, name, fullName, branch, semester, rollNumber, phoneNumber } = userData;
        
        if (!email) {
          results.failed.push({ email: 'N/A', reason: 'Email is required' });
          continue;
        }

        const trimmedEmail = email.trim().toLowerCase();
        
        // Check if user already exists
        const existingUser = await User.findOne({ email: trimmedEmail });
        if (existingUser) {
          results.failed.push({ email: trimmedEmail, reason: 'User already exists' });
          continue;
        }

        const userName = fullName || name || trimmedEmail.split('@')[0];

        const user = new User({
          email: trimmedEmail,
          role,
          isWhitelisted: true,
          isActive: true,
          isPending: false,
          profile: {
            fullName: userName,
            branch: branch,
            semester: semester,
            rollNumber: rollNumber,
            phoneNumber: phoneNumber
          }
        });

        await user.save();
        results.success.push({
          email: trimmedEmail,
          userId: user._id,
          name: userName
        });

      } catch (error) {
        results.failed.push({ 
          email: userData.email || 'N/A', 
          reason: error.message 
        });
      }
    }

    res.json({
      success: true,
      message: `Processed ${results.success.length} users successfully, ${results.failed.length} failed`,
      data: results
    });

  } catch (error) {
    console.error('❌ Bulk add users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add bulk users'
    });
  }
};

// Get all users with filtering
exports.getUsers = async (req, res) => {
  try {
    const { role, branch, search, page = 1, limit = 10, status } = req.query;
    const filter = { isWhitelisted: true };

    if (role) filter.role = role;
    if (branch) filter['profile.branch'] = branch;
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;
    if (search) {
      filter.$or = [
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

// ==================== SUBJECT MANAGEMENT CONTROLLERS ====================

// Add subject
exports.addSubject = async (req, res) => {
  try {
    const { year, semester, branch, name, code, description } = req.body;

    // Validation
    if (!year || !semester || !branch || !name || !code) {
      return res.status(400).json({
        success: false,
        message: 'Year, semester, branch, name, and code are required'
      });
    }

    // Check if subject already exists
    const existingSubject = await Subject.findOne({
      year: parseInt(year),
      semester: parseInt(semester),
      branch: branch.trim(),
      code: { $regex: new RegExp(`^${code.trim()}$`, 'i') }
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
      branch: branch.trim(),
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description?.trim(),
      createdBy: req.user.id
    });

    await subject.save();

    res.status(201).json({
      success: true,
      message: 'Subject added successfully',
      data: subject
    });

  } catch (error) {
    console.error('❌ Add subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add subject'
    });
  }
};

// Get subjects
exports.getSubjects = async (req, res) => {
  try {
    const { year, semester, branch, search } = req.query;
    const filter = { isActive: true };

    if (year) filter.year = parseInt(year);
    if (semester) filter.semester = parseInt(semester);
    if (branch) filter.branch = branch;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const subjects = await Subject.find(filter)
      .populate('createdBy', 'name profile.fullName email')
      .sort({ year: 1, semester: 1, branch: 1, code: 1 });

    // If no subjects found in database, return mock data for development
    if (subjects.length === 0) {
      const mockSubjects = [
        { _id: '1', name: 'Data Structures', code: 'CS201', year: 2, semester: 3, branch: 'Computer Science' },
        { _id: '2', name: 'Algorithms', code: 'CS202', year: 2, semester: 3, branch: 'Computer Science' },
        { _id: '3', name: 'Database Systems', code: 'CS203', year: 2, semester: 4, branch: 'Computer Science' }
      ].filter(subject => 
        (!year || subject.year == year) && 
        (!semester || subject.semester == semester) &&
        (!branch || subject.branch === branch)
      );

      return res.json({
        success: true,
        data: mockSubjects
      });
    }

    res.json({
      success: true,
      data: subjects
    });

  } catch (error) {
    console.error('❌ Get subjects error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch subjects'
    });
  }
};

// ==================== BRANCH MANAGEMENT CONTROLLERS ====================

// Add branch
exports.addBranch = async (req, res) => {
  try {
    const { name } = req.body;

    if (!name || name.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Branch name is required'
      });
    }

    const trimmedName = name.trim();

    // Check if branch already exists in any user's profile
    const existingBranch = await User.findOne({
      'profile.branch': { $regex: new RegExp(`^${trimmedName}$`, 'i') }
    });

    if (existingBranch) {
      return res.status(400).json({
        success: false,
        message: 'Branch already exists'
      });
    }

    res.json({
      success: true,
      message: 'Branch added successfully',
      data: { name: trimmedName }
    });

  } catch (error) {
    console.error('❌ Add branch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add branch'
    });
  }
};

// Get branches
exports.getBranches = async (req, res) => {
  try {
    const branches = await User.distinct('profile.branch', {
      role: 'student',
      'profile.branch': { $exists: true, $ne: null }
    });

    // If no branches found, return mock data for development
    if (branches.length === 0) {
      const mockBranches = [
        'Computer Science',
        'Data Science', 
        'AI & ML',
        'Information Technology'
      ];
      
      return res.json({
        success: true,
        data: mockBranches.map(branch => ({ name: branch, value: branch }))
      });
    }

    res.json({
      success: true,
      data: branches.filter(branch => branch).map(branch => ({ 
        name: branch,
        value: branch 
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

// ==================== ATTENDANCE CONTROLLERS ====================

// Get student attendance
exports.getStudentAttendance = async (req, res) => {
  try {
    const { email } = req.params;
    const { year, semester, subject } = req.query;

    const student = await User.findOne({ 
      email: email.toLowerCase(), 
      role: 'student' 
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Mock attendance data for development
    const attendanceData = {
      student: {
        id: student._id,
        name: student.profile?.fullName || 'Unknown Student',
        email: student.email,
        rollNumber: student.profile?.rollNumber || 'N/A',
        branch: student.profile?.branch || 'N/A'
      },
      subjects: [
        { name: 'Data Structures', present: 15, absent: 2, percentage: 88 },
        { name: 'Algorithms', present: 14, absent: 3, percentage: 82 },
        { name: 'Database Systems', present: 16, absent: 1, percentage: 94 }
      ],
      summary: {
        totalClasses: 45,
        presentClasses: 38,
        absentClasses: 7,
        attendancePercentage: 84
      }
    };

    res.json({
      success: true,
      data: attendanceData
    });

  } catch (error) {
    console.error('❌ Get student attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch student attendance'
    });
  }
};

// Get general attendance
exports.getGeneralAttendance = async (req, res) => {
  try {
    const { year, semester, branch, subject } = req.query;

    // Mock general attendance data for development
    const attendanceData = {
      filters: { year, semester, branch, subject },
      summary: {
        totalStudents: 120,
        present: 95,
        absent: 25,
        percentage: 79.17
      },
      students: [
        { name: 'John Doe', rollNumber: 'CS2001', status: 'present', percentage: 88 },
        { name: 'Jane Smith', rollNumber: 'CS2002', status: 'absent', percentage: 82 },
        { name: 'Bob Johnson', rollNumber: 'CS2003', status: 'present', percentage: 94 }
      ]
    };

    res.json({
      success: true,
      data: attendanceData
    });

  } catch (error) {
    console.error('❌ Get general attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch general attendance'
    });
  }
};

// ==================== REPORT CONTROLLERS ====================

// Generate report
exports.generateReport = async (req, res) => {
  try {
    const { type, startDate, endDate, branch } = req.query;

    // Mock report data for development
    const reportData = {
      type,
      period: {
        startDate,
        endDate: endDate || new Date().toISOString().split('T')[0]
      },
      branch,
      generatedAt: new Date().toISOString(),
      data: {
        totalStudents: 150,
        averageAttendance: 85.5,
        totalClasses: 200,
        presentCount: 171,
        absentCount: 29,
        topPerformer: 'John Doe (92%)',
        lowestPerformer: 'Jane Smith (65%)'
      },
      records: [
        { date: new Date(), subject: 'Data Structures', presentCount: 45, totalStudents: 50, percentage: 90 },
        { date: new Date(Date.now() - 86400000), subject: 'Algorithms', presentCount: 42, totalStudents: 50, percentage: 84 }
      ]
    };

    res.json({
      success: true,
      data: reportData
    });

  } catch (error) {
    console.error('❌ Generate report error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate report'
    });
  }
};

// ==================== FACE RECOGNITION CONTROLLERS ====================

// Enhanced face registration
exports.registerFace = async (req, res) => {
  try {
    const { faceData, userId } = req.body;
    const adminId = req.user.id;

    if (!faceData || !userId) {
      return res.status(400).json({
        success: false,
        message: 'Face data and user ID are required'
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.role !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Face registration is only available for students'
      });
    }

    // Validate face data structure
    if (!Array.isArray(faceData) && typeof faceData !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'Invalid face data format'
      });
    }

    // Store face descriptor
    user.faceDescriptor = faceData;
    user.faceRegistered = true;
    await user.save();

    console.log(`✅ Face registered for student: ${user.email}`);

    res.json({
      success: true,
      message: 'Face registered successfully',
      data: {
        userId: user._id,
        faceRegistered: true
      }
    });

  } catch (error) {
    console.error('❌ Face registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during face registration'
    });
  }
};

// Face verification for admin purposes
exports.verifyFace = async (req, res) => {
  try {
    const { faceData, email } = req.body;
    
    if (!faceData || !email) {
      return res.status(400).json({
        success: false,
        message: 'Face data and email are required'
      });
    }

    const user = await User.findOne({ 
      email: email.toLowerCase(),
      role: 'student'
    }).select('+faceDescriptor +faceRegistered');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    if (!user.faceRegistered) {
      return res.status(400).json({
        success: false,
        message: 'Face not registered for this student'
      });
    }

    const isFaceMatch = await compareFaces(faceData, user.faceDescriptor);
    
    if (!isFaceMatch) {
      return res.status(401).json({
        success: false,
        message: 'Face verification failed'
      });
    }

    res.json({
      success: true,
      message: 'Face verification successful',
      data: {
        userId: user._id,
        email: user.email,
        name: user.profile?.fullName || user.name
      }
    });

  } catch (error) {
    console.error('❌ Face verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during face verification'
    });
  }
};

// ==================== ANALYTICS CONTROLLERS ====================

// Get analytics data
exports.getAnalytics = async (req, res) => {
  try {
    const { period = 'month' } = req.query;
    const dateRange = getDateRange(period);

    // Mock analytics data for development
    const analyticsData = {
      attendanceTrend: [
        { date: '2024-01-15', attendanceRate: 80 },
        { date: '2024-01-16', attendanceRate: 85 },
        { date: '2024-01-17', attendanceRate: 82 },
        { date: '2024-01-18', attendanceRate: 88 },
        { date: '2024-01-19', attendanceRate: 75 }
      ],
      branchComparison: [
        { branch: 'Computer Science', attendanceRate: 88 },
        { branch: 'Data Science', attendanceRate: 82 },
        { branch: 'AI & ML', attendanceRate: 85 },
        { branch: 'IT', attendanceRate: 80 }
      ],
      period
    };

    res.json({
      success: true,
      data: analyticsData
    });

  } catch (error) {
    console.error('❌ Get analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching analytics data'
    });
  }
};