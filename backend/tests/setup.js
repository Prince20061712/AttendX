const mongoose = require('mongoose');

let mongoServer;

beforeAll(async () => {
  let uri = process.env.MONGODB_TEST_URI;

  if (!uri) {
    try {
      // Check if local mongod is actively running
      const testConn = await mongoose.createConnection('mongodb://127.0.0.1:27017/smart-attendance-test', {
        serverSelectionTimeoutMS: 1500
      }).asPromise();
      await testConn.close();
      uri = 'mongodb://127.0.0.1:27017/smart-attendance-test';
    } catch (e) {
      // Fallback to in-memory server
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongoServer = await MongoMemoryServer.create();
      uri = mongoServer.getUri();
    }
  }

  process.env.MONGODB_TEST_URI = uri;
  process.env.MONGODB_URI = uri;
  process.env.MONGODB_LOCAL_URI = uri;
  
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  await mongoose.connect(uri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });
}, 30000);

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);
