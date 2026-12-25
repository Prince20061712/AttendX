// server/controllers/faceController.js
const User = require('../models/User');
const FaceRecognitionService = require('../utils/faceRecognition');

class FaceRecognition {
  constructor() {
    this.isActive = true;
    console.log('✅ Face recognition service initialized (production Euclidean vector mode)');
  }

  async detectFaces() {
    throw new Error('Face detection is available only in the browser');
  }

  async compareFaces(input1, input2) {
    return FaceRecognitionService.compareFaces(input1, input2, {
      threshold: 0.6,
      algorithm: 'EUCLIDEAN'
    });
  }

  async registerFace(userId, descriptor) {
    try {
      if (!userId) throw new Error('Authenticated user ID is required');
      const validation = FaceRecognitionService.validateFaceData(descriptor);
      if (!validation.valid) throw new Error(validation.error);

      // Update user document
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }
      if (user.role !== 'student') throw new Error('Face registration is only available to students');

      const wasRegistered = user.faceRegistered;
      user.faceDescriptor = descriptor;
      user.faceRegistered = true;
      const registeredAt = new Date();
      user.faceRegistrationDate = registeredAt;
      user.faceConsent = {
        given: true,
        givenAt: registeredAt,
        withdrawnAt: undefined
      };
      if (wasRegistered) user.faceRegistrationCount = (user.faceRegistrationCount || 0) + 1;

      await user.save();

      return {
        success: true,
        userId: userId,
        descriptorLength: descriptor.length,
        registeredAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('❌ Face registration error:', error);
      throw error;
    }
  }

  async verifyFace(candidateInput, userId) {
    if (!userId) {
      throw new Error('User ID is required for face verification');
    }

    const candidateValidation = FaceRecognitionService.validateFaceData(candidateInput);
    if (!candidateValidation.valid) throw new Error(candidateValidation.error);

    const targetUser = await User.findById(userId).select('+faceDescriptor');
    if (!targetUser) {
      return {
        verified: false,
        confidence: 0,
        userId: null,
        message: 'No registered face found for verification'
      };
    }

    const storedDescriptor = targetUser.faceDescriptor;
    if (!storedDescriptor || storedDescriptor.length === 0) {
      return {
        verified: false,
        confidence: 0,
        userId: targetUser._id.toString(),
        message: 'User has no stored facial biometric template'
      };
    }

    const comparison = await FaceRecognitionService.compareFaces(candidateInput, storedDescriptor, {
      threshold: 0.6,
      algorithm: 'EUCLIDEAN'
    });

    return {
      verified: comparison.match,
      confidence: comparison.confidence,
      similarity: comparison.similarity,
      distance: comparison.distance,
      threshold: comparison.threshold,
      userId: targetUser._id.toString(),
      userEmail: targetUser.email,
      userName: targetUser.profile?.fullName,
      timestamp: new Date().toISOString()
    };
  }

  async getRegisteredFacesCount() {
    return await User.countDocuments({ faceRegistered: true });
  }
}

const faceRecognition = new FaceRecognition();

exports.getServiceStatus = async (req, res) => {
  try {
    const registeredFaces = await faceRecognition.getRegisteredFacesCount();
    
    res.json({
      success: true,
      message: 'Face recognition service is running',
      status: 'active',
      mode: 'client-inference',
      registeredFaces: registeredFaces,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Face recognition service error',
      error: error.message
    });
  }
};

exports.detectFaces = async (req, res) => {
  res.status(501).json({
    success: false,
    code: 'CLIENT_SIDE_FACE_DETECTION',
    message: 'Face detection is performed in the browser; this endpoint does not process images.'
  });
};

exports.compareFaces = async (req, res) => {
  try {
    const input1 = req.body.descriptor1;
    const input2 = req.body.descriptor2;
    
    if (!input1 || !input2) {
      return res.status(400).json({
        success: false,
        message: 'Both face inputs are required for comparison'
      });
    }

    const validation1 = FaceRecognitionService.validateFaceData(input1);
    const validation2 = FaceRecognitionService.validateFaceData(input2);
    if (!validation1.valid || !validation2.valid) {
      return res.status(400).json({
        success: false,
        message: validation1.error || validation2.error
      });
    }

    console.log('🔍 Comparing faces with Euclidean distance...');
    const result = await faceRecognition.compareFaces(input1, input2);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('❌ Face comparison failed:', error);
    res.status(500).json({
      success: false,
      message: 'Face comparison failed',
      error: error.message
    });
  }
};

exports.registerFace = async (req, res) => {
  try {
    const userId = req.user?._id;
    const faceInput = req.body.faceData;
    const livenessVerified = req.body.livenessVerified;
    const consentVerified = req.body.consentVerified;
    
    if (!userId || !faceInput) {
      return res.status(400).json({
        success: false,
        message: 'Authenticated student and face descriptor are required'
      });
    }
    if (livenessVerified !== true) {
      return res.status(400).json({
        success: false,
        code: 'LIVENESS_VERIFICATION_REQUIRED',
        message: 'Complete the live face challenge before registering your face.'
      });
    }
    if (consentVerified !== true) {
      return res.status(400).json({
        success: false,
        code: 'BIOMETRIC_CONSENT_REQUIRED',
        message: 'Explicit consent is required before registering a facial biometric descriptor.'
      });
    }
    const validation = FaceRecognitionService.validateFaceData(faceInput);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    console.log(`📸 Registering face for user: ${userId}`);
    const result = await faceRecognition.registerFace(userId, faceInput);
    
    res.json({
      success: true,
      message: 'Face registered successfully',
      data: result
    });
  } catch (error) {
    console.error('❌ Face registration failed:', error);
    const statusCode = error.message === 'User not found'
      ? 404
      : error.message === 'Face registration is only available to students'
        ? 403
        : 500;
    res.status(statusCode).json({
      success: false,
      message: 'Face registration failed',
      error: error.message
    });
  }
};

exports.verifyFace = async (req, res) => {
  try {
    const faceInput = req.body.faceData;
    const userId = req.user?._id;
    const livenessVerified = req.body.livenessVerified;
    
    if (!faceInput) {
      return res.status(400).json({
        success: false,
        message: 'Face data is required for verification'
      });
    }
    if (livenessVerified !== true) {
      return res.status(400).json({
        success: false,
        code: 'LIVENESS_VERIFICATION_REQUIRED',
        message: 'Complete the live face challenge before face verification.'
      });
    }
    const validation = FaceRecognitionService.validateFaceData(faceInput);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.error
      });
    }

    console.log('🔍 Verifying face with Euclidean vector matching...');
    const result = await faceRecognition.verifyFace(faceInput, userId);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('❌ Face verification failed:', error);
    res.status(500).json({
      success: false,
      message: 'Face verification failed',
      error: error.message
    });
  }
};