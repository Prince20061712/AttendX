const mongoose = require('mongoose');
require('dotenv').config();
const { getMongoUri } = require('../utils/mongoUri');

async function resetDB(options = { dryRun: false, force: false }) {
  try {
    // Use your existing database connection string
    const dbURI = getMongoUri('mongodb://127.0.0.1:27017/attendance-system');

    console.log('🔗 Connecting to:', dbURI);
    await mongoose.connect(dbURI);
    console.log('✅ Connected to MongoDB');

    // Import models
    const User = require('../models/User');

    // Query to delete non-system-admin users
    const query = {
      $and: [
        { role: { $ne: 'admin' } },
        { isSystemAdmin: { $ne: true } }
      ]
    };

    const count = await User.countDocuments(query);

    if (options.dryRun) {
      console.log(`🧾 Dry run: ${count} user(s) would be deleted (system admin preserved).`);
      process.exit(0);
    }

    if (!options.force) {
      // ask for confirmation
      const readline = require('readline');
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

      const answer = await new Promise((resolve) => {
        rl.question(`⚠️  This will DELETE ${count} user(s). Type 'YES' to proceed: `, (ans) => {
          rl.close();
          resolve(ans.trim());
        });
      });

      if (answer !== 'YES') {
        console.log('❌ Aborted by user. No changes made.');
        process.exit(0);
      }
    }

    const result = await User.deleteMany(query);
    console.log(`🗑️ Deleted ${result.deletedCount} users (preserved system admin)`);

    console.log('✅ Database reset complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.log('\n💡 Solution: Make sure MongoDB is running:');
    console.log('1. brew services start mongodb-community');
    console.log('2. Or: mongod --dbpath /usr/local/var/mongodb');
    console.log('3. Or set MONGODB_URI to your Atlas connection string');
    process.exit(1);
  }
}

// Parse CLI args --dry-run and --force
const args = process.argv.slice(2);
const options = {
  dryRun: args.includes('--dry-run') || args.includes('-n'),
  force: args.includes('--force') || args.includes('-f')
};

resetDB(options);