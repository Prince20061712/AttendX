const User = require('../models/User');
const jwt = require('jsonwebtoken');

// Simple bypass authentication - DEVELOPMENT ONLY
const bypassLogin = async (req, res) => {
  try {
    const { email, role } = req.body;

    console.log('🔓 BYPASS LOGIN ATTEMPT:', { email, role });

    // Find or create user
    let user = await User.findOne({ email, role });
    
    if (!user) {
      console.log('⚠️ User not found, creating temporary user...');
      
      // Create temporary user
      user = new User({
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
      });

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
      process.env.JWT_SECRET || 'fallback_secret_key_development',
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
        isWhitelisted: user.isWhitelisted
      }
    });

  } catch (error) {
    console.error('❌ Bypass login error:', error);
    res.status(500).json({
      success: false,
      message: 'Bypass authentication failed'
    });
  }
};

// Quick admin access endpoint
const quickAdminAccess = async (req, res) => {
  try {
    const adminEmail = 'princegupta09372@gmail.com';
    
    console.log('👑 QUICK ADMIN ACCESS REQUESTED');
    
    // Find or create admin user
    let admin = await User.findOne({ email: adminEmail, role: 'admin' });
    
    if (!admin) {
      console.log('👑 Creating quick admin user...');
      admin = new User({
        email: adminEmail,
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
      process.env.JWT_SECRET || 'fallback_secret_key_development',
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

// Direct token generation for testing
const generateTestToken = (req, res) => {
  try {
    const { role = 'admin' } = req.query;
    
    const testUser = {
      _id: '64abc123def456789012345',
      email: 'princegupta09372@gmail.com',
      role: role,
      profile: {
        fullName: role === 'admin' ? 'System Administrator' : 
                 role === 'faculty' ? 'Faculty Member' : 'Student User'
      }
    };

    const token = jwt.sign(
      { 
        userId: testUser._id, 
        email: testUser.email, 
        role: testUser.role 
      },
      process.env.JWT_SECRET || 'fallback_secret_key_development',
      { expiresIn: '24h' }
    );

    res.json({
      success: true,
      message: `Test token generated for ${role}`,
      token,
      user: {
        id: testUser._id,
        email: testUser.email,
        role: testUser.role,
        profile: testUser.profile,
        isSystemAdmin: role === 'admin',
        isWhitelisted: true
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

module.exports = {
  bypassLogin,
  quickAdminAccess,
  generateTestToken
};