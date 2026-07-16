const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Subject = require('../models/Subject');
const FacultySubject = require('../models/FacultySubject');
const AuditLog = require('../models/AuditLog');
const adminController = require('../controllers/adminController');
const mongoose = require('mongoose');
const { authenticate, requireAdmin } = require('../middleware/auth');

// Apply authentication and admin role check to all routes (fail-closed)
router.use(authenticate);
router.use(requireAdmin);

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

// ==================== ADMIN PROFILE ====================
router.get('/profile', async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Admin user not found'
      });
    }

    res.json({
      success: true,
      data: {
        personal: {
          name: user.profile?.fullName || user.name || 'System Administrator',
          email: user.email,
          employeeId: user.profile?.employeeId || 'SYS-ADMIN-001',
          phoneNumber: user.profile?.phoneNumber || '',
          department: user.profile?.department || 'Administration',
          designation: user.profile?.designation || 'System Administrator'
        },
        metadata: {
          joiningDate: user.createdAt
        }
      }
    });
  } catch (error) {
    console.error('Get admin profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching profile'
    });
  }
});

router.put('/profile', async (req, res) => {
  try {
    const { name, phoneNumber, department, designation } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Admin user not found'
      });
    }

    if (!user.profile) user.profile = {};
    if (name !== undefined) user.profile.fullName = name;
    if (phoneNumber !== undefined) user.profile.phoneNumber = phoneNumber;
    if (department !== undefined) user.profile.department = department;
    if (designation !== undefined) user.profile.designation = designation;

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        personal: {
          name: user.profile.fullName,
          email: user.email,
          employeeId: user.profile.employeeId,
          phoneNumber: user.profile.phoneNumber || '',
          department: user.profile.department,
          designation: user.profile.designation
        }
      }
    });
  } catch (error) {
    console.error('Update admin profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating profile'
    });
  }
});

// ==================== USER MANAGEMENT ====================

// Create new user (enhanced with role-based password handling)
// Create new user (enhanced with role-based password handling)
router.post('/users', adminController.addUser);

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
      semester,
      approved,
      branch,
      sort,
      sortBy,
      order = 'desc'
    } = req.query;

    // Validate page
    const parsedPage = parseInt(page, 10);
    if (isNaN(parsedPage) || parsedPage <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid page parameter. Must be a positive integer.'
      });
    }

    // Validate limit
    const parsedLimit = parseInt(limit, 10);
    if (isNaN(parsedLimit) || parsedLimit <= 0 || parsedLimit > 100) {
      return res.status(400).json({
        success: false,
        message: 'Invalid limit parameter. Must be a positive integer not exceeding 100.'
      });
    }

    // Validate sort field
    const sortField = sort || sortBy || 'createdAt';
    const allowedSortFields = ['name', 'email', 'createdAt', 'role', 'branch', 'semester'];
    if (!allowedSortFields.includes(sortField)) {
      return res.status(400).json({
        success: false,
        message: `Invalid sort field. Allowed values: ${allowedSortFields.join(', ')}`
      });
    }

    // Validate order
    const sortOrder = order.toLowerCase();
    if (sortOrder !== 'asc' && sortOrder !== 'desc') {
      return res.status(400).json({
        success: false,
        message: 'Invalid order parameter. Must be "asc" or "desc".'
      });
    }

    const query = { isWhitelisted: true };

    // Filters
    if (role) query.role = role;
    if (department) query['profile.department'] = { $regex: department, $options: 'i' };
    
    if (semester) {
      const parsedSem = parseInt(semester, 10);
      if (!isNaN(parsedSem)) {
        query['profile.semester'] = parsedSem;
      }
    }

    if (approved !== undefined) {
      const isApproved = approved === 'true';
      query.isPending = !isApproved;
    }

    if (status) {
      const now = new Date();
      if (status === 'active') {
        query.isActive = true;
        query.isPending = false;
        query.$or = [
          { accountLockedUntil: { $exists: false } },
          { accountLockedUntil: { $lte: now } }
        ];
      } else if (status === 'inactive') {
        query.isActive = false;
      } else if (status === 'pending') {
        query.isPending = true;
      } else if (status === 'locked') {
        query.accountLockedUntil = { $gt: now };
      }
    }

    if (branch) {
      if (mongoose.Types.ObjectId.isValid(branch)) {
        query['profile.branch'] = new mongoose.Types.ObjectId(branch);
      } else {
        const BranchModel = mongoose.model('Branch');
        const branchDoc = await BranchModel.findOne({
          $or: [
            { code: { $regex: new RegExp('^' + branch + '$', 'i') } },
            { name: { $regex: new RegExp('^' + branch + '$', 'i') } }
          ]
        }).select('_id').lean();
        
        if (branchDoc) {
          query['profile.branch'] = branchDoc._id;
        } else {
          // If branch does not exist, force query to return no results
          query['profile.branch'] = new mongoose.Types.ObjectId();
        }
      }
    }

    // Search across name, email, roll number, and employee ID
    if (search) {
      query.$or = [
        { email: { $regex: search, $options: 'i' } },
        { 'profile.fullName': { $regex: search, $options: 'i' } },
        { 'profile.rollNumber': { $regex: search, $options: 'i' } },
        { 'profile.employeeId': { $regex: search, $options: 'i' } }
      ];
    }

    // Mapped sorting paths
    const sortParams = {};
    if (sortField === 'name') {
      sortParams['profile.fullName'] = sortOrder === 'asc' ? 1 : -1;
    } else if (sortField === 'branch') {
      sortParams['profile.branch'] = sortOrder === 'asc' ? 1 : -1;
    } else if (sortField === 'semester') {
      sortParams['profile.semester'] = sortOrder === 'asc' ? 1 : -1;
    } else {
      sortParams[sortField] = sortOrder === 'asc' ? 1 : -1;
    }

    // Query Database with projection, batch-populating references, and lean mode
    const users = await User.find(query)
      .select('email role isActive isWhitelisted isPending profile lastLogin createdAt faceRegistered accountLockedUntil')
      .populate('profile.branch', 'name code')
      .sort(sortParams)
      .limit(parsedLimit)
      .skip((parsedPage - 1) * parsedLimit)
      .lean();

    const total = await User.countDocuments(query);

    return res.success({
      totalUsers: total,
      totalPages: Math.ceil(total / parsedLimit),
      currentPage: parsedPage,
      pageSize: parsedLimit,
      users
    }, 'Users fetched successfully');

  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users'
    });
  }
});

// ==================== ACCOUNT LIFECYCLE MANAGEMENT ====================

// Get pending users with pagination and filtering
router.get('/users/pending', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      sort = 'createdAt',
      sortBy,
      order = 'desc'
    } = req.query;

    // Validate page
    const parsedPage = parseInt(page, 10);
    if (isNaN(parsedPage) || parsedPage <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid page parameter. Must be a positive integer.'
      });
    }

    // Validate limit
    const parsedLimit = parseInt(limit, 10);
    if (isNaN(parsedLimit) || parsedLimit <= 0 || parsedLimit > 100) {
      return res.status(400).json({
        success: false,
        message: 'Invalid limit parameter. Must be a positive integer not exceeding 100.'
      });
    }

    // Validate sort field
    const sortField = sort || sortBy || 'createdAt';
    const allowedSortFields = ['name', 'email', 'createdAt', 'role'];
    if (!allowedSortFields.includes(sortField)) {
      return res.status(400).json({
        success: false,
        message: `Invalid sort field. Allowed values: ${allowedSortFields.join(', ')}`
      });
    }

    // Validate order
    const sortOrder = order.toLowerCase();
    if (sortOrder !== 'asc' && sortOrder !== 'desc') {
      return res.status(400).json({
        success: false,
        message: 'Invalid order parameter. Must be "asc" or "desc".'
      });
    }

    const query = { isWhitelisted: true, isPending: true };

    // Search across name, email, roll number, and employee ID
    if (search) {
      query.$or = [
        { email: { $regex: search, $options: 'i' } },
        { 'profile.fullName': { $regex: search, $options: 'i' } },
        { 'profile.rollNumber': { $regex: search, $options: 'i' } },
        { 'profile.employeeId': { $regex: search, $options: 'i' } }
      ];
    }

    // Mapped sorting paths
    const sortParams = {};
    if (sortField === 'name') {
      sortParams['profile.fullName'] = sortOrder === 'asc' ? 1 : -1;
    } else {
      sortParams[sortField] = sortOrder === 'asc' ? 1 : -1;
    }

    const users = await User.find(query)
      .select('email role isActive isWhitelisted isPending profile lastLogin createdAt faceRegistered')
      .populate('profile.branch', 'name code')
      .sort(sortParams)
      .limit(parsedLimit)
      .skip((parsedPage - 1) * parsedLimit)
      .lean();

    const total = await User.countDocuments(query);

    return res.success({
      totalUsers: total,
      totalPages: Math.ceil(total / parsedLimit),
      currentPage: parsedPage,
      pageSize: parsedLimit,
      users
    }, 'Pending users fetched successfully');

  } catch (error) {
    console.error('Get pending users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching pending users'
    });
  }
});

// Approve pending user
router.patch('/users/:id/approve', async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }

    // Check self action
    if (id === req.userId.toString()) {
      return res.status(400).json({ success: false, message: 'Admins cannot perform self-approval.' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (!user.isPending) {
      return res.status(400).json({ success: false, message: 'User is already approved or is not in pending state.' });
    }

    if (user.isRejected) {
      return res.status(400).json({ success: false, message: 'Rejected users cannot be approved.' });
    }

    // Update user state
    user.isPending = false;
    user.isActive = true;
    user.approvedBy = req.userId;
    user.approvedAt = new Date();

    await user.save();

    // Create audit log
    const audit = new AuditLog({
      action: 'approve',
      performedBy: req.userId,
      targetUser: user._id,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });
    await audit.save();

    return res.success({ user }, 'User approved successfully');
  } catch (error) {
    console.error('Approve user error:', error);
    res.status(500).json({ success: false, message: 'Error approving user.' });
  }
});

// Reject pending user
router.patch('/users/:id/reject', async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }

    if (!reason || reason.trim() === '') {
      return res.status(400).json({ success: false, message: 'Rejection reason is required.' });
    }

    // Check self action
    if (id === req.userId.toString()) {
      return res.status(400).json({ success: false, message: 'Admins cannot perform self-rejection.' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.isRejected) {
      return res.status(400).json({ success: false, message: 'User is already rejected.' });
    }

    if (!user.isPending) {
      return res.status(400).json({ success: false, message: 'User is already processed.' });
    }

    // Update user state
    user.isPending = false;
    user.isRejected = true;
    user.isActive = false;
    user.rejectedBy = req.userId;
    user.rejectedAt = new Date();
    user.rejectionReason = reason;

    await user.save();

    // Create audit log
    const audit = new AuditLog({
      action: 'reject',
      performedBy: req.userId,
      targetUser: user._id,
      reason,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });
    await audit.save();

    return res.success({ user }, 'User rejected successfully');
  } catch (error) {
    console.error('Reject user error:', error);
    res.status(500).json({ success: false, message: 'Error rejecting user.' });
  }
});

// Deactivate user
router.patch('/users/:id/deactivate', async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }

    // Check self action
    if (id === req.userId.toString()) {
      return res.status(400).json({ success: false, message: 'Admins cannot deactivate their own accounts.' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.role === 'admin' && user.isSystemAdmin) {
      return res.status(400).json({ success: false, message: 'System Administrator accounts cannot be deactivated.' });
    }

    if (!user.isActive) {
      return res.status(400).json({ success: false, message: 'Account is already deactivated.' });
    }

    // Update user state
    user.isActive = false;
    user.deactivatedBy = req.userId;
    user.deactivatedAt = new Date();

    await user.save();

    // Create audit log
    const audit = new AuditLog({
      action: 'deactivate',
      performedBy: req.userId,
      targetUser: user._id,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });
    await audit.save();

    return res.success({ user }, 'User deactivated successfully');
  } catch (error) {
    console.error('Deactivate user error:', error);
    res.status(500).json({ success: false, message: 'Error deactivating user.' });
  }
});

// Reactivate user
router.patch('/users/:id/reactivate', async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.isActive) {
      return res.status(400).json({ success: false, message: 'Account is already active.' });
    }

    // Update user state
    user.isActive = true;
    user.reactivatedBy = req.userId;
    user.reactivatedAt = new Date();

    await user.save();

    // Create audit log
    const audit = new AuditLog({
      action: 'reactivate',
      performedBy: req.userId,
      targetUser: user._id,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });
    await audit.save();

    return res.success({ user }, 'User reactivated successfully');
  } catch (error) {
    console.error('Reactivate user error:', error);
    res.status(500).json({ success: false, message: 'Error reactivating user.' });
  }
});

// Lock user
router.patch('/users/:id/lock', async (req, res) => {
  try {
    const { id } = req.params;
    const { reason, minutes = 60 } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }

    if (!reason || reason.trim() === '') {
      return res.status(400).json({ success: false, message: 'Lock reason is required.' });
    }

    // Check self action
    if (id === req.userId.toString()) {
      return res.status(400).json({ success: false, message: 'Admins cannot lock their own accounts.' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.role === 'admin' && user.isSystemAdmin) {
      return res.status(400).json({ success: false, message: 'System Administrator accounts cannot be locked.' });
    }

    const now = new Date();
    if (user.accountLockedUntil && new Date(user.accountLockedUntil) > now) {
      return res.status(400).json({ success: false, message: 'Account is already locked.' });
    }

    // Update user state
    user.accountLockedUntil = new Date(Date.now() + minutes * 60 * 1000);
    user.lockedBy = req.userId;
    user.lockedAt = now;
    user.lockReason = reason;

    await user.save();

    // Create audit log
    const audit = new AuditLog({
      action: 'lock',
      performedBy: req.userId,
      targetUser: user._id,
      reason,
      metadata: { lockDurationMinutes: minutes },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });
    await audit.save();

    return res.success({ user }, 'User locked successfully');
  } catch (error) {
    console.error('Lock user error:', error);
    res.status(500).json({ success: false, message: 'Error locking user.' });
  }
});

// Unlock user
router.patch('/users/:id/unlock', async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const now = new Date();
    if (!user.accountLockedUntil || new Date(user.accountLockedUntil) <= now) {
      return res.status(400).json({ success: false, message: 'Account is not locked.' });
    }

    // Update user state
    user.accountLockedUntil = null;
    user.failedLoginAttempts = 0;

    await user.save();

    // Create audit log
    const audit = new AuditLog({
      action: 'unlock',
      performedBy: req.userId,
      targetUser: user._id,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });
    await audit.save();

    return res.success({ user }, 'User unlocked successfully');
  } catch (error) {
    console.error('Unlock user error:', error);
    res.status(500).json({ success: false, message: 'Error unlocking user.' });
  }
});

// Get user by ID (read-only detailed view with Audit Timeline)
router.get('/users/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID format. Must be a valid 24-character hex string.'
      });
    }

    // Query User document with projection (no passwords, face descriptors, or reset tokens)
    const user = await User.findById(userId)
      .select('email role isActive isWhitelisted isPending profile lastLogin createdAt faceRegistered faceRegistrationDate accountLockedUntil loginCount failedLoginAttempts approvedBy approvedAt rejectedBy rejectedAt rejectionReason lockedBy lockedAt lockReason deactivatedBy deactivatedAt reactivatedBy reactivatedAt isRejected')
      .populate('profile.branch', 'name code')
      .populate('approvedBy', 'profile.fullName email')
      .populate('rejectedBy', 'profile.fullName email')
      .populate('lockedBy', 'profile.fullName email')
      .populate('deactivatedBy', 'profile.fullName email')
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Retrieve timeline entries
    const timeline = await AuditLog.find({ targetUser: userId })
      .populate('performedBy', 'profile.fullName email')
      .sort({ createdAt: -1 })
      .lean();

    return res.success({ user, timeline }, 'User details fetched successfully');

  } catch (error) {
    console.error('Get user details error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user details'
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