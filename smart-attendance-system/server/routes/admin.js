const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Subject = require('../models/Subject');
const FacultySubject = require('../models/FacultySubject');
const adminController = require('../controllers/adminController');
const mongoose = require('mongoose');
const { authenticate, requireAdmin } = require('../middleware/auth');

// Debugging guards: ensure imported middleware are functions before using them
if (typeof authenticate !== 'function') {
  console.warn('Warning: `authenticate` middleware is not a function:', authenticate);
}
if (typeof requireAdmin !== 'function') {
  console.warn('Warning: `requireAdmin` middleware is not a function:', requireAdmin);
}

// Apply authentication and admin role check to all routes (guarded)
if (typeof authenticate === 'function') {
  router.use(authenticate);
} else {
  console.warn('Skipping `authenticate` middleware because it is not a function');
}

if (typeof requireAdmin === 'function') {
  router.use(requireAdmin);
} else {
  console.warn('Skipping `requireAdmin` middleware because it is not a function');
}

// ==================== ADMIN DASHBOARD ====================
router.get('/dashboard', async (req, res) => {
  try {
    // Get comprehensive dashboard statistics
    const [
      totalUsers,
      activeUsers,
      pendingUsers,
      students,
      faculty,
      admins,
      recentRegistrations,
      faceRegisteredUsers,
      lockedAccounts
    ] = await Promise.all([
      User.countDocuments({ isWhitelisted: true }),
      User.countDocuments({ isWhitelisted: true, isActive: true }),
      User.countDocuments({ isPending: true }),
      User.countDocuments({ role: 'student', isWhitelisted: true }),
      User.countDocuments({ role: 'faculty', isWhitelisted: true }),
      User.countDocuments({ role: 'admin', isWhitelisted: true }),
      User.countDocuments({
        isWhitelisted: true,
        createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
      }),
      User.countDocuments({ faceRegistered: true }),
      User.countDocuments({
        accountLockedUntil: { $gt: new Date() }
      })
    ]);

    // Get recent activity
    const recentActivity = await User.find({
      isWhitelisted: true
    })
      .select('email role profile.fullName lastLogin createdAt')
      .sort({ lastLogin: -1, createdAt: -1 })
      .limit(5);

    res.json({
      success: true,
      data: {
        stats: {
          totalUsers,
          activeUsers,
          pendingApprovals: pendingUsers,
          students,
          faculty,
          admins,
          recentRegistrations,
          faceRegisteredUsers,
          lockedAccounts
        },
        recentActivity,
        user: {
          id: req.user._id,
          email: req.user.email,
          name: req.user.profile?.fullName,
          role: req.user.role
        },
        serverTime: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard data'
    });
  }
});

// ==================== USER MANAGEMENT ====================

// Create new user (enhanced with role-based password handling)
router.post('/users', async (req, res) => {
  try {
    const { email, role, password, name, department, ...profileData } = req.body;

    if (!email || !role) {
      return res.status(400).json({
        success: false,
        message: 'Email and role are required'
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

    // Validate role
    if (!['student', 'faculty', 'admin'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role. Must be student, faculty, or admin'
      });
    }

    // Prepare user data with proper defaults
    const userData = {
      email: email.toLowerCase().trim(),
      role,
      isWhitelisted: true,
      isPending: false,
      profile: {
        fullName: name || profileData.fullName || email.split('@')[0],
        ...profileData
      },
      metadata: {
        createdBy: req.user._id,
        registrationCompleted: new Date()
      }
    };

    // Set department with proper defaults
    if (department) {
      userData.profile.department = department;
    } else {
      // Set default department based on role
      if (role === 'admin') {
        userData.profile.department = 'Administration';
      } else if (role === 'faculty') {
        userData.profile.department = 'Computer Science';
      } else if (role === 'student') {
        userData.profile.department = 'General';
      }
    }

    // Handle password based on role
    if (role === 'student') {
      // Students don't need passwords - they use face recognition
      console.log('🎓 Creating student without password (face recognition only)');
    } else {
      // Faculty and Admin require passwords
      if (!password) {
        return res.status(400).json({
          success: false,
          message: 'Password is required for faculty and admin users'
        });
      }
      userData.password = password;
    }

    // Auto-generate IDs if not provided
    if (role === 'student' && !userData.profile.rollNumber) {
      const deptCode = userData.profile.department ?
        userData.profile.department.substring(0, 2).toUpperCase() : 'ST';
      userData.profile.rollNumber = `${deptCode}${Date.now().toString().slice(-6)}`;
    }

    if ((role === 'faculty' || role === 'admin') && !userData.profile.employeeId) {
      const prefix = role === 'admin' ? 'ADM' : 'FAC';
      userData.profile.employeeId = `${prefix}${Date.now().toString().slice(-6)}`;
    }

    // For faculty, set default designation if not provided
    if (role === 'faculty' && !userData.profile.designation) {
      userData.profile.designation = 'Professor';
    }

    // For admin, set default designation if not provided
    if (role === 'admin' && !userData.profile.designation) {
      userData.profile.designation = 'System Administrator';
    }

    // Create user
    const user = new User(userData);
    await user.save();

    // Prepare response
    const response = {
      success: true,
      message: `${user.profile.fullName} created successfully as ${role}`,
      data: {
        user: {
          id: user._id,
          email: user.email,
          role: user.role,
          profile: user.profile
        }
      }
    };

    // Include temporary password in response if provided
    if (req.body.options?.returnPassword && password) {
      response.data.temporaryPassword = password;
    }

    res.status(201).json(response);
  } catch (error) {
    console.error('Create user error:', error);

    // Handle validation errors
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors
      });
    }

    // Handle duplicate email
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error creating user'
    });
  }
});

// Get all users with pagination and filtering
router.get('/users', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      role,
      status,
      search,
      department,
      sortBy = 'createdAt',
      order = 'desc'
    } = req.query;

    const query = { isWhitelisted: true };

    // Build query filters
    if (role) query.role = role;
    if (status === 'active') query.isActive = true;
    if (status === 'inactive') query.isActive = false;
    if (status === 'pending') query.isPending = true;
    if (department) query['profile.department'] = { $regex: department, $options: 'i' };

    // Search across multiple fields
    if (search) {
      query.$or = [
        { email: { $regex: search, $options: 'i' } },
        { 'profile.fullName': { $regex: search, $options: 'i' } },
        { 'profile.rollNumber': { $regex: search, $options: 'i' } },
        { 'profile.employeeId': { $regex: search, $options: 'i' } }
      ];
    }

    const sort = {};
    sort[sortBy] = order === 'asc' ? 1 : -1;

    const users = await User.find(query)
      .select('-password -faceDescriptor -temporaryPassword')
      .populate('profile.branch', 'name code')
      .sort(sort)
      .limit(parseInt(limit))
      .skip((page - 1) * limit);

    const total = await User.countDocuments(query);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users'
    });
  }
});

// Get user by ID
router.get('/users/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId)
      .select('-password -faceDescriptor -temporaryPassword')
      .populate('profile.branch', 'name code')
      .populate('assignedSubjects', 'name code');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: { user }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user'
    });
  }
});

// Update user
router.put('/users/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const updateData = req.body;

    // Prevent role change to student if password exists and vice versa
    const existingUser = await User.findById(userId);
    if (!existingUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Handle role change logic
    if (updateData.role && updateData.role !== existingUser.role) {
      if (updateData.role === 'student' && existingUser.password) {
        console.log('🎓 Role changed to student, password will be cleared');
        updateData.password = undefined;
      } else if ((updateData.role === 'faculty' || updateData.role === 'admin') && !updateData.password) {
        // If changing to faculty/admin and no password provided, generate one
        const tempPassword = Math.random().toString(36).slice(-8) + 'A1!';
        updateData.password = tempPassword;
        updateData.returnPassword = tempPassword; // Flag to return in response
      }
    }

    const user = await User.findByIdAndUpdate(
      userId,
      updateData,
      { new: true, runValidators: true }
    ).select('-password -faceDescriptor -temporaryPassword');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const response = {
      success: true,
      message: 'User updated successfully',
      data: { user }
    };

    // Include new password if generated
    if (updateData.returnPassword) {
      response.data.temporaryPassword = updateData.returnPassword;
    }

    res.json(response);
  } catch (error) {
    console.error('Update user error:', error);

    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error updating user'
    });
  }
});

// Get pending users (awaiting approval)
router.get('/users/pending', async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;

    const pendingUsers = await User.find({ isPending: true })
      .select('-password -faceDescriptor')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await User.countDocuments({ isPending: true });

    res.json({
      success: true,
      data: {
        users: pendingUsers,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get pending users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching pending users'
    });
  }
});

// Approve pending user
router.post('/users/:userId/approve', async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (!user.isPending) {
      return res.status(400).json({
        success: false,
        message: 'User is not pending approval'
      });
    }

    user.isPending = false;
    user.isWhitelisted = true;
    user.metadata = user.metadata || {};
    user.metadata.registrationCompleted = new Date();

    await user.save();

    res.json({
      success: true,
      message: 'User approved successfully',
      data: {
        user: {
          id: user._id,
          email: user.email,
          role: user.role,
          isWhitelisted: user.isWhitelisted,
          isPending: user.isPending
        }
      }
    });
  } catch (error) {
    console.error('Approve user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error approving user'
    });
  }
});

// Toggle user active status
router.patch('/users/:userId/status', async (req, res) => {
  try {
    const { userId } = req.params;
    const { isActive } = req.body;

    // Prevent deactivating yourself
    if (userId === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot deactivate your own account'
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    user.isActive = isActive;
    await user.save();

    res.json({
      success: true,
      message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
      data: {
        user: {
          id: user._id,
          email: user.email,
          isActive: user.isActive
        }
      }
    });
  } catch (error) {
    console.error('Toggle user status error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating user status'
    });
  }
});

// Unlock user account
router.post('/users/:userId/unlock', async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    await user.unlockAccount();

    res.json({
      success: true,
      message: 'User account unlocked successfully'
    });
  } catch (error) {
    console.error('Unlock user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error unlocking user account'
    });
  }
});

// ==================== FACULTY SUBJECT ASSIGNMENTS ====================

// Get faculty members for assignment
router.get('/faculty/for-assignment', async (req, res) => {
  try {
    const { page = 1, limit = 50, search } = req.query;
    const query = { role: 'faculty', isActive: true, isPending: false };

    if (search) {
      query.$or = [
        { email: { $regex: search, $options: 'i' } },
        { 'profile.fullName': { $regex: search, $options: 'i' } },
        { 'profile.employeeId': { $regex: search, $options: 'i' } }
      ];
    }

    const faculties = await User.find(query)
      .select('email profile.fullName profile.employeeId profile.department profile.designation')
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .sort({ 'profile.fullName': 1 });

    res.json({
      success: true,
      data: faculties
    });
  } catch (error) {
    console.error('Get faculty for assignment error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching faculty list'
    });
  }
});

// Get available subjects for assignment
router.get('/faculty/available-subjects', async (req, res) => {
  try {
    const { facultyId, year, semester, branch } = req.query;
    const filter = { isActive: true };

    if (year) filter.year = parseInt(year);
    if (semester) filter.semester = parseInt(semester);
    if (branch) filter.branch = branch;

    let subjects = await Subject.find(filter)
      .populate('branch', 'name code')
      .sort({ year: 1, semester: 1, code: 1 });

    // Filter out subjects already assigned to this faculty
    if (facultyId) {
      const assignedSubjects = await FacultySubject.find({
        faculty: facultyId,
        isActive: true
      }).select('subject');

      const assignedSubjectIds = assignedSubjects.map(a => a.subject.toString());
      subjects = subjects.filter(s => !assignedSubjectIds.includes(s._id.toString()));
    }

    res.json({
      success: true,
      data: subjects
    });
  } catch (error) {
    console.error('Get available subjects error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subjects'
    });
  }
});

// Assign a subject to a faculty
router.post('/faculty/assign-subject', async (req, res) => {
  try {
    const { facultyId, subjectId, branch, year, semester, academicYear, teachingHours = 0, lectureSchedule = [] } = req.body;

    if (!facultyId || !subjectId || !branch || !year || !semester || !academicYear) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }

    // Validate faculty exists and is active
    const faculty = await User.findOne({
      _id: facultyId,
      role: 'faculty',
      isActive: true
    });

    if (!faculty) {
      return res.status(404).json({
        success: false,
        message: 'Faculty member not found or inactive'
      });
    }

    // Validate subject exists
    const subject = await Subject.findById(subjectId);
    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found'
      });
    }

    // Check for duplicate active assignment
    const existingAssignment = await FacultySubject.findOne({
      faculty: facultyId,
      subject: subjectId,
      isActive: true
    });

    if (existingAssignment) {
      return res.status(400).json({
        success: false,
        message: 'This subject is already assigned to the faculty member'
      });
    }

    const assignment = new FacultySubject({
      faculty: facultyId,
      subject: subjectId,
      branch,
      year: parseInt(year),
      semester: parseInt(semester),
      academicYear,
      teachingHours: parseInt(teachingHours),
      lectureSchedule,
      assignedBy: req.user._id
    });

    await assignment.save();

    // Populate the response
    await assignment.populate('faculty', 'email profile.fullName profile.employeeId');
    await assignment.populate('subject', 'name code credits');

    res.status(201).json({
      success: true,
      message: 'Subject assigned to faculty successfully',
      data: assignment
    });
  } catch (error) {
    console.error('Assign subject error:', error);
    res.status(500).json({
      success: false,
      message: 'Error assigning subject to faculty'
    });
  }
});

// Get faculty assignments with pagination and filtering
router.get('/faculty-assignments', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 50,
      facultyId,
      branch,
      year,
      semester,
      academicYear
    } = req.query;

    const query = { isActive: true };

    if (facultyId) query.faculty = facultyId;
    if (branch) query.branch = branch;
    if (year) query.year = parseInt(year);
    if (semester) query.semester = parseInt(semester);
    if (academicYear) query.academicYear = academicYear;

    const assignments = await FacultySubject.find(query)
      .populate('faculty', 'email profile.fullName profile.employeeId profile.department')
      .populate('subject', 'name code credits year semester')
      .populate('branch', 'name code')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await FacultySubject.countDocuments(query);

    res.json({
      success: true,
      data: {
        assignments,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get faculty assignments error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching faculty assignments'
    });
  }
});

// Update assignment
router.put('/faculty/assignments/:assignmentId', async (req, res) => {
  try {
    const { assignmentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid assignment ID'
      });
    }

    const updateData = {
      ...req.body,
      modifiedBy: req.user._id,
      modifiedAt: new Date()
    };

    const assignment = await FacultySubject.findByIdAndUpdate(
      assignmentId,
      updateData,
      { new: true, runValidators: true }
    )
      .populate('faculty', 'email profile.fullName profile.employeeId')
      .populate('subject', 'name code credits');

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found'
      });
    }

    res.json({
      success: true,
      message: 'Assignment updated successfully',
      data: assignment
    });
  } catch (error) {
    console.error('Update assignment error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating assignment'
    });
  }
});

// Remove (deactivate) assignment
router.delete('/faculty/assignments/:assignmentId', async (req, res) => {
  try {
    const { assignmentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid assignment ID'
      });
    }

    const assignment = await FacultySubject.findById(assignmentId);
    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found'
      });
    }

    assignment.isActive = false;
    assignment.modifiedBy = req.user._id;
    assignment.modifiedAt = new Date();

    await assignment.save();

    res.json({
      success: true,
      message: 'Assignment removed successfully'
    });
  } catch (error) {
    console.error('Remove assignment error:', error);
    res.status(500).json({
      success: false,
      message: 'Error removing assignment'
    });
  }
});

// ==================== SYSTEM MANAGEMENT ====================

// Get system statistics
router.get('/system/stats', async (req, res) => {
  try {
    const [
      totalUsers,
      activeUsers,
      lockedAccounts,
      faceRegistered,
      totalLogins
    ] = await Promise.all([
      User.countDocuments({ isWhitelisted: true }),
      User.countDocuments({ isWhitelisted: true, isActive: true }),
      User.countDocuments({ accountLockedUntil: { $gt: new Date() } }),
      User.countDocuments({ faceRegistered: true }),
      User.aggregate([
        { $match: { isWhitelisted: true } },
        { $group: { _id: null, total: { $sum: '$loginCount' } } }
      ])
    ]);

    const totalLoginCount = totalLogins[0]?.total || 0;

    res.json({
      success: true,
      data: {
        users: {
          total: totalUsers,
          active: activeUsers,
          locked: lockedAccounts,
          faceRegistered
        },
        activity: {
          totalLogins: totalLoginCount
        },
        server: {
          time: new Date().toISOString(),
          uptime: process.uptime(),
          memory: process.memoryUsage(),
          nodeVersion: process.version
        }
      }
    });
  } catch (error) {
    console.error('System stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching system statistics'
    });
  }
});

// ==================== BRANCH & SUBJECT MANAGEMENT ====================
// Use controller methods for these routes
router.get('/branches', adminController.getBranches);
router.post('/branches', adminController.addBranch);
router.get('/subjects', adminController.getSubjects);
router.post('/subjects', adminController.addSubject);

// ==================== SEARCH & BATCH OPERATIONS ====================
router.get('/users/search', adminController.searchUsers);
router.patch('/users/batch', adminController.batchUpdateUsers);
router.post('/users/batch-delete', adminController.batchDeleteUsers);

// ==================== ATTENDANCE MANAGEMENT ====================
router.get('/attendance/student/:email', adminController.getStudentAttendance);
router.get('/attendance/general', adminController.getGeneralAttendance);

// ==================== REPORTS & ANALYTICS ====================
router.post('/reports/generate', adminController.generateReport);
router.get('/analytics', adminController.getAnalytics);

// ==================== SYSTEM MANAGEMENT ====================
router.get('/system/health', adminController.getSystemHealth);
router.post('/backup', adminController.createBackup);
router.get('/backups', adminController.getBackups);

module.exports = router;