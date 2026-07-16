// server/controllers/faceController.js
const User = require('../models/User');

// Simple face recognition simulation without external dependencies
class FaceRecognition {
  constructor() {
    this.faceData = new Map();
    this.isActive = true;
    console.log('✅ Face recognition service initialized (simulation mode)');
  }

  async detectFaces(image) {
    // Simulate face detection
    return {
      faces: [
        {
          x: 100,
          y: 100,
          width: 200,
          height: 200,
          confidence: 0.95
        }
      ],
      count: 1,
      timestamp: new Date().toISOString()
    };
  }

  async compareFaces(image1, image2) {
    // Simulate face comparison
    const similarity = Math.random() * 0.3 + 0.7; // 0.7-1.0 similarity
    return {
      similarity: similarity,
      match: similarity > 0.8,
      threshold: 0.8,
      timestamp: new Date().toISOString()
    };
  }

  async registerFace(userId, image) {
    try {
      console.log(`📸 Registering face for user: ${userId}`);
      
      // Store face data (in production, this would be actual face embeddings)
      const faceId = `face_${userId}_${Date.now()}`;
      this.faceData.set(userId, {
        faceId: faceId,
        userId: userId,
        registeredAt: new Date(),
        embeddings: [Math.random(), Math.random(), Math.random()] // Simulated embeddings
      });

      // Update user model
      await User.findByIdAndUpdate(userId, {
        'faceData.isRegistered': true,
        'faceData.registeredAt': new Date(),
        'faceData.faceId': faceId,
        'faceData.lastUpdated': new Date()
      });

      return {
        success: true,
        faceId: faceId,
        userId: userId,
        registeredAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('❌ Face registration error:', error);
      throw error;
    }
  }

  async verifyFace(image) {
    // Simulate face verification against stored faces
    const randomUser = await User.findOne({ 
      'faceData.isRegistered': true,
      role: 'student'
    });

    if (!randomUser) {
      return {
        verified: false,
        confidence: 0,
        userId: null,
        message: 'No registered faces found for verification'
      };
    }

    const confidence = Math.random() * 0.3 + 0.7; // 0.7-1.0 confidence
    return {
      verified: confidence > 0.75,
      confidence: confidence,
      userId: randomUser._id.toString(),
      userEmail: randomUser.email,
      userName: randomUser.profile?.fullName,
      timestamp: new Date().toISOString()
    };
  }

  async getRegisteredFacesCount() {
    const count = await User.countDocuments({ 'faceData.isRegistered': true });
    return count;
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
      mode: 'simulation',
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
  try {
    const { image } = req.body;
    
    if (!image) {
      return res.status(400).json({
        success: false,
        message: 'Image data is required'
      });
    }

    console.log('🔍 Detecting faces in image...');
    const result = await faceRecognition.detectFaces(image);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('❌ Face detection failed:', error);
    res.status(500).json({
      success: false,
      message: 'Face detection failed',
      error: error.message
    });
  }
};

exports.compareFaces = async (req, res) => {
  try {
    const { image1, image2 } = req.body;
    
    if (!image1 || !image2) {
      return res.status(400).json({
        success: false,
        message: 'Both images are required for comparison'
      });
    }

    console.log('🔍 Comparing faces...');
    const result = await faceRecognition.compareFaces(image1, image2);
    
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
    const { userId, image } = req.body;
    
    if (!userId || !image) {
      return res.status(400).json({
        success: false,
        message: 'User ID and image are required'
      });
    }

    console.log(`📸 Registering face for user: ${userId}`);
    const result = await faceRecognition.registerFace(userId, image);
    
    res.json({
      success: true,
      message: 'Face registered successfully',
      data: result
    });
  } catch (error) {
    console.error('❌ Face registration failed:', error);
    res.status(500).json({
      success: false,
      message: 'Face registration failed',
      error: error.message
    });
  }
};

exports.verifyFace = async (req, res) => {
  try {
    const { image } = req.body;
    
    if (!image) {
      return res.status(400).json({
        success: false,
        message: 'Image is required for verification'
      });
    }

    console.log('🔍 Verifying face...');
    const result = await faceRecognition.verifyFace(image);
    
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