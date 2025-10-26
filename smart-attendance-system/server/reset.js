const mongoose = require('mongoose');
require('dotenv').config();

async function resetDB() {
  try {
    // Use your existing database connection string
    const dbURI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/attendance-system';
    
    console.log('🔗 Connecting to:', dbURI);
    await mongoose.connect(dbURI);
    console.log('✅ Connected to MongoDB');
    
    // Import models
    const User = require('./models/User');
    
    // Reset users except system admin
    const result = await User.deleteMany({
      $and: [
        { role: { $ne: 'admin' } },
        { isSystemAdmin: { $ne: true } }
      ]
    });
    console.log(`🗑️ Deleted ${result.deletedCount} users (preserved system admin)`);
    
    console.log('✅ Database reset complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.log('\n💡 Solution: Make sure MongoDB is running:');
    console.log('1. brew services start mongodb-community');
    console.log('2. Or: mongod --dbpath /usr/local/var/mongodb');
    process.exit(1);
  }
}

resetDB();