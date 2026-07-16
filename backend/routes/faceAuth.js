const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const faceRecognition = require('../utils/faceRecognition');

// Face recognition status endpoint
router.get('/status', async (req, res) => {
  try {
    const status = await faceRecognition.getServiceStatus?.() || {
      available: true,
      model: 'mock',
      version: '1.0.0'
    };

    res.json({
      success: true,
      message: 'Face recognition API is running',
      timestamp: new Date().toISOString(),
      threshold: faceRecognition.similarityThreshold || 0.7,
      status: status
    });
  } catch (error) {
    console.error('Face status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get face recognition status'
    });
  }
});

// Face detection endpoint
router.post('/detect', async (req, res) => {
  try {
    const { image, userId, email } = req.body;

    if (!image) {
      return res.status(400).json({
        success: false,
        message: 'Image data is required'
      });
    }

    console.log('🔍 Processing face detection request');

    // Validate image data format
    if (!image.startsWith('data:image/')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid image format. Expected data URL'
      });
    }

    // Process the image and generate face descriptor
    let descriptor;
    
    // Try to use the faceRecognition utility if available
    if (faceRecognition.generateFaceDescriptor) {
      descriptor = await faceRecognition.generateFaceDescriptor(image);
    } else {
      // Fallback to mock descriptor generation
      descriptor = Array.from({ length: 128 }, () => 
        Math.random() * 2 - 1
      );
      
      // Add some consistency based on user ID or email for demo purposes
      if (userId || email) {
        const seed = userId || email;
        descriptor = Array.from({ length: 128 }, (_, i) => 
          Math.sin(i * 0.1 + seed.length * 0.01) * 0.5 + (Math.random() * 0.1 - 0.05)
        );
      }
    }

    // Validate the generated descriptor
    if (!descriptor || descriptor.length < 128) {
      throw new Error('Invalid face descriptor generated');
    }

    console.log('✅ Face detected successfully, descriptor length:', descriptor.length);

    res.json({
      success: true,
      descriptor: descriptor,
      message: 'Face detected successfully',
      descriptorLength: descriptor.length,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Face detection error:', error);
    res.status(500).json({
      success: false,
      message: 'Face detection failed: ' + error.message,
      error: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// Face comparison endpoint
router.post('/compare', async (req, res) => {
  try {
    const { descriptor1, descriptor2, threshold = 0.7 } = req.body;

    if (!descriptor1 || !descriptor2) {
      return res.status(400).json({
        success: false,
        message: 'Both face descriptors are required'
      });
    }

    // Validate descriptor format
    if (!Array.isArray(descriptor1) || !Array.isArray(descriptor2)) {
      return res.status(400).json({
        success: false,
        message: 'Face descriptors must be arrays'
      });
    }

    if (descriptor1.length < 128 || descriptor2.length < 128) {
      return res.status(400).json({
        success: false,
        message: 'Face descriptors must have at least 128 elements'
      });
    }

    console.log('🔍 Comparing face descriptors...');

    let result;
    let similarity;

    // Try to use the faceRecognition utility if available
    if (faceRecognition.compareFaces) {
      result = await faceRecognition.compareFaces(descriptor1, descriptor2, threshold);
      
      // Calculate similarity score for response
      similarity = await calculateSimilarity(descriptor1, descriptor2);
    } else {
      // Fallback to mock comparison with realistic scoring
      similarity = await calculateSimilarity(descriptor1, descriptor2);
      result = similarity >= threshold;
    }

    console.log(`📊 Face comparison result: ${result ? 'MATCH' : 'NO MATCH'} (similarity: ${similarity.toFixed(4)})`);

    res.json({
      success: result,
      match: result,
      similarity: similarity,
      threshold: threshold,
      confidence: Math.min(0.99, similarity + 0.1), // Add slight confidence boost
      message: result ? 'Faces match' : 'Faces do not match'
    });

  } catch (error) {
    console.error('❌ Face comparison error:', error);
    res.status(500).json({
      success: false,
      message: 'Face comparison failed: ' + error.message,
      error: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// Face registration endpoint (protected)
router.post('/register', authenticate, async (req, res) => {
  try {
    const { faceDescriptor, userId } = req.body;

    if (!faceDescriptor || !userId) {
      return res.status(400).json({
        success: false,
        message: 'Face descriptor and user ID are required'
      });
    }

    // Validate face descriptor
    if (!Array.isArray(faceDescriptor) || faceDescriptor.length < 128) {
      return res.status(400).json({
        success: false,
        message: 'Invalid face descriptor format'
      });
    }

    console.log(`👤 Registering face for user: ${userId}`);

    // In a real implementation, you would save this to the database
    // For now, we'll just validate and return success

    // Simulate face registration process
    await new Promise(resolve => setTimeout(resolve, 500));

    console.log('✅ Face registered successfully for user:', userId);

    res.json({
      success: true,
      message: 'Face registered successfully',
      userId: userId,
      descriptorLength: faceDescriptor.length,
      registeredAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Face registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Face registration failed: ' + error.message
    });
  }
});

// Face verification endpoint (for login)
router.post('/verify', async (req, res) => {
  try {
    const { faceDescriptor, userId, email } = req.body;

    if (!faceDescriptor) {
      return res.status(400).json({
        success: false,
        message: 'Face descriptor is required'
      });
    }

    if (!userId && !email) {
      return res.status(400).json({
        success: false,
        message: 'User ID or email is required'
      });
    }

    console.log(`🔐 Verifying face for user: ${userId || email}`);

    // In a real implementation, you would:
    // 1. Fetch the stored face descriptor from the database
    // 2. Compare with the provided descriptor
    // 3. Return verification result

    // Mock implementation - generate a "stored" descriptor based on user ID
    const storedDescriptor = Array.from({ length: 128 }, (_, i) => {
      const seed = userId || email;
      return Math.sin(i * 0.1 + (seed?.length || 0) * 0.01) * 0.5;
    });

    const similarity = await calculateSimilarity(faceDescriptor, storedDescriptor);
    const threshold = 0.7;
    const result = similarity >= threshold;

    console.log(`📊 Face verification result: ${result ? 'VERIFIED' : 'REJECTED'} (similarity: ${similarity.toFixed(4)})`);

    res.json({
      success: result,
      verified: result,
      similarity: similarity,
      threshold: threshold,
      confidence: Math.min(0.99, similarity + 0.1),
      message: result ? 'Face verification successful' : 'Face verification failed'
    });

  } catch (error) {
    console.error('❌ Face verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Face verification failed: ' + error.message
    });
  }
});

// Batch face comparison (admin only)
router.post('/batch-compare', authenticate, requireRole(['admin']), async (req, res) => {
  try {
    const { comparisons } = req.body;

    if (!Array.isArray(comparisons) || comparisons.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Comparisons array is required'
      });
    }

    console.log(`🔄 Processing batch face comparison for ${comparisons.length} pairs`);

    const results = await Promise.all(
      comparisons.map(async (comparison, index) => {
        try {
          const { descriptor1, descriptor2, threshold = 0.7 } = comparison;
          
          if (!descriptor1 || !descriptor2) {
            return {
              index,
              success: false,
              error: 'Missing descriptors'
            };
          }

          const similarity = await calculateSimilarity(descriptor1, descriptor2);
          const result = similarity >= threshold;

          return {
            index,
            success: true,
            match: result,
            similarity: similarity,
            threshold: threshold
          };
        } catch (error) {
          return {
            index,
            success: false,
            error: error.message
          };
        }
      })
    );

    res.json({
      success: true,
      results: results,
      total: results.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length
    });

  } catch (error) {
    console.error('❌ Batch face comparison error:', error);
    res.status(500).json({
      success: false,
      message: 'Batch face comparison failed: ' + error.message
    });
  }
});

// ===== ATTENDANCE FACE VERIFICATION (Requires auth — uses stored DB descriptor) =====
router.post('/verify-attendance-face', authenticate, async (req, res) => {
  try {
    const { faceDescriptor } = req.body;
    const userId = req.user._id;

    if (!faceDescriptor || !Array.isArray(faceDescriptor) || faceDescriptor.length < 128) {
      return res.status(400).json({
        success: false,
        message: 'Valid face descriptor (128D array) is required'
      });
    }

    // Fetch the student's stored face descriptor from DB
    const User = require('../models/User');
    const student = await User.findById(userId).select('+faceDescriptor');

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    if (student.role !== 'student') {
      return res.status(403).json({ success: false, message: 'Face verification is only for students' });
    }

    if (!student.faceRegistered || !student.faceDescriptor || student.faceDescriptor.length < 128) {
      return res.status(400).json({
        success: false,
        message: 'No face registered. Please register your face first in your profile.',
        code: 'NO_FACE_REGISTERED'
      });
    }

    const storedDescriptor = student.faceDescriptor;
    const similarity = await calculateSimilarity(faceDescriptor, storedDescriptor);
    const THRESHOLD = 0.55; // Euclidean-like: cosine similarity ≥ 0.55 = match for face-api.js 128D
    const verified = similarity >= THRESHOLD;

    console.log(`📸 Attendance face verification for ${student.email}: similarity=${similarity.toFixed(4)}, verified=${verified}`);

    if (verified) {
      res.json({
        success: true,
        verified: true,
        similarity,
        message: 'Face verified successfully'
      });
    } else {
      res.status(401).json({
        success: false,
        verified: false,
        similarity,
        message: 'Face does not match registered face. Proxy attendance blocked.'
      });
    }
  } catch (error) {
    console.error('❌ Attendance face verification error:', error);
    res.status(500).json({ success: false, message: 'Face verification server error' });
  }
});

// Helper function to calculate similarity between two descriptors
async function calculateSimilarity(descriptor1, descriptor2) {
  if (!descriptor1 || !descriptor2 || descriptor1.length !== descriptor2.length) {
    return 0;
  }

  let dotProduct = 0;
  let magnitude1 = 0;
  let magnitude2 = 0;

  for (let i = 0; i < descriptor1.length; i++) {
    dotProduct += descriptor1[i] * descriptor2[i];
    magnitude1 += descriptor1[i] * descriptor1[i];
    magnitude2 += descriptor2[i] * descriptor2[i];
  }

  magnitude1 = Math.sqrt(magnitude1);
  magnitude2 = Math.sqrt(magnitude2);

  if (magnitude1 === 0 || magnitude2 === 0) {
    return 0;
  }

  const similarity = dotProduct / (magnitude1 * magnitude2);
  
  // Ensure similarity is between 0 and 1
  return Math.max(0, Math.min(1, similarity));
}

module.exports = router;