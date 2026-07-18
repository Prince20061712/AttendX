const QRChallenge = require('../models/QRChallenge');
const QRGenerationService = require('./qrGenerationService');
const AttendanceSession = require('../models/AttendanceSession');

class QRRotationService {
  /**
   * Generates a new QR token for an active session and saves it to the database
   * @param {string} sessionId
   * @returns {Object} QR details containing the token
   */
  static async rotateQR(sessionId) {
    const session = await AttendanceSession.findById(sessionId);
    if (!session || session.status !== 'ACTIVE') {
      throw new Error('QR rotation requires an ACTIVE session');
    }

    // Generate new QR Challenge
    const qrData = QRGenerationService.generateQRToken(sessionId);

    // Save challenge to database for cryptographically verifiable history
    const challenge = await QRChallenge.create({
      session: sessionId,
      challengeId: qrData.challengeId,
      issuedAt: qrData.issuedAt,
      expiresAt: qrData.expiresAt
    });

    return {
      token: qrData.token,
      expiresAt: challenge.expiresAt,
      issuedAt: challenge.issuedAt,
      expiresIn: qrData.expiresInSeconds
    };
  }

  /**
   * Gets the currently active QR token for a session. If expired, rotates automatically.
   * This is a "lazy rotation" approach perfectly suited for scaling.
   * @param {string} sessionId 
   * @returns {Object} QR details
   */
  static async getCurrentQR(sessionId) {
    const session = await AttendanceSession.findById(sessionId);
    if (!session || session.status !== 'ACTIVE') {
      throw new Error('Session is not active');
    }

    const now = new Date();

    // Find the latest challenge
    const currentChallenge = await QRChallenge.findOne({ session: sessionId }).sort({ expiresAt: -1 });

    // If there is no challenge, or it has expired, rotate and create a new one
    if (!currentChallenge || currentChallenge.expiresAt <= now) {
      return await this.rotateQR(sessionId);
    }

    // Still valid, return a newly signed token for the same challenge (or rebuild payload)
    // Wait, the client needs the signed token. The DB only has challengeId. 
    // We should either store the raw token or regenerate the JWT with the same challengeId.
    // It's easier and perfectly valid to regenerate the JWT for the same challenge ID and expiration.
    const expiresInSeconds = Math.max(0, Math.floor((currentChallenge.expiresAt.getTime() - now.getTime()) / 1000));
    
    // Regenerate the token to encode the same challenge and expiration
    const jwt = require('jsonwebtoken');
    const config = require('../config');
    const token = jwt.sign({
      sessionId: sessionId.toString(),
      challengeId: currentChallenge.challengeId,
      issuedAt: currentChallenge.issuedAt.toISOString(),
      expiresAt: currentChallenge.expiresAt.toISOString(),
      type: 'attendance_qr'
    }, config.jwt.secret, {
      // Don't set expiresIn here if we explicitly have exp in the payload, but jwt.sign with explicit exp is fine if not passed. Wait, `jwt.sign` requires `expiresIn` or `exp` claim. Since I don't use `exp` in the payload manually, I'll pass expiresIn or add `exp`. Actually, earlier I used `expiresIn`.
    });

    // Actually, `generateQRToken` used `expiresIn` which adds `exp`. If I just add `expiresIn` dynamically here:
    const tokenPayload = {
      sessionId: sessionId.toString(),
      challengeId: currentChallenge.challengeId,
      issuedAt: currentChallenge.issuedAt.toISOString(),
      expiresAt: currentChallenge.expiresAt.toISOString(),
      type: 'attendance_qr'
    };

    const currentToken = jwt.sign(tokenPayload, config.jwt.secret, {
      expiresIn: expiresInSeconds > 0 ? expiresInSeconds : 1 // fallback to 1s if almost expired
    });

    return {
      token: currentToken,
      expiresAt: currentChallenge.expiresAt,
      issuedAt: currentChallenge.issuedAt,
      expiresIn: expiresInSeconds
    };
  }

  /**
   * Stops QR rotation (cleans up any state if needed, though lazy rotation needs no state)
   * Also ensures all current challenges are immediately expired.
   * @param {string} sessionId 
   */
  static async stopRotation(sessionId) {
    // Expire all challenges immediately for this session
    await QRChallenge.updateMany(
      { session: sessionId, expiresAt: { $gt: new Date() } },
      { $set: { expiresAt: new Date() } }
    );
  }
}

module.exports = QRRotationService;
