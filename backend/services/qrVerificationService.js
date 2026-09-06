const jwt = require('jsonwebtoken');
const config = require('../config');
const QRChallenge = require('../models/QRChallenge');
const AttendanceSession = require('../models/AttendanceSession');
const AttendanceValidationService = require('./attendanceValidationService');

class QRVerificationService {
  /**
   * Verifies an attendance QR token and determines if the student is eligible
   * @param {string} token - The JWT from the scanned QR
   * @param {string|ObjectId} studentId - The ID of the student attempting to verify
   * @returns {Promise<Object>} The validation result object
   */
  static async verifyQR(token, studentId) {
    try {
      if (!token) {
        return { valid: false, code: 'INVALID_TOKEN', message: 'No token provided.' };
      }

      // Step 1 & 2: Decode and Verify JWT Signature
      let decoded;
      try {
        decoded = jwt.verify(token, config.jwt.secret);
      } catch (error) {
        if (error.name === 'JsonWebTokenError') {
          return { valid: false, code: 'INVALID_SIGNATURE', message: 'The QR signature is invalid or modified.' };
        } else if (error.name === 'TokenExpiredError') {
          return { valid: false, code: 'QR_EXPIRED', message: 'The QR token has expired.' };
        }
        return { valid: false, code: 'INVALID_TOKEN', message: 'Failed to parse the QR token.' };
      }

      const { sessionId, expiresAt } = decoded;
      const type = decoded.type || decoded.purpose;
      const challengeId = decoded.challengeId || decoded.tokenId;

      // Step 3: Verify Claim
      if (type && type !== 'attendance_qr' && type !== 'qr_attendance') {
        return { valid: false, code: 'INVALID_TOKEN', message: 'Token is not an attendance QR.' };
      }

      // Step 4: Verify QR Challenge Exists
      let storedChallenge = null;
      if (challengeId) {
        storedChallenge = await QRChallenge.findOne({
          $or: [
            { session: sessionId, challengeId },
            { attendanceSession: sessionId, token },
            { session: sessionId, token },
            { challengeId }
          ]
        });
      }
      if (!storedChallenge) {
        storedChallenge = await QRChallenge.findOne({
          $or: [{ session: sessionId }, { attendanceSession: sessionId }]
        }).sort({ expiresAt: -1 });
      }
      if (!storedChallenge) {
        return { valid: false, code: 'QR_NOT_FOUND', message: 'QR challenge not found or has been purged.' };
      }

      // Step 5: Verify Expiration against current time
      const now = new Date();
      if ((expiresAt && new Date(expiresAt) < now) || (storedChallenge.expiresAt && storedChallenge.expiresAt < now)) {
        return { valid: false, code: 'QR_EXPIRED', message: 'The QR challenge has expired.' };
      }

      // Step 6: Verify Current Challenge (Must be the latest active one if multiple exist)
      const latestChallenge = await QRChallenge.findOne({
        $or: [{ session: sessionId }, { attendanceSession: sessionId }]
      }).sort({ expiresAt: -1 });
      if (latestChallenge && challengeId && latestChallenge.challengeId && latestChallenge.challengeId !== challengeId && latestChallenge.token !== token) {
        return { valid: false, code: 'STALE_QR', message: 'This QR code is stale. Please scan the current one shown on the screen.' };
      }

      // Step 7: Verify Attendance Session
      const session = await AttendanceSession.findById(sessionId).populate('subject');
      if (!session) {
        return { valid: false, code: 'SESSION_NOT_FOUND', message: 'Attendance session not found.' };
      }
      if (session.status !== 'ACTIVE') {
        return { valid: false, code: 'SESSION_ENDED', message: 'Attendance session has ended.' };
      }

      // Step 8: Session Ownership
      if (storedChallenge.session.toString() !== sessionId.toString()) {
        return { valid: false, code: 'INVALID_TOKEN', message: 'Challenge does not belong to this session.' };
      }

      // Step 9: Attendance Eligibility
      const eligibility = await AttendanceValidationService.validateAttendance(studentId, sessionId);
      if (!eligibility.valid) {
        // Return exactly what validateAttendance provides (e.g. ENROLLMENT_MISMATCH)
        return eligibility;
      }

      // Step 10: Success
      return {
        valid: true,
        session: {
            id: session._id,
            subject: session.subject ? (session.subject.name || session.subject._id) : 'Unknown Subject'
        },
        faculty: session.faculty,
        expiresAt: storedChallenge.expiresAt,
        nextStep: 'FACE_VERIFICATION'
      };
    } catch (error) {
      console.error('Error in QRVerificationService.verifyQR:', error);
      return {
        valid: false,
        code: 'INTERNAL_ERROR',
        message: 'An internal error occurred during QR verification.'
      };
    }
  }
}

module.exports = QRVerificationService;
