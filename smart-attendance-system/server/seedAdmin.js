const mongoose = require('mongoose');
const User = require('./models/User');
const bcrypt = require('bcryptjs');

const seedAdminUser = async () => {
  try {
    const adminEmail = 'princegupta09372@gmail.com';
    const adminPassword = 'Admin123@';

    console.log('🌱 Starting admin user seeding...');

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: adminEmail, role: 'admin' });
    
    if (existingAdmin) {
      console.log('✅ Admin user already exists:', adminEmail);
      
      // FIXED: Update password to ensure it's correct using proper bcrypt hashing
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(adminPassword, saltRounds);
      
      existingAdmin.password = hashedPassword;
      existingAdmin.isSystemAdmin = true;
      existingAdmin.isWhitelisted = true;
      existingAdmin.isActive = true;
      existingAdmin.isPending = false;
      existingAdmin.isVerified = true;
      
      // Ensure profile fields are set
      if (!existingAdmin.profile) {
        existingAdmin.profile = {};
      }
      existingAdmin.profile.fullName = existingAdmin.profile.fullName || 'System Administrator';
      existingAdmin.profile.employeeId = existingAdmin.profile.employeeId || 'SYS-ADMIN-001';
      
      await existingAdmin.save();
      console.log('✅ Admin credentials updated successfully');
    } else {
      // Create new admin user with proper password hashing
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(adminPassword, saltRounds);

      const adminUser = new User({
        email: adminEmail,
        password: hashedPassword,
        role: 'admin',
        isSystemAdmin: true,
        isWhitelisted: true,
        isActive: true,
        isPending: false,
        isVerified: true,
        profile: {
          fullName: 'System Administrator',
          phoneNumber: '',
          employeeId: 'SYS-ADMIN-001'
        },
        metadata: {
          registrationIp: 'system',
          registrationUserAgent: 'system-seeding',
          registrationCompleted: new Date()
        }
      });

      await adminUser.save();
      console.log('✅ System admin user created successfully');
    }

    // Verify the admin user was created properly
    const verifiedAdmin = await User.findOne({ email: adminEmail }).select('+password');
    if (verifiedAdmin) {
      // Test password verification
      const testPassword = await bcrypt.compare(adminPassword, verifiedAdmin.password);
      console.log('🔑 Password verification test:', testPassword ? '✅ SUCCESS' : '❌ FAILED');
      
      if (!testPassword) {
        console.error('❌ CRITICAL: Admin password verification failed!');
        // Re-hash the password
        const saltRounds = 12;
        const newHashedPassword = await bcrypt.hash(adminPassword, saltRounds);
        verifiedAdmin.password = newHashedPassword;
        await verifiedAdmin.save();
        console.log('🔄 Admin password re-hashed and saved');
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
    console.error('🔧 Stack trace:', error.stack);
    throw error;
  }
};

// Make sure this line exports the function
module.exports = seedAdminUser;