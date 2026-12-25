require('dotenv').config();

const mongoose = require('mongoose');
const config = require('./config');

// Import the app from app.js
const app = require('./app');
const { getMongoUri } = require('./utils/mongoUri');
const { connectRedis, closeRedis } = require('./config/redis');
const { purgeExpiredFaceDescriptors } = require('./services/faceDataRetentionService');

// ==================== DATABASE CONNECTION ====================
const MONGODB_URI = getMongoUri();

const connectDatabase = async () => {
  try {
    let conn;
    try {
      conn = await mongoose.connect(MONGODB_URI, {
        useNewUrlParser: true,
        useUnifiedTopology: true,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        bufferCommands: false,
        maxPoolSize: 10,
      });
    } catch (dbError) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn(`⚠️ Could not connect to primary MongoDB (${dbError.message}).`);
        console.log('🔄 Starting in-memory MongoDB server for local development...');
        const { MongoMemoryServer } = require('mongodb-memory-server');
        const mongod = await MongoMemoryServer.create();
        const memUri = mongod.getUri();
        conn = await mongoose.connect(memUri, {
          useNewUrlParser: true,
          useUnifiedTopology: true,
        });
        console.log(`🔌 Connected to MongoMemoryServer at ${memUri}`);
      } else {
        throw dbError;
      }
    }

    console.log('✅ Connected to MongoDB');
    console.log(`📊 Database: ${conn.connection.name}`);
    console.log(`📍 Host: ${conn.connection.host}`);
    console.log(`🎯 Port: ${conn.connection.port}`);

    // MongoDB connection event handlers
    mongoose.connection.on('error', (err) => {
      console.error('❌ MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️ MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('🔁 MongoDB reconnected');
    });

    return conn.connection;
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);

    if (error.name === 'MongoNetworkError') {
      console.error('🌐 Network error: Please check your MongoDB connection string and network connectivity');
    } else if (error.name === 'MongooseServerSelectionError') {
      console.error('🔌 Server selection error: MongoDB server might be down or unreachable');
      console.error('💡 Try starting MongoDB locally or set MONGODB_URI to a reachable Atlas connection string');
    }

    process.exit(1);
  }
};

// ==================== ADMIN SEEDING ====================
const seedAdmin = async () => {
  try {
    console.log('👤 Checking admin user...');

    const User = require('./models/User');
    const bcrypt = require('bcryptjs');

    const adminEmail = config.security.defaultAdminEmail?.trim();
    const adminPassword = config.security.defaultAdminPassword;

    if (!adminEmail || !adminPassword?.trim()) {
      console.warn('Admin seeding skipped. Set DEFAULT_ADMIN_EMAIL and DEFAULT_ADMIN_PASSWORD to seed the system administrator.');
      return null;
    }

    // Check if admin already exists
    const existingAdmin = await User.findOne({
      email: adminEmail,
      role: 'admin',
      isSystemAdmin: true
    });

    if (existingAdmin) {
      console.log('✅ Admin user already exists');
      return existingAdmin;
    }

    // Create new admin user
    console.log('👤 Creating configured admin user...');

    const hashedPassword = await bcrypt.hash(adminPassword, 12);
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
        fullName: process.env.ADMIN_NAME || 'System Administrator',
        employeeId: 'SYS-ADMIN-001',
        department: 'Administration',
        designation: 'System Administrator'
      },
      metadata: {
        registrationCompleted: new Date()
      }
    });

    await adminUser.save();
    console.log('✅ Configured admin user created successfully');

    return adminUser;

  } catch (error) {
    console.error('❌ Error during admin seeding:', error);
    console.log('⚠️  Continuing server startup without admin seeding...');
    return null;
  }
};

// ==================== SAMPLE DATA SEEDING ====================
const seedSampleData = async () => {
  try {
    console.log('📚 Checking sample data...');

    const User = require('./models/User');
    const Branch = require('./models/Branch');
    const bcrypt = require('bcryptjs');

    // Check if sample data already exists
    const sampleFacultyCount = await User.countDocuments({
      role: 'faculty',
      email: /sample|test/i
    });

    const sampleStudentCount = await User.countDocuments({
      role: 'student',
      email: /sample|test/i
    });

    if (sampleFacultyCount > 0 || sampleStudentCount > 0) {
      console.log('✅ Sample data already exists');
      return;
    }

    // Only seed sample data in development
    if (process.env.NODE_ENV !== 'development') {
      console.log('📝 Sample data seeding skipped in production');
      return;
    }

    console.log('📚 Seeding sample data...');

    // Seed sample branches
    const branches = [
      { name: 'Computer Science', code: 'CSE' },
      { name: 'Information Technology', code: 'IT' },
      { name: 'Electronics and Communication', code: 'ECE' },
      { name: 'Mechanical Engineering', code: 'ME' },
      { name: 'Civil Engineering', code: 'CE' }
    ];

    for (const branchData of branches) {
      const existingBranch = await Branch.findOne({ code: branchData.code });
      if (!existingBranch) {
        await Branch.create(branchData);
      }
    }

    console.log('✅ Sample branches seeded');

    // Get branch references
    const cseBranch = await Branch.findOne({ code: 'CSE' });
    const itBranch = await Branch.findOne({ code: 'IT' });

    // Seed sample faculty
    const facultyUsers = [
      {
        email: 'faculty.cs@example.com',
        password: 'Faculty123@',
        role: 'faculty',
        isWhitelisted: true,
        isActive: true,
        isPending: false,
        isVerified: true,
        profile: {
          fullName: 'Dr. Computer Science',
          employeeId: 'FAC-CS-001',
          department: 'Computer Science',
          designation: 'Professor'
        }
      },
      {
        email: 'faculty.it@example.com',
        password: 'Faculty123@',
        role: 'faculty',
        isWhitelisted: true,
        isActive: true,
        isPending: false,
        isVerified: true,
        profile: {
          fullName: 'Dr. Information Technology',
          employeeId: 'FAC-IT-001',
          department: 'Information Technology',
          designation: 'Associate Professor'
        }
      }
    ];

    console.log('👨‍🏫 FACULTY CREDENTIALS:');
    for (const facultyData of facultyUsers) {
      const existingFaculty = await User.findOne({ email: facultyData.email });
      if (!existingFaculty) {
        // Hash password before saving
        const hashedPassword = await bcrypt.hash(facultyData.password, 12);
        const user = new User({
          ...facultyData,
          password: hashedPassword
        });
        await user.save();
        console.log(`   📧 ${facultyData.email} | 🔑 ${facultyData.password} | 🆔 ${facultyData.profile.employeeId}`);
      }
    }

    console.log('✅ Sample faculty users seeded');

    // FIXED: Seed sample students with proper password handling
    const studentUsers = [
      {
        email: 'student1.cs@example.com',
        password: 'Student123@', // Can use both password OR face
        role: 'student',
        isWhitelisted: true,
        isActive: true,
        isPending: false,
        isVerified: true,
        profile: {
          fullName: 'Alice Johnson',
          rollNumber: 'CS2024001',
          branch: cseBranch._id,
          semester: 3
        },
        academicInfo: {
          year: 2,
          section: 'A',
          batch: '2024'
        },
        faceData: {
          isRegistered: true,
          registeredAt: new Date(),
          faceId: 'face_cs_001'
        }
      },
      {
        email: 'student2.it@example.com',
        role: 'student',
        isWhitelisted: true,
        isActive: true,
        isPending: false,
        isVerified: true,
        profile: {
          fullName: 'Bob Smith',
          rollNumber: 'IT2024001',
          branch: itBranch._id,
          semester: 5
        },
        academicInfo: {
          year: 3,
          section: 'B',
          batch: '2024'
        },
        faceData: {
          isRegistered: true,
          registeredAt: new Date(),
          faceId: 'face_it_001'
        }
      },
      // FIXED: Password-only student with proper password
      {
        email: 'student.password@example.com',
        password: 'Student123@', // Password only
        role: 'student',
        isWhitelisted: true,
        isActive: true,
        isPending: false,
        isVerified: true,
        profile: {
          fullName: 'Charlie Brown',
          rollNumber: 'CS2024002',
          branch: cseBranch._id,
          semester: 3
        },
        academicInfo: {
          year: 2,
          section: 'A',
          batch: '2024'
        }
        // NO faceData - password-only student
      }
    ];

    console.log('👨‍🎓 STUDENT CREDENTIALS:');
    for (const studentData of studentUsers) {
      const existingStudent = await User.findOne({ email: studentData.email });
      if (!existingStudent) {
        // Hash password if provided
        let userData = { ...studentData };
        if (studentData.password) {
          const hashedPassword = await bcrypt.hash(studentData.password, 12);
          userData.password = hashedPassword;
        }

        const user = new User(userData);
        await user.save();

        const loginType = studentData.password ? '🔑 Password Login' : '📸 Face Login';
        const passwordInfo = studentData.password ? ` | 🔑 ${studentData.password}` : '';
        console.log(`   📧 ${studentData.email} | 🆔 ${studentData.profile.rollNumber} | ${loginType}${passwordInfo}`);
      }
    }

    console.log('✅ Sample student users seeded');

    // Display sample account details
    console.log('\n📋 SEEDED SAMPLE ACCOUNTS:');
    console.log('================================');

    console.log('\n👨‍🏫 FACULTY USERS:');
    facultyUsers.forEach(faculty => {
      console.log(`   📧 ${faculty.email}`);
      console.log(`   🔑 ${faculty.password}`);
      console.log(`   👤 ${faculty.profile.fullName}`);
      console.log(`   🆔 ${faculty.profile.employeeId}`);
      console.log('   ---');
    });

    console.log('\n👨‍🎓 STUDENT USERS:');
    studentUsers.forEach(student => {
      const loginType = student.password ? '🔑 Password' : '📸 Face Recognition';
      console.log(`   📧 ${student.email}`);
      console.log(`   👤 ${student.profile.fullName}`);
      console.log(`   🆔 ${student.profile.rollNumber}`);
      console.log(`   🔐 Login: ${loginType}`);
      if (student.password) {
        console.log(`   🔑 Password: ${student.password}`);
      }
      console.log('   ---');
    });

    console.log('================================\n');

  } catch (error) {
    console.error('❌ Error seeding sample data:', error);
  }
};

// ==================== SERVER STARTUP ====================
const startServer = async () => {
  try {
    console.log('🚀 Starting Smart Attendance System Server...');
    console.log('📋 Initialization Steps:');
    console.log('   1. 🔌 Connect to MongoDB');
    console.log('   2. 🔌 Connect to Redis when required');
    console.log('   3. 👤 Seed admin user');
    console.log('   4. 📚 Seed sample data (development only)');
    console.log('   5. 🌐 Start HTTP server');
    console.log('='.repeat(50));

    // Step 1: Connect to database
    await connectDatabase();

    // Step 2: Require Redis before serving traffic when it is configured or in production.
    await connectRedis();

    // Step 3: Apply biometric retention policy before serving requests.
    const expiredDescriptors = await purgeExpiredFaceDescriptors();
    if (expiredDescriptors > 0) {
      console.info(`🧹 Deleted ${expiredDescriptors} expired face descriptor(s)`);
    }

    // Step 4: Seed admin user when its credentials are configured
    await seedAdmin();

    // Step 5: Seed sample data (development only)
    if (process.env.NODE_ENV === 'development') {
      // await seedSampleData();
      console.log('📝 Sample data seeding skipped');
    }

    // Step 6: Start server
    const PORT = process.env.PORT || 5001;
    const HOST = process.env.HOST || '0.0.0.0';

    const retentionInterval = setInterval(async () => {
      try {
        const deleted = await purgeExpiredFaceDescriptors();
        if (deleted > 0) {
          console.info(`🧹 Deleted ${deleted} expired face descriptor(s)`);
        }
      } catch (error) {
        console.error('❌ Face descriptor retention cleanup failed:', error);
      }
    }, 24 * 60 * 60 * 1000);
    retentionInterval.unref();

    const server = app.listen(PORT, HOST, () => {
      console.log('\n' + '='.repeat(50));
      console.log('🎉 Smart Attendance System Server Started');
      console.log('='.repeat(50));
      console.log(`✅ Server running on: http://${HOST}:${PORT}`);
      console.log(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`📊 Database: ${mongoose.connection.name}`);
      console.log(`🔗 Client URL: ${process.env.CLIENT_URL || 'http://localhost:3000'}`);
      console.log(`⏰ Started at: ${new Date().toLocaleString()}`);
      console.log('='.repeat(50));

      // Display available routes
      console.log('\n📋 Available API Routes:');
      console.log('   AUTHENTICATION');
      console.log('   POST    /api/auth/login        - User Login');
      console.log('   POST    /api/auth/register     - User Registration');
      console.log('   POST    /api/auth/logout       - User Logout');
      console.log('   POST    /api/auth/refresh-token - Refresh Token');
      console.log('   POST    /api/auth/check-face-registration - Check Face Registration');
      console.log('   POST    /api/auth/register-face - Register Face');
      console.log('   POST    /api/auth/check-login-type - Check User Login Type');

      console.log('\n   FACE RECOGNITION');
      console.log('   GET     /api/face/status       - Service Status');
      console.log('   POST    /api/face/detect       - Face Detection');
      console.log('   POST    /api/face/compare      - Face Comparison');
      console.log('   POST    /api/face/register     - Face Registration');
      console.log('   POST    /api/face/verify       - Face Verification');

      console.log('\n   ADMIN ROUTES');
      console.log('   GET     /api/admin/dashboard   - Dashboard Data');
      console.log('   GET     /api/admin/users       - User Management');
      console.log('   POST    /api/admin/users       - Add User');
      console.log('   GET     /api/admin/faculty-assignments - Faculty Assignments');
      console.log('   GET     /api/admin/attendance  - Attendance Reports');

      console.log('\n   FACULTY ROUTES');
      console.log('   GET     /api/faculty/subjects  - Faculty Subjects');
      console.log('   POST    /api/faculty/attendance - Mark Attendance');

      console.log('\n   STUDENT ROUTES');
      console.log('   GET     /api/student/attendance - View Attendance');
      console.log('   POST    /api/student/face-auth  - Face Authentication');

      console.log('\n   SYSTEM ROUTES');
      console.log('   GET     /api/health            - Health Check');
      console.log('   GET     /api/status            - API Status');
      console.log('='.repeat(50));

      // Display sample faculty and student logins
      console.log('\n🔐 SAMPLE FACULTY & STUDENT LOGINS:');
      console.log('==================');
      console.log('\n👨‍🏫 FACULTY:');
      console.log('   📧 Email: faculty.cs@example.com');
      console.log('   🔑 Password: Faculty123@');
      console.log('   📧 Email: faculty.it@example.com');
      console.log('   🔑 Password: Faculty123@');

      console.log('\n👨‍🎓 STUDENTS:');
      console.log('   📧 Email: student1.cs@example.com');
      console.log('   🔑 Password: Student123@ (Password or Face)');
      console.log('   ---');
      console.log('   📧 Email: student2.it@example.com');
      console.log('   🔐 Face Recognition Only');
      console.log('   ---');
      console.log('   📧 Email: student.password@example.com');
      console.log('   🔑 Password: Student123@ (Password Only)');
      console.log('==================\n');

      // Security notice
      console.log('🔒 Security Notice:');
      console.log('   • Configure administrator credentials using DEFAULT_ADMIN_EMAIL and DEFAULT_ADMIN_PASSWORD');
      console.log('   • Use strong passwords in production');
      console.log('   • Enable Redis for session storage in production');
      console.log('   • Configure proper CORS origins for your domain');
    });

    return server;
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

// ==================== GRACEFUL SHUTDOWN ====================
const setupGracefulShutdown = (server) => {
  let isShuttingDown = false;

  const shutdown = async (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log(`\n⚠️  Received ${signal}, shutting down gracefully...`);

    try {
      // Close HTTP server
      server.close(() => {
        console.log('✅ HTTP server closed');
      });

      // Close database connection
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close(false);
        console.log('✅ MongoDB connection closed');
      }
      await closeRedis();
      console.log('✅ Redis connection closed');

      console.log('🎯 Server shutdown completed');
      process.exit(0);

    } catch (error) {
      console.error('❌ Error during shutdown:', error);
      process.exit(1);
    }

    // Force close after 10 seconds
    setTimeout(() => {
      console.log('⏰ Shutdown timeout, forcing exit...');
      process.exit(1);
    }, 10000);
  };

  // Handle various shutdown signals
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // Handle uncaught exceptions
  process.on('uncaughtException', (error) => {
    console.error('🚨 Uncaught Exception:', error);
    process.exit(1);
  });

  process.on('unhandledRejection', (reason, promise) => {
    console.error('🚨 Unhandled Rejection at:', promise, 'reason:', reason);
    process.exit(1);
  });

  // Handle cleanup on normal exit
  process.on('exit', (code) => {
    console.log(`🔚 Process exiting with code: ${code}`);
  });
};

// ==================== START THE APPLICATION ====================
const main = async () => {
  try {
    const server = await startServer();
    setupGracefulShutdown(server);

    console.log('\n🔄 Server is running. Press Ctrl+C to stop.');
    console.log('📊 Monitor health at: http://localhost:5001/api/health');

  } catch (error) {
    console.error('💥 Application failed to start:', error);
    process.exit(1);
  }
};

// Start the application
if (require.main === module) {
  main().catch(error => {
    console.error('💥 Fatal error during startup:', error);
    process.exit(1);
  });
}

module.exports = { app, startServer };