// Global error handling middleware
exports.errorHandler = (err, req, res, next) => {
  console.error('Error:', err);

  const errorResponse = {
    success: false,
    timestamp: new Date().toISOString(),
    error: {
      code: err.name || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'Internal server error',
      details: []
    }
  };

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    errorResponse.error.code = 'VALIDATION_FAILED';
    errorResponse.error.message = 'Validation failed';
    errorResponse.error.details = Object.values(err.errors).map(error => ({
      field: error.path,
      issue: error.message
    }));
    return res.status(400).json(errorResponse);
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    errorResponse.error.code = 'DUPLICATE_KEY_ERROR';
    errorResponse.error.message = `${field} already exists`;
    return res.status(400).json(errorResponse);
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    errorResponse.error.code = 'INVALID_TOKEN';
    errorResponse.error.message = 'Invalid token';
    return res.status(401).json(errorResponse);
  }

  if (err.name === 'TokenExpiredError') {
    errorResponse.error.code = 'TOKEN_EXPIRED';
    errorResponse.error.message = 'Token expired';
    return res.status(401).json(errorResponse);
  }

  // Default error
  res.status(err.status || 500).json(errorResponse);
};