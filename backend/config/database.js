const mongoose = require('mongoose');
const { getMongoUri } = require('../utils/mongoUri');

const connectDB = async () => {
  try {
    let conn;
    try {
      conn = await mongoose.connect(getMongoUri(), {
        useNewUrlParser: true,
        useUnifiedTopology: true,
        serverSelectionTimeoutMS: 5000,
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
    
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    
    // Handle connection events
    mongoose.connection.on('error', (err) => {
      console.error('MongoDB connection error:', err);
    });
    
    mongoose.connection.on('disconnected', () => {
      console.log('MongoDB disconnected');
    });
    
    // Handle app termination
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      console.log('MongoDB connection closed through app termination');
      process.exit(0);
    });
  } catch (error) {
    console.error('Error connecting to MongoDB:', error.message);
    process.exit(1);
  }
};

module.exports = connectDB;