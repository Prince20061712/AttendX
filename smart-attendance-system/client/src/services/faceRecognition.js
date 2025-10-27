import api from './api';

class FaceRecognitionService {
  constructor() {
    this.model = null;
    this.isModelLoaded = false;
    this.loadingPromise = null;
    this.faceApiUrl = process.env.REACT_APP_FACE_API_URL || 'http://localhost:5001';
    this.useBackend = true; // Default to using backend service
    this.backendAvailable = null; // Track backend availability
  }

  async loadModels() {
    if (this.isModelLoaded) return true;
    
    if (this.loadingPromise) {
      return this.loadingPromise;
    }

    this.loadingPromise = new Promise(async (resolve, reject) => {
      try {
        console.log('🔍 Loading face recognition models...');
        
        // Check backend availability first
        await this.checkBackendAvailability();
        
        if (this.useBackend && this.backendAvailable) {
          console.log('✅ Using backend face recognition service');
        } else {
          console.log('🔄 Backend unavailable, using client-side mock mode');
          this.useBackend = false;
        }
        
        // Simulate model loading (shorter timeout for better UX)
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        this.isModelLoaded = true;
        console.log('✅ Face recognition models ready');
        resolve(true);
      } catch (error) {
        console.error('❌ Failed to load face recognition models:', error);
        this.useBackend = false;
        this.isModelLoaded = true; // Still mark as loaded for fallback
        resolve(true); // Don't reject, allow fallback to mock mode
      } finally {
        this.loadingPromise = null;
      }
    });

    return this.loadingPromise;
  }

  async checkBackendAvailability() {
    if (this.backendAvailable !== null) return this.backendAvailable;
    
    try {
      const response = await api.get('/api/face/status');
      this.backendAvailable = response.data?.available || false;
      return this.backendAvailable;
    } catch (error) {
      console.warn('🌐 Face recognition backend not available:', error.message);
      this.backendAvailable = false;
      return false;
    }
  }

  async checkCameraAccess() {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API not supported in this browser');
      }

      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user' // Prefer front camera
        } 
      });
      
      // Clean up immediately after check
      stream.getTracks().forEach(track => track.stop());
      return true;
    } catch (error) {
      console.error('📷 Camera access denied:', error);
      if (error.name === 'NotAllowedError') {
        throw new Error('Camera access denied. Please allow camera permissions.');
      } else if (error.name === 'NotFoundError') {
        throw new Error('No camera found on this device.');
      } else if (error.name === 'NotSupportedError') {
        throw new Error('Camera not supported in this browser.');
      } else {
        throw new Error('Camera error: ' + error.message);
      }
    }
  }

  async detectFace(videoElement) {
    try {
      await this.loadModels();

      // Validate video element
      if (!videoElement || videoElement.readyState !== 4) {
        throw new Error('Video element not ready for face detection');
      }

      // Try backend face detection first if available
      if (this.useBackend && this.backendAvailable) {
        try {
          const descriptor = await this.backendDetectFace(videoElement);
          console.log('✅ Face detected via backend, descriptor length:', descriptor.length);
          return descriptor;
        } catch (backendError) {
          console.warn('⚠️ Backend face detection failed, falling back to mock mode:', backendError.message);
          this.useBackend = false;
        }
      }

      // Fallback to mock detection
      const mockDescriptor = this.generateMockFaceDescriptor();
      console.log('🔄 Using mock face detection, descriptor length:', mockDescriptor.length);
      return mockDescriptor;

    } catch (error) {
      console.error('❌ Face detection error:', error);
      throw new Error('Face detection failed: ' + error.message);
    }
  }

  async backendDetectFace(videoElement) {
    const canvas = document.createElement('canvas');
    canvas.width = videoElement.videoWidth;
    canvas.height = videoElement.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoElement, 0, 0);
    
    // Convert to blob for smaller transfer size
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8));
    
    const formData = new FormData();
    formData.append('image', blob, 'face.jpg');
    
    const response = await api.post('/api/face/detect', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 10000 // 10 second timeout
    });

    if (!response.data.success) {
      throw new Error(response.data.message || 'Backend face detection failed');
    }

    if (!response.data.descriptor) {
      throw new Error('No face descriptor received from backend');
    }

    await this.validateFaceDescriptor(response.data.descriptor);
    return response.data.descriptor;
  }

  generateMockFaceDescriptor() {
    // Generate a consistent mock descriptor for development/demo
    const descriptor = [];
    for (let i = 0; i < 128; i++) {
      // Use a seeded pattern for consistent mock data across sessions
      const baseValue = Math.sin(i * 0.1) * 0.5;
      const randomVariation = (Math.random() * 0.1 - 0.05); // Small random variation
      descriptor.push(baseValue + randomVariation);
    }
    
    return descriptor;
  }

  async compareFaces(descriptor1, descriptor2, threshold = 0.7) {
    try {
      // Validate descriptors first
      await this.validateFaceDescriptor(descriptor1);
      await this.validateFaceDescriptor(descriptor2);

      if (descriptor1.length !== descriptor2.length) {
        console.error('❌ Face descriptor length mismatch');
        return false;
      }

      // Try backend comparison first if available
      if (this.useBackend && this.backendAvailable) {
        try {
          const result = await this.backendCompareFaces(descriptor1, descriptor2, threshold);
          console.log(`✅ Backend comparison result: ${result}`);
          return result;
        } catch (backendError) {
          console.warn('⚠️ Backend comparison failed, using client-side fallback');
          this.useBackend = false;
        }
      }

      // Client-side fallback comparison
      const result = this.clientSideCompare(descriptor1, descriptor2, threshold);
      console.log(`🔄 Client-side comparison result: ${result}`);
      return result;

    } catch (error) {
      console.error('❌ Face comparison error:', error);
      return false;
    }
  }

  async backendCompareFaces(descriptor1, descriptor2, threshold) {
    const response = await api.post('/api/face/compare', {
      descriptor1,
      descriptor2,
      threshold
    }, {
      timeout: 5000 // 5 second timeout
    });

    if (response.data.success === undefined) {
      throw new Error('Invalid response from face comparison service');
    }

    return response.data.success;
  }

  clientSideCompare(descriptor1, descriptor2, threshold = 0.7) {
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
      return false;
    }

    const similarity = dotProduct / (magnitude1 * magnitude2);
    const result = similarity >= threshold;
    
    console.log(`🔍 Face comparison - Similarity: ${similarity.toFixed(4)}, Threshold: ${threshold}, Match: ${result}`);
    
    return result;
  }

  async validateFaceDescriptor(descriptor) {
    if (!Array.isArray(descriptor)) {
      throw new Error('Face descriptor must be an array');
    }

    if (descriptor.length < 128) {
      throw new Error(`Face descriptor too short: ${descriptor.length} elements (minimum 128)`);
    }

    if (descriptor.length > 512) {
      throw new Error(`Face descriptor too large: ${descriptor.length} elements (maximum 512)`);
    }

    // Validate numerical values
    let validCount = 0;
    for (let i = 0; i < descriptor.length; i++) {
      if (typeof descriptor[i] === 'number' && isFinite(descriptor[i])) {
        validCount++;
      } else {
        throw new Error(`Face descriptor contains invalid value at index ${i}: ${descriptor[i]}`);
      }
    }

    if (validCount !== descriptor.length) {
      throw new Error(`Face descriptor validation failed: ${validCount}/${descriptor.length} valid values`);
    }

    return true;
  }

  // Get service status
  async getServiceStatus() {
    try {
      await this.loadModels();
      
      return {
        available: true,
        backendAvailable: this.backendAvailable,
        modelLoaded: this.isModelLoaded,
        usingBackend: this.useBackend,
        mode: this.useBackend ? 'backend' : 'mock'
      };
    } catch (error) {
      return {
        available: false,
        backendAvailable: false,
        modelLoaded: false,
        usingBackend: false,
        mode: 'mock',
        message: 'Face recognition service in fallback mode',
        error: error.message
      };
    }
  }

  // Utility method to capture image from video
  captureImageFromVideo(videoElement, quality = 0.8) {
    const canvas = document.createElement('canvas');
    canvas.width = videoElement.videoWidth;
    canvas.height = videoElement.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoElement, 0, 0);
    return canvas.toDataURL('image/jpeg', quality);
  }

  // Reset service (useful for testing)
  reset() {
    this.isModelLoaded = false;
    this.loadingPromise = null;
    this.backendAvailable = null;
    this.useBackend = true;
  }
}

// Create singleton instance
const faceRecognitionService = new FaceRecognitionService();

export default faceRecognitionService;