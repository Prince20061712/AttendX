const { verifyFace } = require('../utils/faceRecognition');

const faceAuth = async (req, res, next) => {
  try {
    const { faceImage } = req.body;
    
    if (!faceImage) {
      return res.status(400).json({
        success: false,
        message: 'Face image is required'
      });
    }
    
    const verification = await verifyFace(faceImage, req.userId);
    
    if (!verification.success) {
      return res.status(401).json({
        success: false,
        message: 'Face authentication failed'
      });
    }
    
    next();
  } catch (error) {
    console.error('Face auth middleware error:', error);
    res.status(500).json({
      success: false,
      message: 'Error during face authentication'
    });
  }
};

module.exports = faceAuth;