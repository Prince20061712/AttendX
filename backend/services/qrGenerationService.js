const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config');

class QRGenerationService {
  /**
   * Generates a secure QR payload and signs it
   * @param {string} sessionId
   * @returns {Object} { token, challengeId, issuedAt, expiresAt }
   */
  static generateQRToken(sessionId) {
    if (!config.jwt || !config.jwt.secret) {
      throw new Error('JWT secret is missing. Cannot generate secure QR.');
    }

    const challengeId = crypto.randomBytes(16).toString('hex');
    const intervalSeconds = config.qr.rotationInterval;
    const issuedAt = new Date();
    const expiresAt = new Date(issuedAt.getTime() + intervalSeconds * 1000);

    const payload = {
      sessionId: sessionId.toString(),
      challengeId,
      issuedAt: issuedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      type: 'attendance_qr' // Extra claim to ensure this token is only used for QR
    };

    const token = jwt.sign(payload, config.jwt.secret, {
      expiresIn: intervalSeconds
    });

    return {
      token,
      challengeId,
      issuedAt,
      expiresAt,
      expiresInSeconds: intervalSeconds
    };
  }

  /**
   * Validates a signed QR token
   * @param {string} token 
   * @returns {Object} decoded payload
   */
  static validateQRToken(token) {
    if (!config.jwt || !config.jwt.secret) {
      throw new Error('JWT secret is missing.');
    }
    try {
      const decoded = jwt.verify(token, config.jwt.secret);
      if (decoded.type !== 'attendance_qr') {
        throw new Error('Invalid token type');
      }
      return decoded;
    } catch (error) {
      return null;
    }
  }
}

module.exports = QRGenerationService;
