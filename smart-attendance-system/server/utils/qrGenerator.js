const QRCode = require('qrcode');
const crypto = require('crypto');

class QRGenerator {
  // Generate dynamic QR code with expiration
  static async generateDynamicQR(data, options = {}) {
    const {
      expiresIn = 15 * 60 * 1000, // 15 minutes default
      size = 300,
      margin = 2
    } = options;

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = Date.now() + expiresIn;

    const qrData = {
      ...data,
      token,
      expiresAt,
      timestamp: Date.now()
    };

    const qrString = JSON.stringify(qrData);
    
    try {
      const qrImage = await QRCode.toDataURL(qrString, {
        width: size,
        margin: margin,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      });

      return {
        qrImage,
        token,
        expiresAt,
        qrData: qrString
      };
    } catch (error) {
      throw new Error('QR code generation failed: ' + error.message);
    }
  }

  // Validate QR token
  static validateToken(token, expiresAt) {
    const now = Date.now();
    return now < expiresAt;
  }

  // Generate time-based rotating QR (enhanced security)
  static async generateRotatingQR(baseData, interval = 5000) { // Rotate every 5 seconds
    const generateFrame = async () => {
      const frameToken = crypto.randomBytes(16).toString('hex');
      const frameData = {
        ...baseData,
        frameToken,
        sequence: Date.now()
      };

      const qrImage = await QRCode.toDataURL(JSON.stringify(frameData), {
        width: 250,
        margin: 1
      });

      return { qrImage, frameToken };
    };

    // Generate multiple frames for rotation
    const frames = [];
    for (let i = 0; i < 3; i++) {
      frames.push(await generateFrame());
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    return frames;
  }
}

module.exports = QRGenerator;