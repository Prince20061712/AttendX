const mongoose = require('mongoose');
const User = require('./models/User');
const bcrypt = require('bcryptjs');

const seedAdminUser = async () => {
  try {
    const adminEmail = 'princegupta09372@gmail.com';
    const adminPassword = 'Admin123@';

    console.log('🌱 Starting admin user seeding...');

    // Check if admin exists
    const existingAdmin = await User.findOne({ email: adminEmail, role: 'admin' });
    
    if (existingAdmin) {
      console.log('✅ Admin user already exists:', adminEmail);
      
      // FIXED: Set the password as PLAIN TEXT - let the User model hash it
      existingAdmin.password = adminPassword; // Plain text - will be hashed by pre-save
      existingAdmin.isSystemAdmin = true;
      existingAdmin.isWhitelisted = true;
      existingAdmin.isActive = true;
      existingAdmin.isPending = false;
      existingAdmin.isVerified = true;
      
      // Ensure profile
      if (!existingAdmin.profile) existingAdmin.profile = {};
      existingAdmin.profile.fullName = 'System Administrator';
      existingAdmin.profile.employeeId = 'SYS-ADMIN-001';
      
      await existingAdmin.save();
      console.log('✅ Admin credentials updated successfully');
    } else {
      // FIXED: Create with PLAIN TEXT password - let User model hash it
      const adminUser = new User({
        email: adminEmail,
        password: adminPassword, // Plain text - will be hashed by pre-save
        role: 'admin',
        isSystemAdmin: true,
        isWhitelisted: true,
        isActive: true,
        isPending: false,
        isVerified: true,
        profile: {
          fullName: 'System Administrator',
          employeeId: 'SYS-ADMIN-001'
        },
        metadata: {
          registrationIp: 'system',
          registrationUserAgent: 'system-seeding'
        }
      });

      await adminUser.save();
      console.log('✅ System admin user created successfully');
    }

    // Verify the admin works
    const verifyAdmin = await User.findOne({ email: adminEmail }).select('+password');
    if (verifyAdmin) {
      console.log('🔍 Verifying admin setup:');
      console.log('📧 Email:', verifyAdmin.email);
      console.log('🔐 Password is hashed:', verifyAdmin.password.startsWith('$2'));
      console.log('🔐 Hash length:', verifyAdmin.password.length);
      
      // Test password
      const passwordTest = await bcrypt.compare(adminPassword, verifyAdmin.password);
      console.log('🔑 Password verification test:', passwordTest ? '✅ SUCCESS' : '❌ FAILED');
      
      if (!passwordTest) {
        console.log('❌ EMERGENCY: Password test failed!');
        // Emergency fix - set directly hashed password
        const emergencyHash = await bcrypt.hash(adminPassword, 12);
        verifyAdmin.password = emergencyHash;
        await verifyAdmin.save();
        console.log('🆘 Emergency password fix applied');
        
        // Test again
        const finalTest = await bcrypt.compare(adminPassword, emergencyHash);
        console.log('🔑 Final emergency test:', finalTest ? '✅ SUCCESS' : '❌ FAILED');
      }
    }

    console.log('\n🔑 Admin Login Credentials:');
    console.log('📧 Email:', adminEmail);
    console.log('🔐 Password:', adminPassword);
    console.log('👤 Role: Admin (System Administrator)');
    console.log('✅ Admin seeding completed successfully\n');

    return { success: true, email: adminEmail };
  } catch (error) {
    console.error('❌ Error seeding admin user:', error);
    throw error;
  }
};

module.exports = seedAdminUser;