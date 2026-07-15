const User = require('../models/User');
const jwt = require('jsonwebtoken');
const config = require('../config');

const DEFAULT_ADMIN_EMAIL = (config.security?.defaultAdminEmail || 'princegupta09372@gmail.com').toLowerCase();
const DEFAULT_ADMIN_PASSWORD = config.security?.defaultAdminPassword || 'Admin123@';

// Simple bypass authentication - DEVELOPMENT ONLY
const bypassLogin = async (req, res) => {
  try {
    const { email, role } = req.body;

    console.log('🔓 BYPASS LOGIN ATTEMPT:', { email, role });

    // Find or create user
    let user = await User.findOne({ email, role });
    
    if (!user) {
      console.log('⚠️ User not found, creating temporary user...');
      
      // Create temporary user with appropriate fields
      const userData = {
        email,
        role,
        isSystemAdmin: role === 'admin',
        isWhitelisted: true,
        isActive: true,
        isPending: false,
        isVerified: true,
        profile: {
          fullName: role === 'admin' ? 'System Administrator' : 
                   role === 'faculty' ? 'Faculty Member' : 'Student User',
          employeeId: role === 'admin' ? 'ADM-BYPASS' : 
                     role === 'faculty' ? 'FAC-BYPASS' : 'STU-BYPASS'
        },
        metadata: {
          registrationIp: 'bypass-system',
          registrationUserAgent: 'development-bypass'
        }
      };

      // Add password only for admin and faculty (not required for students)
      if (role === 'admin' || role === 'faculty') {
        userData.password = 'Bypass123!'; // Simple password that will be hashed
      }

      // Add student-specific fields
      if (role === 'student') {
        userData.profile.rollNumber = 'STU-BYPASS-001';
        userData.profile.branch = 'Computer Science';
        userData.profile.semester = 3;
      }

      user = new User(userData);
      await user.save();
      console.log('✅ Temporary user created:', email);
    }

    // Generate token (no password check)
    const token = jwt.sign(
      { 
        userId: user._id, 
        email: user.email, 
        role: user.role 
      },
      (config.jwt && config.jwt.secret) || process.env.JWT_SECRET || 'fallback_secret_key_development',
      { expiresIn: '24h' }
    );

    // Update login stats
    user.lastLogin = new Date();
    user.loginCount += 1;
    await user.save();

    console.log('✅ BYPASS LOGIN SUCCESSFUL:', {
      email: user.email,
      role: user.role,
      loginCount: user.loginCount
    });

    res.json({
      success: true,
      message: 'Bypass login successful',
      token,
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        profile: user.profile,
        isSystemAdmin: user.isSystemAdmin,
        isWhitelisted: user.isWhitelisted,
        faceRegistered: user.faceRegistered || false
      }
    });

  } catch (error) {
    console.error('❌ Bypass login error:', error);
    res.status(500).json({
      success: false,
      message: 'Bypass authentication failed: ' + error.message
    });
  }
};

// Quick admin access endpoint
const quickAdminAccess = async (req, res) => {
  try {
    const adminEmail = DEFAULT_ADMIN_EMAIL;
    
    console.log('👑 QUICK ADMIN ACCESS REQUESTED');
    
    // Find or create admin user
    let admin = await User.findOne({ email: adminEmail, role: 'admin' });
    
    if (!admin) {
      console.log('👑 Creating quick admin user...');
      admin = new User({
        email: adminEmail,
        password: DEFAULT_ADMIN_PASSWORD, // Will be hashed by pre-save
        role: 'admin',
        isSystemAdmin: true,
        isWhitelisted: true,
        isActive: true,
        isPending: false,
        isVerified: true,
        profile: {
          fullName: 'System Administrator',
          employeeId: 'ADM-QUICK'
        },
        metadata: {
          registrationIp: 'quick-access',
          registrationUserAgent: 'development'
        }
      });
      await admin.save();
    }

    // Generate token
    const token = jwt.sign(
      { 
        userId: admin._id, 
        email: admin.email, 
        role: admin.role 
      },
      (config.jwt && config.jwt.secret) || process.env.JWT_SECRET || 'fallback_secret_key_development',
      { expiresIn: '24h' }
    );

    admin.lastLogin = new Date();
    admin.loginCount += 1;
    await admin.save();

    console.log('👑 QUICK ADMIN ACCESS GRANTED:', admin.email);

    res.json({
      success: true,
      message: 'Quick admin access granted',
      token,
      user: {
        id: admin._id,
        email: admin.email,
        role: admin.role,
        profile: admin.profile,
        isSystemAdmin: true,
        isWhitelisted: true
      }
    });

  } catch (error) {
    console.error('❌ Quick admin access error:', error);
    res.status(500).json({
      success: false,
      message: 'Quick admin access failed'
    });
  }
};

// Direct token generation for testing (no database operations)
const generateTestToken = (req, res) => {
  try {
    const { role = 'admin' } = req.query;
    
    const testUsers = {
      admin: {
        _id: '64abc123def456789012345',
        email: 'admin@test.com',
        role: 'admin',
        profile: { fullName: 'System Administrator' },
        isSystemAdmin: true,
        isWhitelisted: true
      },
      faculty: {
        _id: '64abc123def456789012346',
        email: 'faculty@test.com',
        role: 'faculty',
        profile: { fullName: 'Faculty Member' },
        isSystemAdmin: false,
        isWhitelisted: true
      },
      student: {
        _id: '64abc123def456789012347',
        email: 'student@test.com',
        role: 'student',
        profile: { 
          fullName: 'Student User',
          rollNumber: 'STU001',
          branch: 'Computer Science',
          semester: 3
        },
        isSystemAdmin: false,
        isWhitelisted: true,
        faceRegistered: false
      }
    };

    const testUser = testUsers[role] || testUsers.admin;

    const token = jwt.sign(
      { 
        userId: testUser._id, 
        email: testUser.email, 
        role: testUser.role 
      },
      (config.jwt && config.jwt.secret) || process.env.JWT_SECRET || 'fallback_secret_key_development',
      { expiresIn: '24h' }
    );

    console.log(`✅ Test token generated for ${role}`);

    res.json({
      success: true,
      message: `Test token generated for ${role}`,
      token,
      user: {
        id: testUser._id,
        email: testUser.email,
        role: testUser.role,
        profile: testUser.profile,
        isSystemAdmin: testUser.isSystemAdmin,
        isWhitelisted: testUser.isWhitelisted,
        faceRegistered: testUser.faceRegistered || false
      }
    });

  } catch (error) {
    console.error('❌ Test token error:', error);
    res.status(500).json({
      success: false,
      message: 'Test token generation failed'
    });
  }
};

// Quick access to all roles
const quickRoleAccess = async (req, res) => {
  try {
    const { role = 'admin' } = req.params;
    const email = `${role}@test.com`;
    
    console.log(`👑 QUICK ${role.toUpperCase()} ACCESS REQUESTED`);
    
    // Use test token generation for instant access
    const testUsers = {
      admin: {
        _id: '64abc123def456789012345',
        email: 'admin@test.com',
        role: 'admin',
        profile: { fullName: 'System Administrator' },
        isSystemAdmin: true,
        isWhitelisted: true
      },
      faculty: {
        _id: '64abc123def456789012346', 
        email: 'faculty@test.com',
        role: 'faculty',
        profile: { fullName: 'Faculty Member' },
        isSystemAdmin: false,
        isWhitelisted: true
      },
      student: {
        _id: '64abc123def456789012347',
        email: 'student@test.com', 
        role: 'student',
        profile: { 
          fullName: 'Student User',
          rollNumber: 'STU001',
          branch: 'Computer Science',
          semester: 3
        },
        isSystemAdmin: false,
        isWhitelisted: true,
        faceRegistered: false
      }
    };

    const testUser = testUsers[role] || testUsers.admin;

    const token = jwt.sign(
      { 
        userId: testUser._id, 
        email: testUser.email, 
        role: testUser.role 
      },
      (config.jwt && config.jwt.secret) || process.env.JWT_SECRET || 'fallback_secret_key_development',
      { expiresIn: '24h' }
    );

    console.log(`👑 QUICK ${role.toUpperCase()} ACCESS GRANTED`);

    res.json({
      success: true,
      message: `Quick ${role} access granted`,
      token,
      user: testUser,
      redirect: `http://localhost:3000/${role}?token=${token}`
    });

  } catch (error) {
    console.error(`❌ Quick ${role} access error:`, error);
    res.status(500).json({
      success: false,
      message: `Quick ${role} access failed`
    });
  }
};

module.exports = {
  bypassLogin,
  quickAdminAccess,
  generateTestToken,
  quickRoleAccess
};