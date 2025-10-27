const mongoose = require('mongoose');
require('dotenv').config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/smart-attendance';

const run = async () => {
  try {
    await mongoose.connect(MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true });
    const User = require('../models/User');

    const user = await User.findOne({ email: 'sangita@gmail.com' }).lean();
    console.log('User found:', user ? JSON.stringify(user, null, 2) : 'not found');
    process.exit(0);
  } catch (err) {
    console.error('Error inspecting user:', err);
    process.exit(1);
  }
};

run();