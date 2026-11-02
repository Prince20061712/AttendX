// Comprehensive face recognition service with enhanced features
class FaceRecognitionService {
  constructor() {
    this.thresholds = {
      STRICT: 0.8,
      STANDARD: 0.7,
      LENIENT: 0.6,
      DEVELOPMENT: 0.5
    };
    
    this.faceQuality = {
      HIGH: { minDescriptorLength: 128, maxDistance: 0.4 },
      MEDIUM: { minDescriptorLength: 64, maxDistance: 0.6 },
      LOW: { minDescriptorLength: 32, maxDistance: 0.8 }
    };
  }

  // Extract face descriptors from image data
  static async extractFaceDescriptor(imageData, options = {}) {
    try {
      const {
        quality = 'HIGH',
        enableLogging = true,
        maxAttempts = 3
      } = options;

      if (enableLogging) {
        console.log('🎭 Extracting face descriptor...', {
          quality,
          dataType: typeof imageData,
          dataLength: imageData?.length || 'unknown'
        });
      }

      // TODO: Integrate with actual face recognition libraries:
      // - FaceAPI.js (TensorFlow.js)
      // - OpenCV.js
      // - Cloud services (AWS Rekognition, Azure Face API, Google Vision)
      
      // For now, return mock descriptor with quality-based variation
      const descriptor = this.generateMockDescriptor(quality);
      
      if (enableLogging) {
        console.log('✅ Face descriptor extracted:', {
          dimensions: descriptor.length,
          quality
        });
      }

      return descriptor;
    } catch (error) {
      console.error('❌ Face descriptor extraction error:', error);
      throw new Error(`Failed to extract face descriptor: ${error.message}`);
    }
  }

  // Process face data and extract descriptor with enhanced options
  static async processFaceData(faceData, options = {}) {
    try {
      const {
        validateInput = true,
        normalize = true,
        qualityCheck = true,
        enableLogging = true
      } = options;

      if (enableLogging) {
        console.log('🔍 Processing face data...');
      }

      // Validate input data
      if (validateInput) {
        const validation = this.validateFaceData(faceData);
        if (!validation.valid) {
          throw new Error(`Invalid face data: ${validation.error}`);
        }
      }

      // Extract descriptor
      const descriptor = await this.extractFaceDescriptor(faceData, options);
      
      // Normalize descriptor if requested
      const processedDescriptor = normalize ? this.normalizeDescriptor(descriptor) : descriptor;

      // Quality check
      if (qualityCheck) {
        const quality = this.assessDescriptorQuality(processedDescriptor);
        if (quality === 'POOR') {
          console.warn('⚠️ Low quality face descriptor detected');
        }
      }

      return {
        success: true,
        descriptor: processedDescriptor,
        dimensions: processedDescriptor.length,
        quality: this.assessDescriptorQuality(processedDescriptor),
        message: 'Face processed successfully'
      };
    } catch (error) {
      console.error('❌ Face processing error:', error);
      return {
        success: false,
        descriptor: null,
        message: `Failed to process face data: ${error.message}`,
        error: error.message
      };
    }
  }

  // Compare two face descriptors with enhanced analysis
  static async compareFaces(descriptor1, descriptor2, options = {}) {
    try {
      const {
        threshold = 0.6,
        algorithm = 'EUCLIDEAN',
        enableLogging = true,
        returnDetailedAnalysis = false
      } = options;

      if (enableLogging) {
        console.log('🔍 Comparing faces...', {
          algorithm,
          threshold,
          descriptor1Length: descriptor1?.length,
          descriptor2Length: descriptor2?.length
        });
      }

      // Validate descriptors
      const validation1 = this.validateFaceData(descriptor1);
      const validation2 = this.validateFaceData(descriptor2);
      
      if (!validation1.valid || !validation2.valid) {
        throw new Error('Invalid face descriptors provided');
      }

      let similarity, distance;
      
      // Use different similarity algorithms
      switch (algorithm.toUpperCase()) {
        case 'COSINE':
          similarity = this.calculateCosineSimilarity(descriptor1, descriptor2);
          distance = 1 - similarity;
          break;
        case 'MANHATTAN':
          distance = this.calculateManhattanDistance(descriptor1, descriptor2);
          similarity = 1 / (1 + distance);
          break;
        case 'EUCLIDEAN':
        default:
          distance = this.calculateDistance(descriptor1, descriptor2);
          similarity = this.convertDistanceToSimilarity(distance, descriptor1.length);
          break;
      }

      const confidence = similarity;
      const isMatch = confidence >= threshold;

      const result = {
        match: isMatch,
        similarity: Math.round(similarity * 100) / 100,
        confidence: Math.round(confidence * 100) / 100,
        distance: Math.round(distance * 100) / 100,
        threshold: threshold,
        algorithm: algorithm,
        success: true
      };

      // Add detailed analysis if requested
      if (returnDetailedAnalysis) {
        result.analysis = this.analyzeComparison(descriptor1, descriptor2, similarity, threshold);
      }

      if (enableLogging) {
        console.log('✅ Face comparison completed:', {
          match: result.match,
          similarity: result.similarity,
          confidence: result.confidence
        });
      }

      return result;
    } catch (error) {
      console.error('❌ Face comparison error:', error);
      return {
        success: false,
        match: false,
        similarity: 0,
        confidence: 0,
        message: `Face comparison failed: ${error.message}`,
        error: error.message
      };
    }
  }

  // Enhanced face verification with multiple thresholds
  static async verifyFace(faceData, storedDescriptor, options = {}) {
    try {
      const {
        threshold = 0.7,
        requireFaceRegistered = true,
        enableLogging = true,
        maxProcessingTime = 10000, // 10 seconds
        fallbackToManual = true
      } = options;

      if (enableLogging) {
        console.log('🔐 Verifying face...', {
          hasStoredDescriptor: !!storedDescriptor,
          threshold
        });
      }

      // Check if user has registered face
      if (requireFaceRegistered && (!storedDescriptor || storedDescriptor.length === 0)) {
        return {
          success: false,
          verified: false,
          confidence: 0,
          message: 'No face data registered for this user',
          fallbackAvailable: fallbackToManual
        };
      }

      // Process the new face data with timeout
      const processingPromise = this.processFaceData(faceData, { enableLogging });
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Face processing timeout')), maxProcessingTime)
      );

      const processResult = await Promise.race([processingPromise, timeoutPromise]);
      
      if (!processResult.success) {
        return {
          ...processResult,
          verified: false,
          fallbackAvailable: fallbackToManual
        };
      }

      // Compare with stored descriptor
      const comparison = await this.compareFaces(
        processResult.descriptor, 
        storedDescriptor, 
        { threshold, enableLogging }
      );

      const isVerified = comparison.success && comparison.match;

      return {
        success: isVerified,
        verified: isVerified,
        confidence: comparison.confidence,
        similarity: comparison.similarity,
        threshold: threshold,
        quality: processResult.quality,
        match: comparison.match,
        message: isVerified 
          ? 'Face verified successfully' 
          : `Face verification failed - confidence ${comparison.confidence} below threshold ${threshold}`,
        fallbackAvailable: !isVerified && fallbackToManual,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('❌ Face verification error:', error);
      return {
        success: false,
        verified: false,
        confidence: 0,
        message: `Face verification failed: ${error.message}`,
        error: error.message,
        fallbackAvailable: true,
        timestamp: new Date().toISOString()
      };
    }
  }

  // Multiple similarity calculation methods
  static calculateSimilarity(desc1, desc2) {
    return this.convertDistanceToSimilarity(
      this.calculateDistance(desc1, desc2),
      desc1.length
    );
  }

  static calculateCosineSimilarity(desc1, desc2) {
    if (desc1.length !== desc2.length) return 0;
    
    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;
    
    for (let i = 0; i < desc1.length; i++) {
      dotProduct += desc1[i] * desc2[i];
      norm1 += desc1[i] * desc1[i];
      norm2 += desc2[i] * desc2[i];
    }
    
    if (norm1 === 0 || norm2 === 0) return 0;
    
    return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
  }

  static calculateManhattanDistance(desc1, desc2) {
    if (desc1.length !== desc2.length) return Infinity;
    
    let distance = 0;
    for (let i = 0; i < desc1.length; i++) {
      distance += Math.abs(desc1[i] - desc2[i]);
    }
    
    return distance;
  }

  // Calculate Euclidean distance between two descriptors
  static calculateDistance(descriptor1, descriptor2) {
    if (!descriptor1 || !descriptor2 || descriptor1.length !== descriptor2.length) {
      throw new Error('Descriptor length mismatch or invalid descriptors');
    }

    let sum = 0;
    for (let i = 0; i < descriptor1.length; i++) {
      sum += Math.pow(descriptor1[i] - descriptor2[i], 2);
    }

    return Math.sqrt(sum);
  }

  // Convert distance to similarity score (0-1)
  static convertDistanceToSimilarity(distance, descriptorLength) {
    const maxPossibleDistance = Math.sqrt(descriptorLength * 4); // Assuming values between -1 and 1
    const normalizedDistance = distance / maxPossibleDistance;
    return Math.max(0, 1 - normalizedDistance);
  }

  // Generate mock face descriptor with quality levels
  static generateMockDescriptor(quality = 'HIGH') {
    const dimensions = {
      HIGH: 128,
      MEDIUM: 64,
      LOW: 32,
      POOR: 16
    }[quality] || 128;

    const descriptor = [];
    for (let i = 0; i < dimensions; i++) {
      // Add some realistic variation based on quality
      const baseValue = Math.random() * 2 - 1;
      const noise = (1 - dimensions / 128) * 0.5; // More noise for lower quality
      const value = baseValue + (Math.random() - 0.5) * noise;
      descriptor.push(value);
    }
    
    return descriptor;
  }

  // Enhanced face data validation
  static validateFaceData(faceData) {
    if (!faceData || !Array.isArray(faceData)) {
      return { valid: false, error: 'Invalid face data format - expected array' };
    }
    
    if (faceData.length === 0) {
      return { valid: false, error: 'Face descriptor array is empty' };
    }

    // Check for valid numerical values and detect anomalies
    let validValues = 0;
    let sum = 0;
    const anomalies = [];

    for (let i = 0; i < faceData.length; i++) {
      const value = faceData[i];
      
      if (typeof value !== 'number' || isNaN(value)) {
        anomalies.push(`Non-numeric value at index ${i}`);
        continue;
      }

      if (!isFinite(value)) {
        anomalies.push(`Infinite value at index ${i}`);
        continue;
      }

      // Check for reasonable range (typical face descriptor values)
      if (Math.abs(value) > 10) {
        anomalies.push(`Value out of range at index ${i}: ${value}`);
      }

      validValues++;
      sum += value;
    }

    const validityRatio = validValues / faceData.length;
    
    if (validityRatio < 0.9) {
      return { 
        valid: false, 
        error: `Too many invalid values: ${(1 - validityRatio) * 100}% invalid`,
        anomalies 
      };
    }

    return { 
      valid: true, 
      dimensions: faceData.length,
      validityRatio,
      hasAnomalies: anomalies.length > 0,
      anomalies: anomalies.length > 0 ? anomalies : undefined
    };
  }

  // Assess descriptor quality
  static assessDescriptorQuality(descriptor) {
    const validation = this.validateFaceData(descriptor);
    if (!validation.valid) return 'POOR';

    // Calculate variance as quality indicator
    const mean = descriptor.reduce((sum, val) => sum + val, 0) / descriptor.length;
    const variance = descriptor.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / descriptor.length;

    if (descriptor.length >= 128 && variance > 0.1) return 'HIGH';
    if (descriptor.length >= 64 && variance > 0.05) return 'MEDIUM';
    if (descriptor.length >= 32) return 'LOW';
    return 'POOR';
  }

  // Analyze comparison results
  static analyzeComparison(desc1, desc2, similarity, threshold) {
    const quality1 = this.assessDescriptorQuality(desc1);
    const quality2 = this.assessDescriptorQuality(desc2);
    
    return {
      quality1,
      quality2,
      dimensionMatch: desc1.length === desc2.length,
      confidenceLevel: similarity >= threshold + 0.1 ? 'HIGH' : 
                      similarity >= threshold ? 'MEDIUM' : 'LOW',
      recommendation: similarity >= threshold ? 
        'MATCH_CONFIRMED' : 
        similarity >= threshold - 0.1 ? 
          'REVIEW_RECOMMENDED' : 'NO_MATCH'
    };
  }

  // Generate consistent mock descriptor for testing
  static generateConsistentMockDescriptor(seed = 'default', dimensions = 128) {
    // Simple hash function for consistent generation
    const hash = seed.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0);
    
    const descriptor = [];
    let currentSeed = Math.abs(hash);
    
    for (let i = 0; i < dimensions; i++) {
      currentSeed = (currentSeed * 9301 + 49297) % 233280;
      const randomValue = currentSeed / 233280;
      descriptor.push(randomValue * 2 - 1);
    }
    
    return descriptor;
  }

  // Normalize descriptor to unit length
  static normalizeDescriptor(descriptor) {
    const magnitude = Math.sqrt(descriptor.reduce((sum, val) => sum + val * val, 0));
    if (magnitude === 0 || !isFinite(magnitude)) return descriptor;
    return descriptor.map(val => val / magnitude);
  }

  // Batch process multiple face comparisons
  static async batchVerifyFaces(faceDataArray, storedDescriptors, options = {}) {
    const results = [];
    
    for (let i = 0; i < faceDataArray.length; i++) {
      try {
        const result = await this.verifyFace(
          faceDataArray[i], 
          storedDescriptors[i], 
          options
        );
        results.push({
          index: i,
          ...result,
          batchId: options.batchId || `batch_${Date.now()}`
        });
      } catch (error) {
        results.push({
          index: i,
          success: false,
          verified: false,
          error: error.message,
          batchId: options.batchId || `batch_${Date.now()}`
        });
      }
    }
    
    return {
      batchId: options.batchId || `batch_${Date.now()}`,
      total: faceDataArray.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length,
      results
    };
  }
}

// Enhanced service instance with additional utilities
const faceRecognitionService = {
  // Core methods
  processFaceData: FaceRecognitionService.processFaceData.bind(FaceRecognitionService),
  verifyFace: FaceRecognitionService.verifyFace.bind(FaceRecognitionService),
  compareFaces: FaceRecognitionService.compareFaces.bind(FaceRecognitionService),
  extractFaceDescriptor: FaceRecognitionService.extractFaceDescriptor.bind(FaceRecognitionService),
  // Backwards-compatible alias expected by some callers
  generateFaceDescriptor: FaceRecognitionService.extractFaceDescriptor.bind(FaceRecognitionService),
  
  // Utility methods
  calculateDistance: FaceRecognitionService.calculateDistance.bind(FaceRecognitionService),
  calculateSimilarity: FaceRecognitionService.calculateSimilarity.bind(FaceRecognitionService),
  validateFaceData: FaceRecognitionService.validateFaceData.bind(FaceRecognitionService),
  normalizeDescriptor: FaceRecognitionService.normalizeDescriptor.bind(FaceRecognitionService),
  assessDescriptorQuality: FaceRecognitionService.assessDescriptorQuality.bind(FaceRecognitionService),
  
  // Mock data generation
  generateMockDescriptor: FaceRecognitionService.generateMockDescriptor.bind(FaceRecognitionService),
  generateConsistentMockDescriptor: FaceRecognitionService.generateConsistentMockDescriptor.bind(FaceRecognitionService),
  
  // Batch operations
  batchVerifyFaces: FaceRecognitionService.batchVerifyFaces.bind(FaceRecognitionService),
  
  // Constants and configurations
  thresholds: {
    STRICT: 0.8,
    STANDARD: 0.7,
    LENIENT: 0.6,
    DEVELOPMENT: 0.5
  },
  
  qualityLevels: {
    HIGH: 'HIGH',
    MEDIUM: 'MEDIUM', 
    LOW: 'LOW',
    POOR: 'POOR'
  }
};

// Attach class and instance so both destructuring and direct default require work
faceRecognitionService.FaceRecognitionService = FaceRecognitionService;
faceRecognitionService.faceRecognitionService = faceRecognitionService;

module.exports = faceRecognitionService;
module.exports.default = faceRecognitionService;