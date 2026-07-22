const QRVerificationService = require('../services/qrVerificationService');

exports.verifyQR = async (req, res, next) => {
  try {
    const { token } = req.body;
    
    // Support both _id and id depending on how req.user is structured in the auth middleware
    const studentId = req.user._id || req.user.id; 

    if (!token) {
      return res.status(400).json({
        valid: false,
        code: 'INVALID_TOKEN',
        message: 'No QR token provided in the request body.'
      });
    }

    const result = await QRVerificationService.verifyQR(token, studentId);
    
    // We return a 200 OK regardless of success/failure, as the client handles the specific code
    // Some implementations prefer 400/403, but 200 is acceptable for business validation responses.
    const statusCode = result.valid ? 200 : 400; // Let's use 400 for failures to be standard RESTful

    return res.status(statusCode).json(result);
  } catch (error) {
    console.error('Error in verifyQR controller:', error);
    return res.status(500).json({
      valid: false,
      code: 'INTERNAL_ERROR',
      message: 'An internal server error occurred.'
    });
  }
};
