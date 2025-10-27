export const checkEnvironment = () => {
  const env = {
    apiUrl: process.env.REACT_APP_API_URL,
    faceApiUrl: process.env.REACT_APP_FACE_API_URL,
    version: process.env.REACT_APP_VERSION,
    nodeEnv: process.env.NODE_ENV
  };

  console.log('Environment Configuration:', env);

  // Validate critical environment variables
  if (!env.apiUrl) {
    console.error('❌ REACT_APP_API_URL is not defined in .env file');
    return false;
  }

  if (!env.faceApiUrl) {
    console.warn('⚠️ REACT_APP_FACE_API_URL is not defined, using API URL');
  }

  if (!env.version) {
    console.warn('⚠️ REACT_APP_VERSION is not defined');
  }

  return true;
};

export const getApiConfig = () => {
  return {
    apiUrl: process.env.REACT_APP_API_URL || 'http://localhost:5001',
    faceApiUrl: process.env.REACT_APP_FACE_API_URL || process.env.REACT_APP_API_URL || 'http://localhost:5001',
    version: process.env.REACT_APP_VERSION || '1.0.0'
  };
};