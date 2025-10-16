const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { authenticate, requireAdmin } = require('../middleware/auth');

// Apply authentication and admin role check to all routes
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