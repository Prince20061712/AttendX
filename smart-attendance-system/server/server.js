require('dotenv').config();

const mongoose = require('mongoose');

// Import the app from app.js
const app = require('./app');

// ==================== DATABASE CONNECTION ====================
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/smart-attendance';

const connectDatabase = async () => {
  try {
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    
    console.log('✅ Connected to MongoDB');
    console.log(`📊 Database: ${mongoose.connection.name}`);
    
    return mongoose.connection;
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
  }
};

// ==================== ADMIN SEEDING ====================
const seedAdmin = async () => {
  try {
    // Try to import the seedAdmin function
    let seedAdminFunction;
    try {
      seedAdminFunction = require('./seedAdmin');
    } catch (importError) {
      console.log('⚠️  seedAdmin.js not found, using default admin credentials');
      // Create a simple admin seeding function
      const User = require('./models/User');
      const bcrypt = require('bcryptjs');
      
      seedAdminFunction = async () => {
        const adminEmail = 'princegupta09372@gmail.com';
        const adminPassword = 'Admin123@';
        
        const existingAdmin = await User.findOne({ email: adminEmail, role: 'admin' });
        
        if (existingAdmin) {
          console.log('✅ Admin user already exists');
          return existingAdmin;
        } else {
          const hashedPassword = await bcrypt.hash(adminPassword, 12);
          const adminUser = new User({
            email: adminEmail,
            password: hashedPassword,
            role: 'admin',
            isSystemAdmin: true,
            isWhitelisted: true,
            isActive: true,
            profile: {
              fullName: 'System Administrator',
              employeeId: 'SYS-ADMIN-001'
            }
          });
          
          await adminUser.save();
          console.log('✅ Default admin user created');
          return adminUser;
        }
      };
    }
    
    const result = await seedAdminFunction();
    console.log('✅ Admin user seeded/verified');

    // If the seed module also exports a sample users seeder, run it
    try {
      if (seedAdminFunction && typeof seedAdminFunction.seedSampleUsers === 'function') {
        await seedAdminFunction.seedSampleUsers();
        console.log('✅ Sample faculty/student seeded');
      }
    } catch (innerErr) {
      console.warn('⚠️ Failed to seed sample users:', innerErr.message || innerErr);
    }
    
  } catch (error) {
    console.error('❌ Error during admin seeding:', error);
    // Don't exit the process - continue with server startup
    console.log('⚠️  Continuing server startup without admin seeding...');
  }
};

// ==================== SERVER STARTUP ====================
const startServer = async () => {
  try {
    // Connect to database
    await connectDatabase();
    
    // Seed admin user (with error handling)
    await seedAdmin();
    
    // Start server
    const PORT = process.env.PORT || 5001;
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log('\n' + '='.repeat(50));
      console.log('🚀 Smart Attendance System Server Started');
      console.log('='.repeat(50));
      console.log(`✅ Server running on port: ${PORT}`);
      console.log(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`📊 Database: ${mongoose.connection.name}`);
      console.log(`🔗 Client URL: ${process.env.CLIENT_URL || 'http://localhost:3000'}`);
      console.log('='.repeat(50));
      
      // Display available routes
      console.log('\n📋 Available Routes:');
      console.log('   GET     /                 - API Information');
      console.log('   GET     /api/health       - Health Check');
      console.log('   GET     /api/status       - API Status');
      console.log('   POST    /api/auth/login   - User Login');
      console.log('   POST    /api/auth/register - User Registration');
      console.log('   [ADMIN] /api/admin/*      - Admin Endpoints');
      console.log('   [FACULTY] /api/faculty/*  - Faculty Endpoints');
      console.log('   [STUDENT] /api/student/*  - Student Endpoints');
      console.log('='.repeat(50));
    });

    return server;
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

// ==================== GRACEFUL SHUTDOWN ====================
const setupGracefulShutdown = (server) => {
  const shutdown = async () => {
    console.log('\n⚠️  Shutting down server gracefully...');
    
    server.close(() => {
      console.log('✅ HTTP server closed');
      mongoose.connection.close(false, () => {
        console.log('✅ MongoDB connection closed');
        process.exit(0);
      });
    });

    // Force close after 10 seconds
    setTimeout(() => {
      console.log('❌ Forcing shutdown...');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  // Handle uncaught exceptions
  process.on('uncaughtException', (error) => {
    console.error('🚨 Uncaught Exception:', error);
    process.exit(1);
  });

  process.on('unhandledRejection', (reason, promise) => {
    console.error('🚨 Unhandled Rejection at:', promise, 'reason:', reason);
    process.exit(1);
  });
};

// ==================== START THE APPLICATION ====================
const main = async () => {
  try {
    const server = await startServer();
    setupGracefulShutdown(server);
    
    // Keep the server running
    console.log('\n🔄 Server is running. Press Ctrl+C to stop.');
    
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

