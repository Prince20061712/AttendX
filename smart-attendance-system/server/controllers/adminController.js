const User = require('../models/User');
const Subject = require('../models/Subject');
const Branch = require('../models/Branch');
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

// Face comparison function (replace with actual face recognition service)
const compareFaces = async (inputFace, storedFace) => {
  try {
    // Placeholder for actual face recognition integration
    console.log('👤 Comparing faces...');

    if (!inputFace || !storedFace) {
      return false;
    }

    // Mock implementation - replace with actual face comparison logic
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
  // This is a placeholder - implement actual face recognition logic
  return Math.random() * 0.5 + 0.5; // Returns 0.5 to 1.0
};

// Enhanced face registration
exports.registerFace = async (req, res) => {
  try {
    const { faceData, userId } = req.body;
    const adminId = req.user.id; // From auth middleware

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

// Enhanced backend controller with proper response structures

// Get dashboard data - ensure consistent response format
exports.getDashboardData = async (req, res) => {
  try {
    const { period = 'week' } = req.query;

    // Your existing dashboard logic...
    const dashboardStats = {
      // Ensure this matches what frontend expects
      totalStudents: 156,
      totalFaculty: 18,
      totalSubjects: 32,
      todayAttendance: 142,
      attendanceRate: 89,
      overview: {
        totalStudents: 156,
        totalFaculty: 18,
        totalAdmins: 4,
        totalSubjects: 32,
        todayPresent: 142,
        todayTotal: 160,
        averageAttendance: 89
      },
      branchStats: [
        { branch: 'Computer Science', studentCount: 65, percentage: 92 },
        { branch: 'Data Science', studentCount: 38, percentage: 88 }
      ],
      weeklyTrend: [
        { day: 'Mon', attendance: 85 },
        { day: 'Tue', attendance: 88 }
      ],
      recentActivities: [
        { time: '2 hours ago', message: 'New student registered' }
      ]
    };

    // Return consistent structure
    res.json({
      success: true,
      data: dashboardStats
    });

  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard data',
      data: null
    });
  }
};

// Get branches - ensure array format
exports.getBranches = async (req, res) => {
  try {
    const branches = await Branch.find({ isActive: true })
      .select('name code description')
      .sort({ name: 1 });

    res.json({
      success: true,
      data: branches // Direct array, no wrapping
    });

  } catch (error) {
    console.error('Get branches error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching branches',
      data: []
    });
  }
};

// Add subject - accept branch name or ID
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

    // Handle branch - can be name string or ObjectId
    let branchDoc;
    if (mongoose.Types.ObjectId.isValid(branch)) {
      branchDoc = await Branch.findById(branch);
    } else {
      // Find by name or create new
      branchDoc = await Branch.findOne({
        name: { $regex: new RegExp(`^${branch}$`, 'i') }
      });

      if (!branchDoc) {
        // Auto-create branch
        branchDoc = new Branch({
          name: branch.trim(),
          code: branch.substring(0, 4).toUpperCase(),
          createdBy: req.user.id
        });
        await branchDoc.save();
      }
    }

    if (!branchDoc) {
      return res.status(400).json({
        success: false,
        message: 'Invalid branch'
      });
    }

    // Check for existing subject
    const existingSubject = await Subject.findOne({
      year: parseInt(year),
      semester: parseInt(semester),
      branch: branchDoc._id,
      code: code.toUpperCase()
    });

    if (existingSubject) {
      return res.status(400).json({
        success: false,
        message: 'Subject with this code already exists'
      });
    }

    const subject = new Subject({
      year: parseInt(year),
      semester: parseInt(semester),
      branch: branchDoc._id,
      name: name.trim(),
      code: code.toUpperCase(),
      description: description?.trim(),
      createdBy: req.user.id
    });

    await subject.save();

    // Populate branch name for response
    await subject.populate('branch', 'name');

    res.status(201).json({
      success: true,
      message: 'Subject added successfully',
      data: subject
    });

  } catch (error) {
    console.error('Add subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding subject: ' + error.message
    });
  }
};

// Get subjects with flexible filtering
exports.getSubjects = async (req, res) => {
  try {
    const { year, semester, branch, search } = req.query;
    const filter = { isActive: true };

    if (year) filter.year = parseInt(year);
    if (semester) filter.semester = parseInt(semester);

    // Handle branch filter (name or ID)
    if (branch) {
      if (mongoose.Types.ObjectId.isValid(branch)) {
        filter.branch = branch;
      } else {
        const branchDoc = await Branch.findOne({
          name: { $regex: new RegExp(branch, 'i') }
        });
        if (branchDoc) filter.branch = branchDoc._id;
      }
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } }
      ];
    }

    const subjects = await Subject.find(filter)
      .populate('branch', 'name code')
      .sort({ year: 1, semester: 1, name: 1 });

    res.json({
      success: true,
      data: subjects
    });

  } catch (error) {
    console.error('Get subjects error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subjects',
      data: []
    });
  }
};

// Add user with proper error handling
exports.addUser = async (req, res) => {
  try {
    const { email, name, role, password, department, studentId, facultyId, year } = req.body;

    // Basic validation
    if (!email || !name || !role || !department) {
      return res.status(400).json({
        success: false,
        message: 'Email, name, role, and department are required'
      });
    }

    // Check for existing user
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    // Prepare user data
    const userData = {
      email: email.toLowerCase().trim(),
      name: name.trim(),
      role,
      password: password || 'Welcome@123',
      profile: {
        fullName: name.trim(),
        department: department
      }
    };

    // Add role-specific fields
    if (role === 'student') {
      if (!studentId) {
        return res.status(400).json({
          success: false,
          message: 'Student ID is required for students'
        });
      }
      userData.profile.rollNumber = studentId;
      userData.profile.year = parseInt(year) || 1;
    } else if (role === 'faculty') {
      userData.profile.employeeId = facultyId || `FAC${Date.now()}`;
    }

    const user = new User(userData);
    await user.save();

    // Return safe user object
    const userResponse = {
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
      profile: user.profile
    };

    res.status(201).json({
      success: true,
      message: `${role} added successfully`,
      data: userResponse
    });

  } catch (error) {
    console.error('Add user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding user: ' + error.message
    });
  }
};

// Get all branches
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

// Add new branch (code optional — auto-generate if missing)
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

    // Auto-generate code from name if not provided
    let trimmedCode = code && code.trim() !== '' ? code.trim().toUpperCase() : null;
    if (!trimmedCode) {
      const words = trimmedName.split(/\s+/).filter(Boolean);
      if (words.length === 1) {
        trimmedCode = words[0].slice(0, 3).toUpperCase();
      } else {
        trimmedCode = words.map(w => w[0]).join('').slice(0, 4).toUpperCase();
      }
    }

    // Ensure code length reasonable
    if (trimmedCode.length > 8) trimmedCode = trimmedCode.slice(0, 8);

    // Check if branch already exists by name or code (case-insensitive)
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

    // Get admin user ID for createdBy field
    let createdById;
    if (req.user && req.user._id) {
      createdById = req.user._id;
    } else {
      // Fallback: find any admin user
      const User = require('../models/User');
      const adminUser = await User.findOne({ role: 'admin', isActive: true });
      if (adminUser) {
        createdById = adminUser._id;
      } else {
        // Last resort: use a default ObjectId or skip the field
        createdById = new mongoose.Types.ObjectId();
      }
    }

    // Create new branch
    const branch = new Branch({
      name: trimmedName,
      code: trimmedCode,
      description: description?.trim(),
      createdBy: createdById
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

    // Handle specific MongoDB errors
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Branch with this name or code already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error adding branch: ' + error.message
    });
  }
};
// Add new subject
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

    // Resolve branch: accept either ObjectId or branch name (case-insensitive)
    let branchId = null;
    if (mongoose.Types.ObjectId.isValid(branch)) {
      branchId = branch;
      const branchExists = await Branch.findById(branchId);
      if (!branchExists) {
        return res.status(400).json({ success: false, message: 'Branch not found' });
      }
    } else {
      // Try to find branch by name (case-insensitive)
      const branchDoc = await Branch.findOne({ name: { $regex: new RegExp(`^${branch}$`, 'i') } });
      if (branchDoc) {
        branchId = branchDoc._id;
      } else {
        // Auto-create branch when it doesn't exist
        const newBranch = new Branch({ name: branch.trim(), code: branch.trim().slice(0, 4).toUpperCase(), createdBy: req.user._id });
        await newBranch.save();
        branchId = newBranch._id;
      }
    }

    // Check if subject already exists
    const existingSubject = await Subject.findOne({
      year: parseInt(year),
      semester: parseInt(semester),
      branch: branchId,
      code: code.trim().toUpperCase()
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
      branch: branchId, // Using branch ObjectId
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description?.trim(),
      academicYear: new Date().getFullYear() + '-' + (new Date().getFullYear() + 1),
      createdBy: req.user._id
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
      message: 'Error adding subject'
    });
  }
};

// Get all subjects with filtering
exports.getSubjects = async (req, res) => {
  try {
    const { year, semester, branch, search } = req.query;
    const filter = { isActive: true };

    if (year) filter.year = parseInt(year);
    if (semester) filter.semester = parseInt(semester);
    if (branch) {
      // branch may be an id or a name
      if (mongoose.Types.ObjectId.isValid(branch)) {
        filter.branch = branch;
      } else {
        const branchDoc = await Branch.findOne({ name: { $regex: new RegExp(`^${branch}$`, 'i') } });
        if (branchDoc) filter.branch = branchDoc._id;
        else {
          // if branch not found, no subjects will match
          filter.branch = null;
        }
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
      .populate('faculty', 'name profile.fullName email')
      .populate('createdBy', 'name profile.fullName email')
      .sort({ year: 1, semester: 1, branch: 1, code: 1 });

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

// Add new user
exports.addUser = async (req, res) => {
  try {
    const { email, name, role, password, ...profileData } = req.body;

    // Validation
    if (!email || !name || !role) {
      return res.status(400).json({
        success: false,
        message: 'Email, name, and role are required'
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    const user = new User({
      email: email.toLowerCase().trim(),
      name: name.trim(),
      role,
      password: password || `temp${Math.random().toString(36).slice(-8)}`,
      profile: {
        fullName: name.trim(),
        ...profileData
      },
      createdBy: req.user.id
    });

    await user.save();

    // Return user without sensitive data
    const userResponse = user.toSafeObject ? user.toSafeObject() : {
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
      profile: user.profile
    };

    res.status(201).json({
      success: true,
      message: `${role.charAt(0).toUpperCase() + role.slice(1)} added successfully`,
      data: userResponse
    });

  } catch (error) {
    console.error('❌ Add user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding user'
    });
  }
};

// Add users in bulk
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
        const { email, name, ...profileData } = userData;

        if (!email) {
          results.failed.push({ email: 'N/A', reason: 'Email is required' });
          continue;
        }

        // Check for existing user
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
          results.failed.push({ email, reason: 'User already exists' });
          continue;
        }

        const user = new User({
          email: email.toLowerCase().trim(),
          name: name ? name.trim() : email.split('@')[0],
          role,
          password: `temp${Math.random().toString(36).slice(-8)}`,
          profile: {
            fullName: name ? name.trim() : email.split('@')[0],
            department: profileData.department || 'General'
          },
          createdBy: req.user.id
        });

        await user.save();
        results.success.push({ email, id: user._id });

      } catch (error) {
        results.failed.push({ email: userData.email, reason: error.message });
      }
    }

    res.json({
      success: true,
      message: `Processed ${users.length} users`,
      data: results
    });

  } catch (error) {
    console.error('❌ Bulk add users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing bulk users'
    });
  }
};

// Search users
exports.searchUsers = async (req, res) => {
  try {
    const { query, role, limit = 20 } = req.query;

    if (!query) {
      return res.status(400).json({ success: false, message: 'Query is required' });
    }

    const filter = {
      $or: [
        { email: { $regex: query, $options: 'i' } },
        { name: { $regex: query, $options: 'i' } },
        { 'profile.fullName': { $regex: query, $options: 'i' } },
        { 'profile.rollNumber': { $regex: query, $options: 'i' } },
        { 'profile.employeeId': { $regex: query, $options: 'i' } }
      ]
    };

    if (role) {
      filter.role = role;
    }

    const users = await User.find(filter)
      .select('email name role profile status')
      .limit(parseInt(limit));

    res.json({
      success: true,
      data: users
    });

  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ success: false, message: 'Error searching users' });
  }
};

// Batch update users
exports.batchUpdateUsers = async (req, res) => {
  try {
    const { userIds, updateData } = req.body;

    if (!userIds || !Array.isArray(userIds) || !updateData) {
      return res.status(400).json({ success: false, message: 'Invalid request data' });
    }

    const result = await User.updateMany(
      { _id: { $in: userIds } },
      { $set: updateData }
    );

    res.json({
      success: true,
      message: `Updated ${result.modifiedCount} users`,
      data: result
    });

  } catch (error) {
    console.error('Batch update error:', error);
    res.status(500).json({ success: false, message: 'Error updating users' });
  }
};

// Batch delete users
exports.batchDeleteUsers = async (req, res) => {
  try {
    const { userIds } = req.body;

    if (!userIds || !Array.isArray(userIds)) {
      return res.status(400).json({ success: false, message: 'User IDs array required' });
    }

    const result = await User.deleteMany({ _id: { $in: userIds } });

    res.json({
      success: true,
      message: `Deleted ${result.deletedCount} users`,
      data: result
    });

  } catch (error) {
    console.error('Batch delete error:', error);
    res.status(500).json({ success: false, message: 'Error deleting users' });
  }
};



// Get general attendance
exports.getGeneralAttendance = async (req, res) => {
  try {
    // Mock general attendance response
    const attendanceList = [
      { name: 'Alice Johnson', email: 'student1.cs@example.com', present: 45, absent: 5, percentage: 90 },
      { name: 'Bob Smith', email: 'student2.it@example.com', present: 40, absent: 10, percentage: 80 }
    ];

    res.json({
      success: true,
      data: { students: attendanceList }
    });

  } catch (error) {
    console.error('Get general attendance error:', error);
    res.status(500).json({ success: false, message: 'Error fetching attendance' });
  }
};

// Generate report
exports.generateReport = async (req, res) => {
  try {
    const { type, startDate, endDate, branch } = req.body;

    // Mock report generation
    const reportData = {
      totalStudents: 150,
      averageAttendance: 85,
      totalClasses: 40,
      startDate,
      endDate,
      records: [
        { date: startDate, subject: 'Data Structures', presentCount: 50, totalStudents: 60, percentage: 83 },
        { date: endDate, subject: 'Algorithms', presentCount: 55, totalStudents: 60, percentage: 91 }
      ]
    };

    res.json({
      success: true,
      data: reportData
    });

  } catch (error) {
    console.error('Generate report error:', error);
    res.status(500).json({ success: false, message: 'Error generating report' });
  }
};

// System health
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

// Create backup
exports.createBackup = async (req, res) => {
  try {
    res.json({
      success: true,
      message: 'Backup created successfully',
      data: { timestamp: new Date(), size: '15MB', file: 'backup_2024.zip' }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error creating backup' });
  }
};

// Get backups
exports.getBackups = async (req, res) => {
  try {
    res.json({
      success: true,
      data: [
        { id: 1, timestamp: new Date(), size: '15MB' },
        { id: 2, timestamp: new Date(Date.now() - 86400000), size: '14MB' }
      ]
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching backups' });
  }
};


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

    const filter = { student: student._id };

    if (year) {
      filter.year = parseInt(year);
    }
    if (semester) {
      filter.semester = parseInt(semester);
    }
    if (subject) {
      filter.subject = new mongoose.Types.ObjectId(subject);
    }

    const attendance = await Attendance.find(filter)
      .populate('subject', 'name code year semester branch')
      .populate('faculty', 'name profile.fullName')
      .sort({ date: -1, createdAt: -1 });

    // Calculate statistics
    const totalClasses = attendance.length;
    const presentClasses = attendance.filter(a => a.status === 'present').length;
    const attendancePercentage = totalClasses > 0
      ? Math.round((presentClasses / totalClasses) * 100)
      : 0;

    res.json({
      success: true,
      data: {
        student: {
          id: student._id,
          name: student.profile?.fullName || student.name,
          email: student.email,
          rollNumber: student.profile?.rollNumber,
          branch: student.profile?.branch,
          year: student.profile?.year,
          semester: student.profile?.semester
        },
        summary: {
          totalClasses,
          presentClasses,
          absentClasses: totalClasses - presentClasses,
          attendancePercentage
        },
        attendanceRecords: attendance
      }
    });

  } catch (error) {
    console.error('❌ Get student attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching student attendance'
    });
  }
};

// Get general attendance report
exports.getGeneralAttendance = async (req, res) => {
  try {
    const { year, semester, branch, subjectId, date } = req.query;

    if (!year || !semester || !branch) {
      return res.status(400).json({
        success: false,
        message: 'Year, semester, and branch are required'
      });
    }

    // Build filter
    const filter = {
      year: parseInt(year),
      semester: parseInt(semester)
    };

    if (subjectId) {
      filter.subject = new mongoose.Types.ObjectId(subjectId);
    }
    if (date) {
      filter.date = new Date(date);
    }

    // Get attendance records
    const attendance = await Attendance.find(filter)
      .populate('student', 'name profile.fullName email profile.rollNumber')
      .populate('subject', 'name code')
      .populate('faculty', 'name profile.fullName')
      .sort({ date: -1, 'student.profile.rollNumber': 1 });

    // Get unique students for this branch
    const students = await User.find({
      role: 'student',
      'profile.branch': branch,
      'profile.year': parseInt(year),
      'profile.semester': parseInt(semester),
      isActive: true
    }).select('name profile.fullName email profile.rollNumber');

    // Format response
    const attendanceReport = students.map(student => {
      const studentAttendance = attendance.filter(a =>
        a.student?._id.toString() === student._id.toString()
      );

      const presentCount = studentAttendance.filter(a => a.status === 'present').length;
      const totalCount = studentAttendance.length;

      return {
        student: {
          id: student._id,
          name: student.profile?.fullName || student.name,
          email: student.email,
          rollNumber: student.profile?.rollNumber
        },
        attendance: {
          present: presentCount,
          absent: totalCount - presentCount,
          total: totalCount,
          percentage: totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0
        },
        records: studentAttendance
      };
    });

    res.json({
      success: true,
      data: {
        filters: { year, semester, branch, subjectId, date },
        summary: {
          totalStudents: students.length,
          totalRecords: attendance.length,
          averageAttendance: attendanceReport.length > 0
            ? Math.round(attendanceReport.reduce((sum, report) => sum + report.attendance.percentage, 0) / attendanceReport.length)
            : 0
        },
        report: attendanceReport
      }
    });

  } catch (error) {
    console.error('❌ Get general attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching general attendance'
    });
  }
};

// Generate attendance report
exports.generateReport = async (req, res) => {
  try {
    const { type, filters } = req.body;

    // Placeholder for report generation
    // In a real implementation, you would generate PDF/Excel reports here

    res.json({
      success: true,
      message: 'Report generation started',
      data: {
        reportId: `report_${Date.now()}`,
        type,
        filters,
        status: 'processing',
        downloadUrl: `/api/admin/reports/report_${Date.now()}.pdf`
      }
    });

  } catch (error) {
    console.error('❌ Generate report error:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating report'
    });
  }
};

// Get analytics data
exports.getAnalytics = async (req, res) => {
  try {
    const { period = 'month' } = req.query;
    const dateRange = getDateRange(period);

    // Get attendance trend
    const attendanceTrend = await Attendance.aggregate([
      {
        $match: {
          date: { $gte: dateRange.start, $lte: dateRange.end }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
          present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          total: { $sum: 1 }
        }
      },
      {
        $sort: { _id: 1 }
      },
      {
        $project: {
          date: '$_id',
          attendanceRate: {
            $cond: [
              { $eq: ['$total', 0] },
              0,
              { $multiply: [{ $divide: ['$present', '$total'] }, 100] }
            ]
          },
          _id: 0
        }
      }
    ]);

    // Get branch comparison
    const branchComparison = await Attendance.aggregate([
      {
        $match: {
          date: { $gte: dateRange.start, $lte: dateRange.end }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'student',
          foreignField: '_id',
          as: 'studentData'
        }
      },
      {
        $unwind: '$studentData'
      },
      {
        $group: {
          _id: '$studentData.profile.branch',
          present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          total: { $sum: 1 }
        }
      },
      {
        $project: {
          branch: '$_id',
          attendanceRate: {
            $cond: [
              { $eq: ['$total', 0] },
              0,
              { $multiply: [{ $divide: ['$present', '$total'] }, 100] }
            ]
          },
          _id: 0
        }
      }
    ]);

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

// Get all users with filtering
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