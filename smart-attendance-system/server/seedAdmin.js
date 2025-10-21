const mongoose = require('mongoose');
const User = require('./models/User');
const bcrypt = require('bcryptjs');

const seedAdminUser = async () => {
  try {
    const adminEmail = 'princegupta09372@gmail.com';
    const adminPassword = 'Admin123@';

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: adminEmail, role: 'admin' });
    
    if (existingAdmin) {
      console.log('✅ Admin user already exists:', adminEmail);
      
      // Update password to ensure it's correct
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(adminPassword, saltRounds);
      existingAdmin.password = hashedPassword;
      existingAdmin.isSystemAdmin = true;
      existingAdmin.isWhitelisted = true;
      existingAdmin.isActive = true;
      existingAdmin.isPending = false;
      
      await existingAdmin.save();
      console.log('✅ Admin credentials updated');
    } else {
      // Create new admin user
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
        profile: {
          fullName: 'System Administrator',
          phoneNumber: '',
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

    console.log('🔑 Admin Login Credentials:');
    console.log('📧 Email:', adminEmail);
    console.log('🔐 Password:', adminPassword);
    console.log('👤 Role: Admin (System Administrator)');

    return { success: true, email: adminEmail };
  } catch (error) {
    console.error('❌ Error seeding admin user:', error);
    throw error;
  }
};

// Make sure this line exports the function
module.exports = seedAdminUser;