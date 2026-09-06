const DEFAULT_LOCAL_MONGO_URI = 'mongodb://127.0.0.1:27017/smart-attendance';

const normalizeMongoUri = (uri) => {
  if (!uri) {
    return DEFAULT_LOCAL_MONGO_URI;
  }

  return uri.replace('mongodb://localhost', 'mongodb://127.0.0.1');
};

const getMongoUri = (fallback = DEFAULT_LOCAL_MONGO_URI) => {
  if (process.env.NODE_ENV === 'test') {
    return normalizeMongoUri(process.env.MONGODB_TEST_URI || fallback);
  }
  return normalizeMongoUri(process.env.MONGODB_URI || process.env.MONGODB_LOCAL_URI || fallback);
};

module.exports = {
  DEFAULT_LOCAL_MONGO_URI,
  getMongoUri,
  normalizeMongoUri,
};