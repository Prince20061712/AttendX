require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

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
    let seedAdminFunction;
    try {
      seedAdminFunction = require('./seedAdmin');
    } catch (importError) {
      console.log('⚠️  seedAdmin.js not found, using default admin credentials');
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
    
    await seedAdminFunction();
    console.log('✅ Admin user seeded/verified');
    
  } catch (error) {
    console.error('❌ Error during admin seeding:', error);
    console.log('⚠️  Continuing server startup without admin seeding...');
  }
};

// ==================== ROUTES ====================
// Import route modules
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const facultyRoutes = require('./routes/faculty');
const studentRoutes = require('./routes/student');

// Main routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/faculty', facultyRoutes);
app.use('/api/student', studentRoutes);

// DEVELOPMENT BYPASS ROUTES - REMOVE IN PRODUCTION
const bypassRoutes = require('./routes/bypass');
app.use('/api/auth', bypassRoutes);
console.log('✅ Bypass routes loaded (DEVELOPMENT ONLY)');

// Bypass page route
app.get('/bypass', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'bypass.html'));
});

// Health check route
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Root route
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Smart Attendance System API',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// ==================== SERVER STARTUP ====================
const startServer = async () => {
  try {
    // Connect to database
    await connectDatabase();
    
    // Seed admin user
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
      console.log(`🔗 Access URL: http://localhost:${PORT}`);
      console.log('='.repeat(50));
      
      // Display available routes
      console.log('\n📋 Available Routes:');
      console.log('   GET     /                 - API Information');
      console.log('   GET     /api/health       - Health Check');
      console.log('   POST    /api/auth/login   - User Login');
      console.log('   POST    /api/auth/register - User Registration');
      console.log('   [WEB]   /bypass           - Development Bypass Page');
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

module.exports = app;