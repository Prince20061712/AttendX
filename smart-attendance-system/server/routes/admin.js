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
      recentRegistrations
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
      })
    ]);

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
          recentRegistrations
        },
        user: {
          id: req.user._id,
          email: req.user.email,
          name: req.user.profile?.fullName,
          role: req.user.role
        }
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
// Whitelist a user for registration
router.post('/users/whitelist', async (req, res) => {
  try {
    const { email, role } = req.body;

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
        message: 'User already exists'
      });
    }

    // Build profile object defensively to avoid empty strings that trigger minlength validators
    const incomingProfile = req.body.profile || {};
    const profile = {};

    if (incomingProfile.fullName && incomingProfile.fullName.toString().trim().length > 1) {
      profile.fullName = incomingProfile.fullName.toString().trim();
    }
    // Auto-generate employeeId for faculty if not provided
    if (role === 'faculty') {
      profile.employeeId = incomingProfile.employeeId || `EMP${Date.now().toString().slice(-6)}`;
      profile.department = incomingProfile.department || 'Computer Science';
      profile.designation = incomingProfile.designation || 'Professor';
    }
    if (role === 'student') {
      profile.rollNumber = incomingProfile.rollNumber || `ROLL${Date.now().toString().slice(-6)}`;
      if (incomingProfile.semester) profile.semester = parseInt(incomingProfile.semester) || 1;
    }

    // Create whitelisted user entry
    const user = new User({
      email: email.toLowerCase(),
      role,
      isWhitelisted: true,
      isPending: true,
      createdBy: req.user && req.user.id,
      profile
    });

    await user.save();

    res.json({
      success: true,
      data: {
        user: {
          id: user._id,
          email: user.email,
          role: user.role
        }
      }
    });
  } catch (error) {
    console.error('Whitelist user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error whitelisting user'
    });
  }
});

// Get all users with pagination
router.get('/users', async (req, res) => {
  try {
    const { page = 1, limit = 10, role, status } = req.query;
    
    const query = { isWhitelisted: true };
    if (role) query.role = role;
    if (status === 'active') query.isActive = true;
    if (status === 'inactive') query.isActive = false;

    const users = await User.find(query)
      .select('-password -invitationToken')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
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

// Get pending users (awaiting approval)
router.get('/users/pending', async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;

    const pendingUsers = await User.find({ isPending: true })
      .select('-password -invitationToken')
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

// Approve pending user (whitelist)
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
    user.whitelistedAt = new Date();
    user.whitelistedBy = req.user._id;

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

// ==================== SYSTEM MANAGEMENT ====================
// ==================== BRANCH & SUBJECT MANAGEMENT ====================
// Branches
router.get('/branches', adminController.getBranches);
router.post('/branches', adminController.addBranch);

// Subjects
router.get('/subjects', adminController.getSubjects);
router.post('/subjects', adminController.addSubject);

// ==================== FACULTY SUBJECT ASSIGNMENTS (ADMIN) ====================
// Get faculty members for assignment (simple list)
router.get('/faculty/for-assignment', async (req, res) => {
  try {
    const { page = 1, limit = 50, search } = req.query;
    const q = { role: 'faculty', isActive: true };
    if (search) q.$or = [
      { email: { $regex: search, $options: 'i' } },
      { 'profile.fullName': { $regex: search, $options: 'i' } }
    ];

    const faculties = await User.find(q)
      .select('email profile.fullName')
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    res.json({ success: true, data: faculties });
  } catch (error) {
    console.error('Get faculty for assignment error:', error);
    res.status(500).json({ success: false, message: 'Error fetching faculty list' });
  }
});

// Get available subjects for assignment (optionally filter by facultyId to show subjects not already assigned)
router.get('/faculty/available-subjects', async (req, res) => {
  try {
    const { facultyId, year, semester, branch } = req.query;
    const filter = { isActive: true };
    if (year) filter.year = parseInt(year);
    if (semester) filter.semester = parseInt(semester);
    if (branch) filter.branch = branch;

    let subjects = await Subject.find(filter).sort({ year: 1, semester: 1, code: 1 });

    if (facultyId) {
      const assigned = await FacultySubject.find({ faculty: facultyId, isActive: true }).select('subject');
      const assignedIds = assigned.map(a => a.subject.toString());
      subjects = subjects.filter(s => !assignedIds.includes(s._id.toString()));
    }

    res.json({ success: true, data: subjects });
  } catch (error) {
    console.error('Get available subjects error:', error);
    res.status(500).json({ success: false, message: 'Error fetching subjects' });
  }
});

// Assign a subject to a faculty
router.post('/faculty/assign-subject', async (req, res) => {
  try {
    const { facultyId, subjectId, branch, year, semester, academicYear, teachingHours = 0, lectureSchedule = [] } = req.body;

    if (!facultyId || !subjectId || !branch || !year || !semester || !academicYear) {
      return res.status(400).json({ success: false, message: 'Missing required fields' });
    }

    // Prevent duplicate active assignment
    const exists = await FacultySubject.findOne({ faculty: facultyId, subject: subjectId, isActive: true });
    if (exists) {
      return res.status(400).json({ success: false, message: 'This subject is already assigned to the faculty' });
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

    res.status(201).json({ success: true, message: 'Subject assigned to faculty', data: assignment });
  } catch (error) {
    console.error('Assign subject error:', error);
    res.status(500).json({ success: false, message: 'Error assigning subject' });
  }
});

// List faculty assignments
router.get('/faculty/assignments', async (req, res) => {
  try {
    const { facultyId, page = 1, limit = 50 } = req.query;
    const q = {};
    if (facultyId) q.faculty = facultyId;

    const assignments = await FacultySubject.find(q)
      .populate('faculty', 'email profile.fullName')
      .populate('subject')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    res.json({ success: true, data: assignments });
  } catch (error) {
    console.error('Get assignments error:', error);
    res.status(500).json({ success: false, message: 'Error fetching assignments' });
  }
});

// Update assignment
router.put('/faculty/assignments/:assignmentId', async (req, res) => {
  try {
    const { assignmentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
      return res.status(400).json({ success: false, message: 'Invalid assignment id' });
    }

    const updateData = req.body;
    updateData.modifiedBy = req.user._id;

    const assignment = await FacultySubject.findByIdAndUpdate(assignmentId, updateData, { new: true });
    if (!assignment) return res.status(404).json({ success: false, message: 'Assignment not found' });

    res.json({ success: true, message: 'Assignment updated', data: assignment });
  } catch (error) {
    console.error('Update assignment error:', error);
    res.status(500).json({ success: false, message: 'Error updating assignment' });
  }
});

// Remove (deactivate) assignment
router.delete('/faculty/assignments/:assignmentId', async (req, res) => {
  try {
    const { assignmentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
      return res.status(400).json({ success: false, message: 'Invalid assignment id' });
    }

    const assignment = await FacultySubject.findById(assignmentId);
    if (!assignment) return res.status(404).json({ success: false, message: 'Assignment not found' });

    assignment.isActive = false;
    assignment.modifiedBy = req.user._id;
    await assignment.save();

    res.json({ success: true, message: 'Assignment removed' });
  } catch (error) {
    console.error('Remove assignment error:', error);
    res.status(500).json({ success: false, message: 'Error removing assignment' });
  }
});
// Get system statistics
router.get('/system/stats', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const activeSessions = 0; // You can implement session tracking later
    
    res.json({
      success: true,
      data: {
        totalUsers,
        activeSessions,
        serverTime: new Date().toISOString(),
        uptime: process.uptime()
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

module.exports = router;