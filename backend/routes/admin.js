const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Subject = require('../models/Subject');
const FacultySubject = require('../models/FacultySubject');
const AuditLog = require('../models/AuditLog');
const Department = require('../models/Department');
const Branch = require('../models/Branch');
const adminController = require('../controllers/adminController');
const adminEnrollmentController = require('../controllers/adminEnrollmentController');
const mongoose = require('mongoose');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { sendRegistrationInviteEmail } = require('../utils/emailService');

// Apply authentication and admin role check to all routes (fail-closed)
router.use(authenticate);
router.use(requireAdmin);

// ==================== ADMIN DASHBOARD ====================
router.get('/dashboard', adminController.getDashboardData);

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

router.post('/users/:userId/invite', async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user || !user.isWhitelisted) {
      return res.status(404).json({ success: false, message: 'Whitelisted user not found' });
    }
    if (!['student', 'faculty'].includes(user.role)) {
      return res.status(400).json({ success: false, message: 'Only student and faculty accounts can be invited' });
    }
    if (!user.isPending) {
      return res.status(400).json({ success: false, message: 'This account is no longer awaiting registration approval' });
    }
    if (user.metadata?.registrationCompleted) {
      return res.status(400).json({ success: false, message: 'This account has already completed registration' });
    }

    await sendRegistrationInviteEmail(user.email, user.profile?.fullName, user.role);
    return res.json({ success: true, message: `Registration invitation sent to ${user.email}` });
  } catch (error) {
    console.error('Send registration invitation error:', error);
    return res.status(502).json({ success: false, message: 'Unable to send registration invitation' });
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
      .select('email role isActive isWhitelisted isPending profile lastLogin createdAt faceRegistered accountLockedUntil metadata.registrationCompleted')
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
// ==================== ACADEMIC MANAGEMENT ====================

// GET /academic-years
router.get('/academic-years', async (req, res) => {
  try {
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth();
    const startYear = currentMonth >= 5 ? currentYear : currentYear - 1;
    const currentAcademicYear = `${startYear}-${startYear + 1}`;
    
    const availableAcademicYears = [];
    for (let y = currentYear - 2; y <= currentYear + 2; y++) {
      availableAcademicYears.push(`${y}-${y + 1}`);
    }
    
    return res.json({
      success: true,
      data: {
        currentAcademicYear,
        availableAcademicYears
      }
    });
  } catch (error) {
    console.error('Academic years error:', error);
    return res.status(500).json({ success: false, message: 'Error fetching academic years.' });
  }
});

// GET /departments
router.get('/departments', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const query = {};
    
    if (req.query.search) {
      const searchRegex = new RegExp(req.query.search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { code: searchRegex }
      ];
    }
    
    if (req.query.isActive !== undefined) {
      query.isActive = req.query.isActive === 'true';
    }
    
    const totalDepartments = await Department.countDocuments(query);
    const totalPages = Math.ceil(totalDepartments / limit);
    
    const departments = await Department.find(query)
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean();
      
    return res.json({
      success: true,
      data: {
        departments,
        totalDepartments,
        totalPages,
        currentPage: page,
        pageSize: limit
      }
    });
  } catch (error) {
    console.error('Get departments error:', error);
    return res.status(500).json({ success: false, message: 'Error fetching departments.' });
  }
});

// GET /departments/:id
router.get('/departments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid department ID format.' });
    }
    const department = await Department.findById(id).lean();
    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }
    return res.json({ success: true, data: { department } });
  } catch (error) {
    console.error('Get department error:', error);
    return res.status(500).json({ success: false, message: 'Error fetching department.' });
  }
});

// POST /departments
router.post('/departments', async (req, res) => {
  try {
    const { name, code, description } = req.body;
    
    if (!name || name.trim() === '') {
      return res.status(400).json({ success: false, message: 'Department name is required.' });
    }
    if (!code || code.trim() === '') {
      return res.status(400).json({ success: false, message: 'Department code is required.' });
    }
    
    const trimmedName = name.trim();
    const uppercaseCode = code.trim().toUpperCase();
    
    const duplicate = await Department.findOne({
      isActive: true,
      $or: [
        { name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } },
        { code: uppercaseCode }
      ]
    });
    
    if (duplicate) {
      return res.status(400).json({ success: false, message: 'An active department with this name or code already exists.' });
    }
    
    const department = new Department({
      name: trimmedName,
      code: uppercaseCode,
      description: description?.trim(),
      createdBy: req.userId
    });
    
    await department.save();
    return res.status(201).json({ success: true, message: 'Department created successfully.', data: { department } });
  } catch (error) {
    console.error('Create department error:', error);
    return res.status(500).json({ success: false, message: 'Error creating department.' });
  }
});

// PUT /departments/:id
router.put('/departments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, code, description, isActive } = req.body;
    
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid department ID format.' });
    }
    if (!name || name.trim() === '') {
      return res.status(400).json({ success: false, message: 'Department name is required.' });
    }
    if (!code || code.trim() === '') {
      return res.status(400).json({ success: false, message: 'Department code is required.' });
    }
    
    const trimmedName = name.trim();
    const uppercaseCode = code.trim().toUpperCase();
    
    const department = await Department.findById(id);
    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }
    
    const duplicate = await Department.findOne({
      _id: { $ne: id },
      isActive: true,
      $or: [
        { name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } },
        { code: uppercaseCode }
      ]
    });
    
    if (duplicate) {
      return res.status(400).json({ success: false, message: 'An active department with this name or code already exists.' });
    }
    
    department.name = trimmedName;
    department.code = uppercaseCode;
    department.description = description?.trim();
    if (isActive !== undefined) {
      if (isActive === false && department.isActive === true) {
        const activeBranches = await Branch.countDocuments({ department: id, isActive: true });
        if (activeBranches > 0) {
          return res.status(400).json({ success: false, message: 'Cannot deactivate department. Active branches are assigned to it.' });
        }
      }
      department.isActive = isActive;
    }
    
    await department.save();
    return res.json({ success: true, message: 'Department updated successfully.', data: { department } });
  } catch (error) {
    console.error('Update department error:', error);
    return res.status(500).json({ success: false, message: 'Error updating department.' });
  }
});

// PATCH /departments/:id/deactivate
router.patch('/departments/:id/deactivate', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid department ID format.' });
    }
    
    const department = await Department.findById(id);
    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }
    
    if (!department.isActive) {
      return res.status(400).json({ success: false, message: 'Department is already deactivated.' });
    }
    
    const activeBranches = await Branch.countDocuments({ department: id, isActive: true });
    if (activeBranches > 0) {
      return res.status(400).json({ success: false, message: 'Cannot deactivate department. Active branches are assigned to it.' });
    }
    
    department.isActive = false;
    await department.save();
    return res.json({ success: true, message: 'Department deactivated successfully.', data: { department } });
  } catch (error) {
    console.error('Deactivate department error:', error);
    return res.status(500).json({ success: false, message: 'Error deactivating department.' });
  }
});

// PATCH /departments/:id/reactivate
router.patch('/departments/:id/reactivate', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid department ID format.' });
    }
    
    const department = await Department.findById(id);
    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }
    
    if (department.isActive) {
      return res.status(400).json({ success: false, message: 'Department is already active.' });
    }
    
    department.isActive = true;
    await department.save();
    return res.json({ success: true, message: 'Department reactivated successfully.', data: { department } });
  } catch (error) {
    console.error('Reactivate department error:', error);
    return res.status(500).json({ success: false, message: 'Error reactivating department.' });
  }
});

// GET /branches
router.get('/branches', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const query = {};
    
    if (req.query.search) {
      const searchRegex = new RegExp(req.query.search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { code: searchRegex }
      ];
    }
    
    if (req.query.department) {
      if (mongoose.Types.ObjectId.isValid(req.query.department)) {
        query.department = req.query.department;
      }
    }
    
    if (req.query.isActive !== undefined) {
      query.isActive = req.query.isActive === 'true';
    }
    
    const totalBranches = await Branch.countDocuments(query);
    const totalPages = Math.ceil(totalBranches / limit);
    
    const branches = await Branch.find(query)
      .populate('department', 'name code')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean();
      
    return res.json({
      success: true,
      data: {
        branches,
        totalBranches,
        totalPages,
        currentPage: page,
        pageSize: limit
      }
    });
  } catch (error) {
    console.error('Get branches error:', error);
    return res.status(500).json({ success: false, message: 'Error fetching branches.' });
  }
});

// GET /branches/:id
router.get('/branches/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid branch ID format.' });
    }
    const branch = await Branch.findById(id).populate('department', 'name code').lean();
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }
    return res.json({ success: true, data: { branch } });
  } catch (error) {
    console.error('Get branch error:', error);
    return res.status(500).json({ success: false, message: 'Error fetching branch.' });
  }
});

// POST /branches
router.post('/branches', async (req, res) => {
  try {
    const { name, code, description, department, duration } = req.body;
    
    if (!name || name.trim() === '') {
      return res.status(400).json({ success: false, message: 'Branch name is required.' });
    }
    if (!code || code.trim() === '') {
      return res.status(400).json({ success: false, message: 'Branch code is required.' });
    }
    if (!department) {
      return res.status(400).json({ success: false, message: 'Department is required.' });
    }
    if (!mongoose.Types.ObjectId.isValid(department)) {
      return res.status(400).json({ success: false, message: 'Invalid department ID format.' });
    }
    
    const deptDoc = await Department.findById(department);
    if (!deptDoc) {
      return res.status(400).json({ success: false, message: 'Department not found.' });
    }
    if (!deptDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Department is deactivated and cannot be assigned.' });
    }
    
    const trimmedName = name.trim();
    const uppercaseCode = code.trim().toUpperCase();
    
    const duplicate = await Branch.findOne({
      isActive: true,
      $or: [
        { name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } },
        { code: uppercaseCode }
      ]
    });
    
    if (duplicate) {
      return res.status(400).json({ success: false, message: 'An active branch with this name or code already exists.' });
    }
    
    const branch = new Branch({
      name: trimmedName,
      code: uppercaseCode,
      description: description?.trim(),
      department,
      duration: duration ? parseInt(duration) : 4,
      createdBy: req.userId
    });
    
    await branch.save();
    await branch.populate('department', 'name code');
    return res.status(201).json({ success: true, message: 'Branch created successfully.', data: { branch } });
  } catch (error) {
    console.error('Create branch error:', error);
    return res.status(500).json({ success: false, message: 'Error creating branch.' });
  }
});

// PUT /branches/:id
router.put('/branches/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, code, description, department, duration, isActive } = req.body;
    
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid branch ID format.' });
    }
    if (!name || name.trim() === '') {
      return res.status(400).json({ success: false, message: 'Branch name is required.' });
    }
    if (!code || code.trim() === '') {
      return res.status(400).json({ success: false, message: 'Branch code is required.' });
    }
    if (!department) {
      return res.status(400).json({ success: false, message: 'Department is required.' });
    }
    if (!mongoose.Types.ObjectId.isValid(department)) {
      return res.status(400).json({ success: false, message: 'Invalid department ID format.' });
    }
    
    const deptDoc = await Department.findById(department);
    if (!deptDoc) {
      return res.status(400).json({ success: false, message: 'Department not found.' });
    }
    if (!deptDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Department is deactivated.' });
    }
    
    const trimmedName = name.trim();
    const uppercaseCode = code.trim().toUpperCase();
    
    const branch = await Branch.findById(id);
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }
    
    const duplicate = await Branch.findOne({
      _id: { $ne: id },
      isActive: true,
      $or: [
        { name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } },
        { code: uppercaseCode }
      ]
    });
    
    if (duplicate) {
      return res.status(400).json({ success: false, message: 'An active branch with this name or code already exists.' });
    }
    
    branch.name = trimmedName;
    branch.code = uppercaseCode;
    branch.description = description?.trim();
    branch.department = department;
    if (duration) branch.duration = parseInt(duration);
    
    if (isActive !== undefined) {
      if (isActive === false && branch.isActive === true) {
        const activeSubjects = await Subject.countDocuments({
          branch: { $in: [id, new mongoose.Types.ObjectId(id)] },
          isActive: true
        });
        if (activeSubjects > 0) {
          return res.status(400).json({ success: false, message: 'Cannot deactivate branch. Active subjects are assigned to it.' });
        }
      }
      branch.isActive = isActive;
    }
    
    await branch.save();
    await branch.populate('department', 'name code');
    return res.json({ success: true, message: 'Branch updated successfully.', data: { branch } });
  } catch (error) {
    console.error('Update branch error:', error);
    return res.status(500).json({ success: false, message: 'Error updating branch.' });
  }
});

// PATCH /branches/:id/deactivate
router.patch('/branches/:id/deactivate', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid branch ID format.' });
    }
    
    const branch = await Branch.findById(id);
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }
    
    if (!branch.isActive) {
      return res.status(400).json({ success: false, message: 'Branch is already deactivated.' });
    }
    
    const activeSubjects = await Subject.countDocuments({
      branch: { $in: [id, new mongoose.Types.ObjectId(id)] },
      isActive: true
    });
    if (activeSubjects > 0) {
      return res.status(400).json({ success: false, message: 'Cannot deactivate branch. Active subjects are assigned to it.' });
    }
    
    branch.isActive = false;
    await branch.save();
    return res.json({ success: true, message: 'Branch deactivated successfully.', data: { branch } });
  } catch (error) {
    console.error('Deactivate branch error:', error);
    return res.status(500).json({ success: false, message: 'Error deactivating branch.' });
  }
});

// PATCH /branches/:id/reactivate
router.patch('/branches/:id/reactivate', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid branch ID format.' });
    }
    
    const branch = await Branch.findById(id);
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }
    
    if (branch.isActive) {
      return res.status(400).json({ success: false, message: 'Branch is already active.' });
    }
    
    const deptDoc = await Department.findById(branch.department);
    if (!deptDoc || !deptDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Cannot reactivate branch. The assigned department is deactivated.' });
    }
    
    branch.isActive = true;
    await branch.save();
    return res.json({ success: true, message: 'Branch reactivated successfully.', data: { branch } });
  } catch (error) {
    console.error('Reactivate branch error:', error);
    return res.status(500).json({ success: false, message: 'Error reactivating branch.' });
  }
});

// GET /subjects
router.get('/subjects', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const query = {};
    
    if (req.query.search) {
      const searchRegex = new RegExp(req.query.search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { code: searchRegex }
      ];
    }
    
    if (req.query.branch) {
      if (mongoose.Types.ObjectId.isValid(req.query.branch)) {
        query.branch = { $in: [req.query.branch, new mongoose.Types.ObjectId(req.query.branch)] };
      } else {
        query.branch = req.query.branch;
      }
    }
    
    if (req.query.semester) {
      query.semester = parseInt(req.query.semester);
    }
    
    if (req.query.type) {
      query.type = req.query.type;
    }
    
    if (req.query.academicYear) {
      query.academicYear = req.query.academicYear;
    }
    
    if (req.query.isActive !== undefined) {
      query.isActive = req.query.isActive === 'true';
    }
    
    const totalSubjects = await Subject.countDocuments(query);
    const totalPages = Math.ceil(totalSubjects / limit);
    
    const subjects = await Subject.find(query)
      .populate('branch', 'name code')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean();
      
    return res.json({
      success: true,
      data: {
        subjects,
        totalSubjects,
        totalPages,
        currentPage: page,
        pageSize: limit
      }
    });
  } catch (error) {
    console.error('Get subjects error:', error);
    return res.status(500).json({ success: false, message: 'Error fetching subjects.' });
  }
});

// GET /subjects/:id
router.get('/subjects/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid subject ID format.' });
    }
    const subject = await Subject.findById(id).populate('branch', 'name code').lean();
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }
    return res.json({ success: true, data: { subject } });
  } catch (error) {
    console.error('Get subject error:', error);
    return res.status(500).json({ success: false, message: 'Error fetching subject.' });
  }
});

// POST /subjects
router.post('/subjects', async (req, res) => {
  try {
    const { name, code, description, branch, year, semester, credits, type, academicYear } = req.body;
    
    if (!name || name.trim() === '') {
      return res.status(400).json({ success: false, message: 'Subject name is required.' });
    }
    if (!code || code.trim() === '') {
      return res.status(400).json({ success: false, message: 'Subject code is required.' });
    }
    if (!branch) {
      return res.status(400).json({ success: false, message: 'Branch is required.' });
    }
    if (!mongoose.Types.ObjectId.isValid(branch)) {
      return res.status(400).json({ success: false, message: 'Invalid branch ID format.' });
    }
    if (!year) {
      return res.status(400).json({ success: false, message: 'Academic year index (1-4) is required.' });
    }
    if (!semester) {
      return res.status(400).json({ success: false, message: 'Semester is required.' });
    }
    if (!credits) {
      return res.status(400).json({ success: false, message: 'Credits are required.' });
    }
    if (!academicYear) {
      return res.status(400).json({ success: false, message: 'Academic session year is required.' });
    }
    
    const semesterNum = parseInt(semester);
    if (isNaN(semesterNum) || semesterNum < 1 || semesterNum > 8) {
      return res.status(400).json({ success: false, message: 'Semester must be between 1 and 8.' });
    }
    
    const creditsNum = parseInt(credits);
    if (isNaN(creditsNum) || creditsNum < 1 || creditsNum > 10) {
      return res.status(400).json({ success: false, message: 'Credits must be between 1 and 10.' });
    }
    
    const academicYearRegex = /^\d{4}-\d{4}$/;
    if (!academicYearRegex.test(academicYear)) {
      return res.status(400).json({ success: false, message: 'Academic year format must be YYYY-YYYY.' });
    }
    const [start, end] = academicYear.split('-').map(Number);
    if (end !== start + 1) {
      return res.status(400).json({ success: false, message: 'Invalid academic year session range.' });
    }
    
    const branchDoc = await Branch.findById(branch);
    if (!branchDoc) {
      return res.status(400).json({ success: false, message: 'Branch not found.' });
    }
    if (!branchDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Branch is deactivated.' });
    }
    
    const trimmedName = name.trim();
    const uppercaseCode = code.trim().toUpperCase();
    
    const duplicate = await Subject.findOne({
      isActive: true,
      $or: [
        { name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } },
        { code: uppercaseCode }
      ]
    });
    
    if (duplicate) {
      return res.status(400).json({ success: false, message: 'An active subject with this name or code already exists.' });
    }
    
    const subject = new Subject({
      name: trimmedName,
      code: uppercaseCode,
      description: description?.trim(),
      branch,
      year: parseInt(year),
      semester: semesterNum,
      credits: creditsNum,
      type: type || 'core',
      academicYear,
      createdBy: req.userId
    });
    
    await subject.save();
    await subject.populate('branch', 'name code');
    return res.status(201).json({ success: true, message: 'Subject created successfully.', data: { subject } });
  } catch (error) {
    console.error('Create subject error:', error);
    return res.status(500).json({ success: false, message: 'Error creating subject.' });
  }
});

// PUT /subjects/:id
router.put('/subjects/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, code, description, branch, year, semester, credits, type, academicYear, isActive } = req.body;
    
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid subject ID format.' });
    }
    if (!name || name.trim() === '') {
      return res.status(400).json({ success: false, message: 'Subject name is required.' });
    }
    if (!code || code.trim() === '') {
      return res.status(400).json({ success: false, message: 'Subject code is required.' });
    }
    if (!branch) {
      return res.status(400).json({ success: false, message: 'Branch is required.' });
    }
    if (!mongoose.Types.ObjectId.isValid(branch)) {
      return res.status(400).json({ success: false, message: 'Invalid branch ID format.' });
    }
    if (!year) {
      return res.status(400).json({ success: false, message: 'Academic year index is required.' });
    }
    if (!semester) {
      return res.status(400).json({ success: false, message: 'Semester is required.' });
    }
    if (!credits) {
      return res.status(400).json({ success: false, message: 'Credits are required.' });
    }
    if (!academicYear) {
      return res.status(400).json({ success: false, message: 'Academic session year is required.' });
    }
    
    const semesterNum = parseInt(semester);
    if (isNaN(semesterNum) || semesterNum < 1 || semesterNum > 8) {
      return res.status(400).json({ success: false, message: 'Semester must be between 1 and 8.' });
    }
    
    const creditsNum = parseInt(credits);
    if (isNaN(creditsNum) || creditsNum < 1 || creditsNum > 10) {
      return res.status(400).json({ success: false, message: 'Credits must be between 1 and 10.' });
    }
    
    const academicYearRegex = /^\d{4}-\d{4}$/;
    if (!academicYearRegex.test(academicYear)) {
      return res.status(400).json({ success: false, message: 'Academic year format must be YYYY-YYYY.' });
    }
    const [start, end] = academicYear.split('-').map(Number);
    if (end !== start + 1) {
      return res.status(400).json({ success: false, message: 'Invalid academic year session range.' });
    }
    
    const branchDoc = await Branch.findById(branch);
    if (!branchDoc) {
      return res.status(400).json({ success: false, message: 'Branch not found.' });
    }
    if (!branchDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Branch is deactivated.' });
    }
    
    const trimmedName = name.trim();
    const uppercaseCode = code.trim().toUpperCase();
    
    const subject = await Subject.findById(id);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }
    
    const duplicate = await Subject.findOne({
      _id: { $ne: id },
      isActive: true,
      $or: [
        { name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } },
        { code: uppercaseCode }
      ]
    });
    
    if (duplicate) {
      return res.status(400).json({ success: false, message: 'An active subject with this name or code already exists.' });
    }
    
    subject.name = trimmedName;
    subject.code = uppercaseCode;
    subject.description = description?.trim();
    subject.branch = branch;
    subject.year = parseInt(year);
    subject.semester = semesterNum;
    subject.credits = creditsNum;
    subject.type = type || 'core';
    subject.academicYear = academicYear;
    if (isActive !== undefined) {
      subject.isActive = isActive;
    }
    
    await subject.save();
    await subject.populate('branch', 'name code');
    return res.json({ success: true, message: 'Subject updated successfully.', data: { subject } });
  } catch (error) {
    console.error('Update subject error:', error);
    return res.status(500).json({ success: false, message: 'Error updating subject.' });
  }
});

// PATCH /subjects/:id/deactivate
router.patch('/subjects/:id/deactivate', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid subject ID format.' });
    }
    
    const subject = await Subject.findById(id);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }
    
    if (!subject.isActive) {
      return res.status(400).json({ success: false, message: 'Subject is already deactivated.' });
    }
    
    subject.isActive = false;
    await subject.save();
    return res.json({ success: true, message: 'Subject deactivated successfully.', data: { subject } });
  } catch (error) {
    console.error('Deactivate subject error:', error);
    return res.status(500).json({ success: false, message: 'Error deactivating subject.' });
  }
});

// PATCH /subjects/:id/reactivate
router.patch('/subjects/:id/reactivate', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid subject ID format.' });
    }
    
    const subject = await Subject.findById(id);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }
    
    if (subject.isActive) {
      return res.status(400).json({ success: false, message: 'Subject is already active.' });
    }
    
    const branchDoc = await Branch.findById(subject.branch);
    if (!branchDoc || !branchDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Cannot reactivate subject. The assigned branch is deactivated.' });
    }
    
    subject.isActive = true;
    await subject.save();
    return res.json({ success: true, message: 'Subject reactivated successfully.', data: { subject } });
  } catch (error) {
    console.error('Reactivate subject error:', error);
    return res.status(500).json({ success: false, message: 'Error reactivating subject.' });
  }
});

// ==================== ACADEMIC ASSIGNMENT ENGINE ====================
const TeachingAssignment = require('../models/TeachingAssignment');

// GET /assignments
router.get('/assignments', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      faculty,
      department,
      branch,
      semester,
      academicYear,
      subject,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const query = {};

    // Filters
    if (faculty) query.faculty = faculty;
    if (department) query.department = department;
    if (branch) query.branch = branch;
    if (semester) query.semester = parseInt(semester);
    if (academicYear) query.academicYear = academicYear;
    if (subject) query.subject = subject;
    if (status !== undefined && status !== '') {
      query.isActive = status === 'active' || status === 'true';
    }

    // Server-side text search (for faculty names/emails or subject names/codes)
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      
      // Find matching user IDs (faculty)
      const matchingUsers = await User.find({
        role: 'faculty',
        $or: [
          { email: searchRegex },
          { name: searchRegex },
          { 'profile.fullName': searchRegex }
        ]
      }).select('_id').lean();
      const userIds = matchingUsers.map(u => u._id);

      // Find matching subject IDs
      const matchingSubjects = await Subject.find({
        $or: [
          { name: searchRegex },
          { code: searchRegex }
        ]
      }).select('_id').lean();
      const subjectIds = matchingSubjects.map(s => s._id);

      query.$or = [
        { faculty: { $in: userIds } },
        { subject: { $in: subjectIds } }
      ];
    }

    // Determine sorting options
    let sortOptions = {};
    if (sortBy === 'semester') {
      sortOptions.semester = sortOrder === 'asc' ? 1 : -1;
    } else if (sortBy === 'academicYear') {
      sortOptions.academicYear = sortOrder === 'asc' ? 1 : -1;
    } else {
      sortOptions.createdAt = sortOrder === 'asc' ? 1 : -1;
    }

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skipNum = (pageNum - 1) * limitNum;

    // Fetch assignments
    let assignments = await TeachingAssignment.find(query)
      .populate('faculty', 'email name profile.fullName profile.employeeId profile.department')
      .populate('department', 'name code isActive')
      .populate('branch', 'name code isActive')
      .populate('subject', 'name code credits year semester isActive')
      .sort(sortOptions)
      .limit(limitNum)
      .skip(skipNum)
      .lean();

    // Custom sorting for populated fields in memory if requested
    if (sortBy === 'faculty') {
      assignments.sort((a, b) => {
        const nameA = (a.faculty?.profile?.fullName || a.faculty?.name || '').toLowerCase();
        const nameB = (b.faculty?.profile?.fullName || b.faculty?.name || '').toLowerCase();
        return sortOrder === 'asc' ? nameA.localeCompare(nameB) : nameB.localeCompare(nameA);
      });
    } else if (sortBy === 'subject') {
      assignments.sort((a, b) => {
        const subA = (a.subject?.name || '').toLowerCase();
        const subB = (b.subject?.name || '').toLowerCase();
        return sortOrder === 'asc' ? subA.localeCompare(subB) : subB.localeCompare(subA);
      });
    } else if (sortBy === 'branch') {
      assignments.sort((a, b) => {
        const brA = (a.branch?.name || '').toLowerCase();
        const brB = (b.branch?.name || '').toLowerCase();
        return sortOrder === 'asc' ? brA.localeCompare(brB) : brB.localeCompare(brA);
      });
    } else if (sortBy === 'department') {
      assignments.sort((a, b) => {
        const deptA = (a.department?.name || '').toLowerCase();
        const deptB = (b.department?.name || '').toLowerCase();
        return sortOrder === 'asc' ? deptA.localeCompare(deptB) : deptB.localeCompare(deptA);
      });
    }

    const total = await TeachingAssignment.countDocuments(query);

    return res.json({
      success: true,
      data: {
        assignments,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum)
        }
      }
    });
  } catch (error) {
    console.error('List assignments error:', error);
    return res.status(500).json({ success: false, message: 'Error fetching assignments.' });
  }
});

// GET /assignments/:id
router.get('/assignments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid assignment ID format.' });
    }

    const assignment = await TeachingAssignment.findById(id)
      .populate('faculty', 'email name profile.fullName profile.employeeId profile.department')
      .populate('department', 'name code isActive')
      .populate('branch', 'name code isActive')
      .populate('subject', 'name code credits year semester isActive')
      .lean();

    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found.' });
    }

    return res.json({ success: true, data: { assignment } });
  } catch (error) {
    console.error('Get assignment error:', error);
    return res.status(500).json({ success: false, message: 'Error fetching assignment.' });
  }
});

// POST /assignments
router.post('/assignments', async (req, res) => {
  try {
    const {
      faculty,
      department,
      branch,
      year,
      semester,
      academicYear,
      subject,
      division,
      batch,
      room,
      allowOutsideDepartment
    } = req.body;

    // Required fields check
    if (!faculty || !department || !branch || !year || !semester || !academicYear || !subject) {
      return res.status(400).json({ success: false, message: 'All fields (faculty, department, branch, year, semester, academicYear, subject) are required.' });
    }

    // Invalid ID format check
    if (!mongoose.Types.ObjectId.isValid(faculty) ||
        !mongoose.Types.ObjectId.isValid(department) ||
        !mongoose.Types.ObjectId.isValid(branch) ||
        !mongoose.Types.ObjectId.isValid(subject)) {
      return res.status(400).json({ success: false, message: 'Invalid ID formats for referenced entities.' });
    }

    // Validate faculty exists and is active
    const facultyDoc = await User.findById(faculty);
    if (!facultyDoc) {
      return res.status(400).json({ success: false, message: 'Faculty user not found.' });
    }
    if (facultyDoc.role !== 'faculty') {
      return res.status(400).json({ success: false, message: 'Assigned user must have the faculty role.' });
    }
    if (!facultyDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Faculty user is inactive.' });
    }
    if (facultyDoc.isPending) {
      return res.status(400).json({ success: false, message: 'Faculty user is pending approval.' });
    }

    // Validate department exists and is active
    const deptDoc = await Department.findById(department);
    if (!deptDoc) {
      return res.status(400).json({ success: false, message: 'Department not found.' });
    }
    if (!deptDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Department is inactive.' });
    }

    // Validate branch exists, is active and belongs to department
    const branchDoc = await Branch.findById(branch);
    if (!branchDoc) {
      return res.status(400).json({ success: false, message: 'Branch not found.' });
    }
    if (!branchDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Branch is inactive.' });
    }
    if (branchDoc.department.toString() !== department.toString()) {
      return res.status(400).json({ success: false, message: 'Branch does not belong to the selected department.' });
    }

    // Validate subject exists, is active, belongs to branch, matches semester, and matches academicYear
    const subjectDoc = await Subject.findById(subject);
    if (!subjectDoc) {
      return res.status(400).json({ success: false, message: 'Subject not found.' });
    }
    if (!subjectDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Subject is inactive.' });
    }
    if (subjectDoc.branch.toString() !== branch.toString()) {
      return res.status(400).json({ success: false, message: 'Subject does not belong to the selected branch.' });
    }
    if (subjectDoc.semester !== parseInt(semester)) {
      return res.status(400).json({ success: false, message: 'Semester mismatch with subject details.' });
    }
    if (subjectDoc.academicYear !== academicYear) {
      return res.status(400).json({ success: false, message: 'Academic year mismatch with subject details.' });
    }

    // Validate academicYear session year format & range limits
    const academicYearRegex = /^\d{4}-\d{4}$/;
    if (!academicYearRegex.test(academicYear)) {
      return res.status(400).json({ success: false, message: 'Academic year format must be YYYY-YYYY.' });
    }
    const [startY, endY] = academicYear.split('-').map(Number);
    if (endY !== startY + 1) {
      return res.status(400).json({ success: false, message: 'Invalid academic year session range.' });
    }

    const currentYear = new Date().getFullYear();
    const minYear = currentYear - 2;
    const maxYear = currentYear + 2;
    if (startY < minYear || startY > maxYear) {
      return res.status(400).json({ success: false, message: 'Academic year is outside the active institutional ranges.' });
    }

    // Faculty outside department boundary check
    if (facultyDoc.profile && facultyDoc.profile.department) {
      const facultyDeptStr = facultyDoc.profile.department.trim();
      const deptMatches = 
        deptDoc.name.toLowerCase() === facultyDeptStr.toLowerCase() ||
        deptDoc.code.toLowerCase() === facultyDeptStr.toLowerCase();

      if (!deptMatches && !allowOutsideDepartment) {
        return res.status(400).json({
          success: false,
          message: 'Faculty belongs to a different department. Confirm explicit permission by checking "Allow Outside Department".'
        });
      }
    }

    // Check duplicate active assignment
    const queryDuplicate = {
      faculty,
      subject,
      branch,
      academicYear,
      semester,
      division: division || null,
      batch: batch || null,
      isActive: true
    };
    
    const duplicate = await TeachingAssignment.findOne(queryDuplicate);
    if (duplicate) {
      return res.status(400).json({ success: false, message: 'An active assignment with these parameters already exists.' });
    }

    // Create assignment
    const assignment = new TeachingAssignment({
      faculty,
      department,
      branch,
      year: parseInt(year),
      semester: parseInt(semester),
      academicYear,
      subject,
      division: division || null,
      batch: batch || null,
      room: room || null,
      createdBy: req.userId
    });

    await assignment.save();

    // Populate response details
    await assignment.populate('faculty', 'email name profile.fullName profile.employeeId profile.department');
    await assignment.populate('department', 'name code isActive');
    await assignment.populate('branch', 'name code isActive');
    await assignment.populate('subject', 'name code credits year semester isActive');

    // Create audit log
    const audit = new AuditLog({
      action: 'create',
      performedBy: req.userId,
      targetUser: faculty,
      reason: 'Created academic teaching assignment',
      metadata: {
        assignmentId: assignment._id,
        subjectCode: subjectDoc.code,
        actionType: 'TeachingAssignment'
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    await audit.save();

    return res.status(201).json({
      success: true,
      message: 'Subject assigned successfully.',
      data: { assignment }
    });
  } catch (error) {
    console.error('Create assignment error:', error);
    return res.status(500).json({ success: false, message: 'Error creating assignment.' });
  }
});

// PUT /assignments/:id
router.put('/assignments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      faculty,
      department,
      branch,
      year,
      semester,
      academicYear,
      subject,
      division,
      batch,
      room,
      allowOutsideDepartment
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid assignment ID format.' });
    }

    const assignment = await TeachingAssignment.findById(id);
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found.' });
    }

    // Required fields check
    if (!faculty || !department || !branch || !year || !semester || !academicYear || !subject) {
      return res.status(400).json({ success: false, message: 'All fields (faculty, department, branch, year, semester, academicYear, subject) are required.' });
    }

    // Invalid ID formats check
    if (!mongoose.Types.ObjectId.isValid(faculty) ||
        !mongoose.Types.ObjectId.isValid(department) ||
        !mongoose.Types.ObjectId.isValid(branch) ||
        !mongoose.Types.ObjectId.isValid(subject)) {
      return res.status(400).json({ success: false, message: 'Invalid ID formats for referenced entities.' });
    }

    // Validate faculty exists and is active
    const facultyDoc = await User.findById(faculty);
    if (!facultyDoc) {
      return res.status(400).json({ success: false, message: 'Faculty user not found.' });
    }
    if (facultyDoc.role !== 'faculty') {
      return res.status(400).json({ success: false, message: 'Assigned user must have the faculty role.' });
    }
    if (!facultyDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Faculty user is inactive.' });
    }
    if (facultyDoc.isPending) {
      return res.status(400).json({ success: false, message: 'Faculty user is pending approval.' });
    }

    // Validate department exists and is active
    const deptDoc = await Department.findById(department);
    if (!deptDoc) {
      return res.status(400).json({ success: false, message: 'Department not found.' });
    }
    if (!deptDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Department is inactive.' });
    }

    // Validate branch exists, is active and belongs to department
    const branchDoc = await Branch.findById(branch);
    if (!branchDoc) {
      return res.status(400).json({ success: false, message: 'Branch not found.' });
    }
    if (!branchDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Branch is inactive.' });
    }
    if (branchDoc.department.toString() !== department.toString()) {
      return res.status(400).json({ success: false, message: 'Branch does not belong to the selected department.' });
    }

    // Validate subject exists, is active, belongs to branch, matches semester, and matches academicYear
    const subjectDoc = await Subject.findById(subject);
    if (!subjectDoc) {
      return res.status(400).json({ success: false, message: 'Subject not found.' });
    }
    if (!subjectDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Subject is inactive.' });
    }
    if (subjectDoc.branch.toString() !== branch.toString()) {
      return res.status(400).json({ success: false, message: 'Subject does not belong to the selected branch.' });
    }
    if (subjectDoc.semester !== parseInt(semester)) {
      return res.status(400).json({ success: false, message: 'Semester mismatch with subject details.' });
    }
    if (subjectDoc.academicYear !== academicYear) {
      return res.status(400).json({ success: false, message: 'Academic year mismatch with subject details.' });
    }

    // Validate academicYear session year format & range limits
    const academicYearRegex = /^\d{4}-\d{4}$/;
    if (!academicYearRegex.test(academicYear)) {
      return res.status(400).json({ success: false, message: 'Academic year format must be YYYY-YYYY.' });
    }
    const [startY, endY] = academicYear.split('-').map(Number);
    if (endY !== startY + 1) {
      return res.status(400).json({ success: false, message: 'Invalid academic year session range.' });
    }

    const currentYear = new Date().getFullYear();
    const minYear = currentYear - 2;
    const maxYear = currentYear + 2;
    if (startY < minYear || startY > maxYear) {
      return res.status(400).json({ success: false, message: 'Academic year is outside the active institutional ranges.' });
    }

    // Faculty outside department boundary check
    if (facultyDoc.profile && facultyDoc.profile.department) {
      const facultyDeptStr = facultyDoc.profile.department.trim();
      const deptMatches = 
        deptDoc.name.toLowerCase() === facultyDeptStr.toLowerCase() ||
        deptDoc.code.toLowerCase() === facultyDeptStr.toLowerCase();

      if (!deptMatches && !allowOutsideDepartment) {
        return res.status(400).json({
          success: false,
          message: 'Faculty belongs to a different department. Confirm explicit permission by checking "Allow Outside Department".'
        });
      }
    }

    // Check duplicate active assignment (excluding current ID)
    const queryDuplicate = {
      _id: { $ne: id },
      faculty,
      subject,
      branch,
      academicYear,
      semester,
      division: division || null,
      batch: batch || null,
      isActive: true
    };
    
    const duplicate = await TeachingAssignment.findOne(queryDuplicate);
    if (duplicate) {
      return res.status(400).json({ success: false, message: 'An active assignment with these parameters already exists.' });
    }

    // Update fields
    assignment.faculty = faculty;
    assignment.department = department;
    assignment.branch = branch;
    assignment.year = parseInt(year);
    assignment.semester = parseInt(semester);
    assignment.academicYear = academicYear;
    assignment.subject = subject;
    assignment.division = division || null;
    assignment.batch = batch || null;
    assignment.room = room || null;
    assignment.updatedBy = req.userId;

    await assignment.save();

    // Populate response details
    await assignment.populate('faculty', 'email name profile.fullName profile.employeeId profile.department');
    await assignment.populate('department', 'name code isActive');
    await assignment.populate('branch', 'name code isActive');
    await assignment.populate('subject', 'name code credits year semester isActive');

    // Create audit log
    const audit = new AuditLog({
      action: 'update',
      performedBy: req.userId,
      targetUser: faculty,
      reason: 'Updated academic teaching assignment details',
      metadata: {
        assignmentId: assignment._id,
        subjectCode: subjectDoc.code,
        actionType: 'TeachingAssignment'
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    await audit.save();

    return res.json({
      success: true,
      message: 'Assignment updated successfully.',
      data: { assignment }
    });
  } catch (error) {
    console.error('Update assignment error:', error);
    return res.status(500).json({ success: false, message: 'Error updating assignment.' });
  }
});

// PATCH /assignments/:id/deactivate
router.patch('/assignments/:id/deactivate', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid assignment ID format.' });
    }

    const assignment = await TeachingAssignment.findById(id);
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found.' });
    }

    if (!assignment.isActive) {
      return res.status(400).json({ success: false, message: 'Assignment is already deactivated.' });
    }

    assignment.isActive = false;
    assignment.updatedBy = req.userId;
    await assignment.save();

    // Create audit log
    const audit = new AuditLog({
      action: 'deactivate',
      performedBy: req.userId,
      targetUser: assignment.faculty,
      reason: 'Deactivated academic teaching assignment',
      metadata: {
        assignmentId: assignment._id,
        actionType: 'TeachingAssignment'
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    await audit.save();

    return res.json({
      success: true,
      message: 'Assignment deactivated successfully.',
      data: { assignment }
    });
  } catch (error) {
    console.error('Deactivate assignment error:', error);
    return res.status(500).json({ success: false, message: 'Error deactivating assignment.' });
  }
});

// PATCH /assignments/:id/reactivate
router.patch('/assignments/:id/reactivate', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid assignment ID format.' });
    }

    const assignment = await TeachingAssignment.findById(id);
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found.' });
    }

    if (assignment.isActive) {
      return res.status(400).json({ success: false, message: 'Assignment is already active.' });
    }

    // Cascade Reactivation checks: referenced entities must be active
    const facultyUser = await User.findById(assignment.faculty);
    if (!facultyUser || !facultyUser.isActive || facultyUser.isPending) {
      return res.status(400).json({ success: false, message: 'Cannot reactivate assignment: Assigned faculty is currently inactive or pending.' });
    }

    const deptDoc = await Department.findById(assignment.department);
    if (!deptDoc || !deptDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Cannot reactivate assignment: Associated department is currently inactive.' });
    }

    const branchDoc = await Branch.findById(assignment.branch);
    if (!branchDoc || !branchDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Cannot reactivate assignment: Associated branch is currently inactive.' });
    }

    const subjectDoc = await Subject.findById(assignment.subject);
    if (!subjectDoc || !subjectDoc.isActive) {
      return res.status(400).json({ success: false, message: 'Cannot reactivate assignment: Associated subject is currently inactive.' });
    }

    assignment.isActive = true;
    assignment.updatedBy = req.userId;
    await assignment.save();

    // Create audit log
    const audit = new AuditLog({
      action: 'reactivate',
      performedBy: req.userId,
      targetUser: assignment.faculty,
      reason: 'Reactivated academic teaching assignment',
      metadata: {
        assignmentId: assignment._id,
        actionType: 'TeachingAssignment'
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    await audit.save();

    return res.json({
      success: true,
      message: 'Assignment reactivated successfully.',
      data: { assignment }
    });
  } catch (error) {
    console.error('Reactivate assignment error:', error);
    return res.status(500).json({ success: false, message: 'Error reactivating assignment.' });
  }
});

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

// ==================== ENROLLMENTS ====================

router.get('/enrollments', adminEnrollmentController.getEnrollments);
router.post('/enrollments', adminEnrollmentController.createEnrollment);
router.get('/enrollments/:id', adminEnrollmentController.getEnrollment);
router.patch('/enrollments/:id', adminEnrollmentController.updateEnrollment);
router.patch('/enrollments/:id/deactivate', adminEnrollmentController.deactivateEnrollment);
router.patch('/enrollments/:id/reactivate', adminEnrollmentController.reactivateEnrollment);

router.get('/audit-logs', async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
    const filter = {};
    if (typeof req.query.action === 'string' && req.query.action.trim()) {
      filter.action = req.query.action.trim();
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('performedBy', 'email profile.fullName')
        .populate('targetUser', 'email profile.fullName')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data: logs,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (error) {
    console.error('Get audit logs error:', error);
    return res.status(500).json({ success: false, message: 'Error fetching audit logs' });
  }
});

router.get('/trusted-devices', async (req, res) => {
  try {
    const users = await User.find({
      role: 'student',
      'trustedDevices.0': { $exists: true }
    })
      .select('email profile.fullName trustedDevices')
      .limit(500)
      .lean();

    const devices = users.flatMap(user => (user.trustedDevices || []).map(device => ({
      userId: String(user._id),
      userName: user.profile?.fullName || user.email,
      email: user.email,
      deviceId: String(device._id),
      deviceName: device.deviceName || 'Authorized device',
      fingerprintSuffix: device.fingerprint?.slice(-6) || '',
      firstSeenAt: device.firstSeenAt,
      lastUsedAt: device.lastUsedAt,
      isApproved: device.isApproved === true
    })));

    return res.json({ success: true, data: devices });
  } catch (error) {
    console.error('Get trusted devices error:', error);
    return res.status(500).json({ success: false, message: 'Error fetching trusted devices' });
  }
});

router.patch('/trusted-devices/:userId/:deviceId', async (req, res) => {
  try {
    const { userId, deviceId } = req.params;
    const { isApproved } = req.body;
    if (typeof isApproved !== 'boolean'
      || !mongoose.Types.ObjectId.isValid(userId)
      || !mongoose.Types.ObjectId.isValid(deviceId)) {
      return res.status(400).json({ success: false, message: 'A valid device approval status is required' });
    }

    const user = await User.findOne({ _id: userId, role: 'student' });
    const device = user?.trustedDevices.id(deviceId);
    if (!device) {
      return res.status(404).json({ success: false, message: 'Trusted device not found' });
    }

    device.isApproved = isApproved;
    await user.save({ validateBeforeSave: false });
    await AuditLog.create({
      action: isApproved ? 'trusted_device_approved' : 'trusted_device_revoked',
      performedBy: req.user._id,
      targetUser: user._id,
      reason: `Admin ${isApproved ? 'approved' : 'revoked'} a trusted device`,
      details: { deviceName: device.deviceName, fingerprintSuffix: device.fingerprint?.slice(-6) || '' },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    return res.json({
      success: true,
      message: `Device ${isApproved ? 'approved' : 'revoked'} successfully`,
      data: { userId: String(user._id), deviceId: String(device._id), isApproved: device.isApproved }
    });
  } catch (error) {
    console.error('Update trusted device error:', error);
    return res.status(500).json({ success: false, message: 'Error updating trusted device' });
  }
});

module.exports = router;