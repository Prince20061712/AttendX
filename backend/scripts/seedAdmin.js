const mongoose = require('mongoose');
const User = require('../models/User');
const Branch = require('../models/Branch');
const bcrypt = require('bcryptjs');
const config = require('../config');

const seedAdminUser = async () => {
  try {
    const adminEmail = config.security?.defaultAdminEmail?.trim();
    const adminPassword = config.security?.defaultAdminPassword;

    if (!adminEmail || !adminPassword?.trim()) {
      throw new Error('DEFAULT_ADMIN_EMAIL and DEFAULT_ADMIN_PASSWORD are required to seed the system administrator.');
    }

    console.log('🌱 Starting admin user seeding...');

    // Check if admin exists
    const existingAdmin = await User.findOne({ email: adminEmail, role: 'admin' });
    
    if (existingAdmin) {
      console.log('✅ Admin user already exists');
      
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

    console.log('✅ Admin seeding completed successfully');

    return { success: true, email: adminEmail };
  } catch (error) {
    console.error('❌ Error seeding admin user:', error);
    throw error;
  }
};

module.exports = seedAdminUser;

// Also export a convenience function to seed sample faculty and student
module.exports.seedSampleUsers = async () => {
  try {
    console.log('🌱 Starting sample users seeding (faculty + student)...');
    const facultyEmail = 'faculty@example.com';
    const facultyPassword = 'Faculty123@';

    const studentEmail = 'student@example.com';
    const studentPassword = 'Student123@';

    // Ensure branch exists for students
    let branchDoc = await Branch.findOne({ name: 'Computer Science' });
    if (!branchDoc) {
      // generate code from name (same logic as Branch model virtual)
      const name = 'Computer Science';
      const code = name
        .split(' ')
        .map(word => word.charAt(0).toUpperCase())
        .join('')
        .substring(0, 4);

      branchDoc = new Branch({ name, description: 'Computer Science Department', code });
      await branchDoc.save();
      console.log('✅ Created branch:', branchDoc.name, 'id:', branchDoc._id.toString());
    }

    // Faculty
    let faculty = await User.findOne({ email: facultyEmail, role: 'faculty' });
    if (faculty) {
      console.log('ℹ️ Faculty already exists:', facultyEmail);
      faculty.password = facultyPassword;
      faculty.isWhitelisted = true;
      faculty.isActive = true;
      faculty.isPending = false;
      faculty.isVerified = true;
      if (!faculty.profile) faculty.profile = {};
      faculty.profile.fullName = faculty.profile.fullName || 'Sample Faculty';
      faculty.profile.employeeId = faculty.profile.employeeId || 'EMP-1001';
      faculty.profile.department = faculty.profile.department || 'Computer Science';
      await faculty.save();
      console.log('✅ Faculty credentials updated:', faculty.email, 'id:', faculty._id.toString());
    } else {
      const newFaculty = new User({
        email: facultyEmail,
        password: facultyPassword,
        role: 'faculty',
        isWhitelisted: true,
        isActive: true,
        isPending: false,
        isVerified: true,
        profile: {
          fullName: 'Sample Faculty',
          employeeId: 'EMP-1001',
          department: 'Computer Science'
        },
        metadata: { registrationIp: 'system-seed' }
      });
      await newFaculty.save();
      console.log('✅ Sample faculty user created:', facultyEmail, 'id:', newFaculty._id.toString());
    }

    // Student
    let student = await User.findOne({ email: studentEmail, role: 'student' });
    if (student) {
      console.log('ℹ️ Student already exists:', studentEmail);
      student.password = studentPassword;
      student.isWhitelisted = true;
      student.isActive = true;
      student.isPending = false;
      student.isVerified = true;
      if (!student.profile) student.profile = {};
      student.profile.fullName = student.profile.fullName || 'Sample Student';
      student.profile.rollNumber = student.profile.rollNumber || 'ROLL1001';
      // Ensure branch is stored as ObjectId
      if (student.profile.branch && typeof student.profile.branch === 'string') {
        const existingBranch = await Branch.findOne({ name: student.profile.branch }) || await Branch.findById(student.profile.branch).catch(() => null);
        student.profile.branch = existingBranch ? existingBranch._id : branchDoc._id;
      } else {
        student.profile.branch = branchDoc._id;
      }
      student.profile.semester = student.profile.semester || 1;
      student.faceDescriptor = undefined;
      student.faceRegistered = false;
      student.faceRegistrationDate = undefined;
      student.faceRegistrationCount = 0;
      student.faceData = { isRegistered: false };
      await student.save();
      console.log('✅ Student credentials updated:', student.email, 'id:', student._id.toString());
    } else {
      const newStudent = new User({
        email: studentEmail,
        password: studentPassword,
        role: 'student',
        isWhitelisted: true,
        isActive: true,
        isPending: false,
        isVerified: true,
        profile: {
          fullName: 'Sample Student',
          rollNumber: 'ROLL1001',
          branch: branchDoc._id,
          semester: 1
        },
        academicInfo: { year: 1 },
        metadata: { registrationIp: 'system-seed' }
      });
      await newStudent.save();
      console.log('✅ Sample student user created:', studentEmail, 'id:', newStudent._id.toString());
    }

    console.log('🌱 Sample users seeding completed');
    return { success: true };
  } catch (error) {
    console.error('❌ Error seeding sample users:', error);
    throw error;
  }
};