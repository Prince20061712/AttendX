const QRCode = require('qrcode');
const crypto = require('crypto');

class QRGenerator {
  // Generate dynamic QR code with expiration
  static async generateDynamicQR(data, options = {}) {
    const {
      expiresIn = 15 * 60 * 1000, // 15 minutes default
      size = 300,
      margin = 2,
      type = 'attendance', // 'attendance', 'login', 'verification'
      securityLevel = 'medium' // 'low', 'medium', 'high'
    } = options;

    // ✅ ADDED: Input validation
    if (!data || typeof data !== 'object') {
      throw new Error('QR data must be a valid object');
    }

    if (expiresIn < 0) {
      throw new Error('expiresIn must be a positive number');
    }

    const token = crypto.randomBytes(32).toString('hex');
    const sessionId = `sess_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const expiresAt = Date.now() + expiresIn;

    // ✅ ADDED: Enhanced QR data with security features
    const qrData = {
      ...data,
      token,
      sessionId,
      expiresAt,
      timestamp: Date.now(),
      type,
      securityLevel,
      version: '1.0'
    };

    // ✅ ADDED: Data signing for integrity verification
    const dataString = JSON.stringify(qrData);
    const signature = crypto
      .createHmac('sha256', process.env.QR_SECRET_KEY || 'default-secret')
      .update(dataString)
      .digest('hex');

    const signedData = {
      ...qrData,
      signature
    };

    const qrString = JSON.stringify(signedData);
    
    try {
      // ✅ ADDED: QR code customization based on type
      const qrOptions = {
        width: size,
        margin: margin,
        color: {
          dark: this.getColorForType(type).dark,
          light: this.getColorForType(type).light,
        },
        errorCorrectionLevel: this.getErrorCorrectionLevel(securityLevel)
      };

      const qrImage = await QRCode.toDataURL(qrString, qrOptions);

      return {
        qrImage,
        token,
        sessionId,
        expiresAt,
        qrData: qrString,
        type,
        securityLevel,
        generatedAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('❌ QR code generation failed:', error);
      throw new Error(`QR code generation failed: ${error.message}`);
    }
  }

  // ✅ ADDED: Generate multiple QR codes for batch operations
  static async generateBatchQRCodes(dataArray, options = {}) {
    const results = [];
    
    for (const data of dataArray) {
      try {
        const qrResult = await this.generateDynamicQR(data, options);
        results.push({
          success: true,
          data: data,
          qr: qrResult
        });
      } catch (error) {
        results.push({
          success: false,
          data: data,
          error: error.message
        });
      }
    }
    
    return results;
  }

  // Validate QR token with enhanced security
  static validateToken(tokenData, options = {}) {
    const {
      allowExpired = false,
      verifySignature = true
    } = options;

    try {
      // ✅ ADDED: Parse and validate input
      if (typeof tokenData === 'string') {
        tokenData = JSON.parse(tokenData);
      }

      if (!tokenData || typeof tokenData !== 'object') {
        return { isValid: false, reason: 'Invalid token data format' };
      }

      const now = Date.now();
      
      // Check expiration
      if (!allowExpired && now > tokenData.expiresAt) {
        return { isValid: false, reason: 'QR code expired', expiredAt: new Date(tokenData.expiresAt) };
      }

      // ✅ ADDED: Signature verification
      if (verifySignature && tokenData.signature) {
        const { signature, ...dataToVerify } = tokenData;
        const dataString = JSON.stringify(dataToVerify);
        const expectedSignature = crypto
          .createHmac('sha256', process.env.QR_SECRET_KEY || 'default-secret')
          .update(dataString)
          .digest('hex');

        if (signature !== expectedSignature) {
          return { isValid: false, reason: 'Invalid signature - possible tampering detected' };
        }
      }

      // ✅ ADDED: Additional security checks
      if (!tokenData.timestamp || typeof tokenData.timestamp !== 'number') {
        return { isValid: false, reason: 'Invalid timestamp' };
      }

      // Check if token was generated in the future (clock skew)
      if (tokenData.timestamp > now + 30000) { // 30 seconds tolerance
        return { isValid: false, reason: 'Invalid timestamp - possible clock skew' };
      }

      return { 
        isValid: true, 
        data: tokenData,
        timeRemaining: tokenData.expiresAt - now,
        willExpireIn: Math.max(0, Math.floor((tokenData.expiresAt - now) / 1000))
      };

    } catch (error) {
      console.error('❌ Token validation error:', error);
      return { isValid: false, reason: 'Token validation failed: ' + error.message };
    }
  }

  // ✅ ADDED: Generate time-based rotating QR with enhanced security
  static async generateRotatingQR(baseData, options = {}) {
    const {
      interval = 5000, // Rotate every 5 seconds
      totalDuration = 5 * 60 * 1000, // 5 minutes total
      framesPerCycle = 3
    } = options;

    const sessionId = `rotating_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
    const expiresAt = Date.now() + totalDuration;
    const frames = [];

    // Generate initial frames
    for (let i = 0; i < framesPerCycle; i++) {
      const frameToken = crypto.randomBytes(16).toString('hex');
      const frameData = {
        ...baseData,
        frameToken,
        sessionId,
        sequence: i,
        timestamp: Date.now(),
        totalFrames: framesPerCycle,
        expiresAt
      };

      // Sign the frame data
      const dataString = JSON.stringify(frameData);
      const signature = crypto
        .createHmac('sha256', process.env.QR_SECRET_KEY || 'default-secret')
        .update(dataString)
        .digest('hex');

      const signedFrameData = { ...frameData, signature };

      const qrImage = await QRCode.toDataURL(JSON.stringify(signedFrameData), {
        width: 250,
        margin: 1,
        errorCorrectionLevel: 'H' // High error correction for small codes
      });

      frames.push({ 
        qrImage, 
        frameToken, 
        sequence: i,
        validUntil: Date.now() + interval 
      });

      // Small delay between frame generation
      if (i < framesPerCycle - 1) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    return {
      frames,
      sessionId,
      expiresAt,
      interval,
      totalDuration,
      currentFrame: 0
    };
  }

  // ✅ ADDED: Validate rotating QR frame
  static validateRotatingFrame(frameData, expectedSessionId, currentSequence) {
    const validation = this.validateToken(frameData, { allowExpired: false });
    
    if (!validation.isValid) {
      return validation;
    }

    // Check session ID match
    if (frameData.sessionId !== expectedSessionId) {
      return { isValid: false, reason: 'Invalid session ID' };
    }

    // Check sequence order (allow some tolerance for network delays)
    if (Math.abs(frameData.sequence - currentSequence) > 1) {
      return { 
        isValid: false, 
        reason: 'Frame sequence mismatch',
        expected: currentSequence,
        received: frameData.sequence
      };
    }

    return { 
      isValid: true, 
      data: frameData,
      nextExpectedSequence: frameData.sequence + 1
    };
  }

  // ✅ ADDED: Generate QR code for specific use cases
  static async generateForAttendance(classData, options = {}) {
    const defaultData = {
      type: 'attendance',
      action: 'mark_attendance',
      version: '1.0'
    };

    return await this.generateDynamicQR(
      { ...defaultData, ...classData },
      { 
        type: 'attendance',
        securityLevel: 'high',
        ...options 
      }
    );
  }

  static async generateForLogin(loginData, options = {}) {
    const defaultData = {
      type: 'login',
      action: 'quick_login',
      version: '1.0'
    };

    return await this.generateDynamicQR(
      { ...defaultData, ...loginData },
      { 
        type: 'login',
        securityLevel: 'medium',
        expiresIn: 2 * 60 * 1000, // 2 minutes for login
        ...options 
      }
    );
  }

  static async generateForVerification(verificationData, options = {}) {
    const defaultData = {
      type: 'verification',
      action: 'identity_verify',
      version: '1.0'
    };

    return await this.generateDynamicQR(
      { ...defaultData, ...verificationData },
      { 
        type: 'verification',
        securityLevel: 'high',
        expiresIn: 10 * 60 * 1000, // 10 minutes for verification
        ...options 
      }
    );
  }

  // ✅ ADDED: Helper methods for QR customization
  static getColorForType(type) {
    const colors = {
      attendance: { dark: '#1a365d', light: '#ffffff' }, // Professional blue
      login: { dark: '#065f46', light: '#ffffff' }, // Green for login
      verification: { dark: '#7c2d12', light: '#ffffff' }, // Brown for verification
      default: { dark: '#000000', light: '#ffffff' }
    };
    
    return colors[type] || colors.default;
  }

  static getErrorCorrectionLevel(securityLevel) {
    const levels = {
      low: 'L',    // 7% correction
      medium: 'M', // 15% correction
      high: 'Q',   // 25% correction
      veryHigh: 'H' // 30% correction
    };
    
    return levels[securityLevel] || levels.medium;
  }

  // ✅ ADDED: Utility method to estimate QR code data capacity
  static getDataCapacity(size, errorCorrection = 'M') {
    const capacities = {
      'L': { small: 100, medium: 500, large: 2000 },
      'M': { small: 80, medium: 400, large: 1600 },
      'Q': { small: 60, medium: 300, large: 1200 },
      'H': { small: 40, medium: 200, large: 800 }
    };
    
    return capacities[errorCorrection] || capacities.M;
  }

  // ✅ ADDED: Method to generate QR code with logo (if needed)
  static async generateQRWithLogo(data, logoPath, options = {}) {
    // This would require additional dependencies like canvas
    // For now, it's a placeholder for future enhancement
    console.log('QR with logo feature requires additional implementation');
    return await this.generateDynamicQR(data, options);
  }
}

module.exports = QRGenerator;