const mongoose = require('mongoose');
require('dotenv').config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/smart-attendance';

const run = async () => {
  try {
    await mongoose.connect(MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true });
    console.log('Connected to MongoDB');

    const User = require('../models/User');

    const email = 'sangita@gmail.com';
    const role = 'faculty';

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      console.log('User already exists:', existing.email);
      process.exit(0);
    }

    const u = new User({
      email: email.toLowerCase(),
      role,
      isWhitelisted: true,
      isPending: true,
      profile: {
        fullName: 'Sangita Patel',
        employeeId: 'EMP123456',
        department: 'Computer Science',
        designation: 'Assistant Professor'
      }
    });

    await u.save();
    console.log('Whitelisted user created:', u.email);
    process.exit(0);
  } catch (err) {
    console.error('Error creating whitelisted user:', err);
    process.exit(1);
  }
};

run();