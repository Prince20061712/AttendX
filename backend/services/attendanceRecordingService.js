const Attendance = require('../models/Attendance');
const AuditLog = require('../models/AuditLog');
const QRVerificationService = require('./qrVerificationService');

class AttendanceRecordingService {
  /**
   * Records attendance for a student after verifying the QR token, geofencing, and biometrics
   * @param {string} token - The JWT from the scanned QR
   * @param {string|ObjectId} studentId - The ID of the student attempting to record attendance
   * @param {Object} options - Anti-proxy verification payload { location, faceDescriptor, livenessVerified }
   * @returns {Promise<Object>} The recording result
   */
  static async recordAttendance(token, studentId, options = {}) {
    try {
      // 1. Validation (re-verify the QR to ensure freshness, session state, and eligibility)
      const verification = await QRVerificationService.verifyQR(token, studentId);
      
      if (!verification.valid) {
        // If it failed because of duplicate, log it
        if (verification.code === 'DUPLICATE_ATTENDANCE') {
           await AuditLog.create({
             action: 'attendance_duplicate_attempt',
             performedBy: studentId,
             targetUser: studentId,
             reason: 'Student attempted to record attendance but it was already recorded.',
             metadata: new Map([
                ['sessionId', verification.session?.id || null]
             ])
           });
        }
        return { success: false, ...verification };
      }

      // At this point, we know the session is active, the token is valid, and the student is eligible.
      const AttendanceValidationService = require('./attendanceValidationService');
      const eligibility = await AttendanceValidationService.validateAttendance(studentId, verification.session.id);
      
      if (!eligibility.valid) {
          return { success: false, ...eligibility };
      }

      const session = eligibility.session;

      // ==================== GEOFENCING VALIDATION ====================
      let isGpsVerified = false;
      if (session.location && Array.isArray(session.location.coordinates) && session.location.coordinates.length === 2) {
        const [anchorLon, anchorLat] = session.location.coordinates;
        const maxRadius = session.location.radius || 50;

        const studentLat = options.location?.latitude ?? options.location?.lat;
        const studentLon = options.location?.longitude ?? options.location?.lng ?? options.location?.lon;

        if (typeof studentLat !== 'number' || typeof studentLon !== 'number') {
          return {
            success: false,
            code: 'LOCATION_REQUIRED',
            message: 'Classroom geofencing coordinates are required to mark attendance for this session.'
          };
        }

        const { calculateDistance } = require('../utils/geolocation');
        const distance = calculateDistance(studentLat, studentLon, anchorLat, anchorLon);

        if (distance > maxRadius) {
          await AuditLog.create({
            action: 'attendance_out_of_bounds',
            performedBy: studentId,
            targetUser: studentId,
            reason: `Student attempted to mark attendance outside allowed radius (${Math.round(distance)}m > ${maxRadius}m).`,
            metadata: new Map([
              ['distance', distance.toString()],
              ['maxRadius', maxRadius.toString()],
              ['sessionId', session._id.toString()]
            ])
          });

          return {
            success: false,
            code: 'LOCATION_OUT_OF_BOUNDS',
            message: `You are outside the classroom boundary. Distance: ${Math.round(distance)}m (allowed: ${maxRadius}m).`,
            distance: Math.round(distance),
            allowedRadius: maxRadius
          };
        }

        isGpsVerified = true;
      }

      // ==================== BIOMETRIC FACE VALIDATION ====================
      let isFaceVerified = false;
      const User = require('../models/User');
      const studentDoc = await User.findById(studentId).select('+faceDescriptor +faceData.descriptor');
      const storedDescriptor = (studentDoc?.faceDescriptor && studentDoc.faceDescriptor.length > 0)
        ? studentDoc.faceDescriptor
        : studentDoc?.faceData?.descriptor;

      if (studentDoc?.faceRegistered || storedDescriptor?.length) {
        if (!storedDescriptor?.length) {
          return {
            success: false,
            code: 'FACE_ENROLLMENT_REQUIRED',
            message: 'Register your face before marking attendance.'
          };
        }

        const candidateDescriptor = options.faceDescriptor;
        if (!candidateDescriptor) {
          return {
            success: false,
            code: 'FACE_VERIFICATION_REQUIRED',
            message: 'Biometric face verification is required to record attendance.'
          };
        }

        const FaceRecognitionService = require('../utils/faceRecognition');
        const comparison = await FaceRecognitionService.compareFaces(candidateDescriptor, storedDescriptor, {
          threshold: 0.6,
          algorithm: 'EUCLIDEAN'
        });

        if (!comparison.success || !comparison.match) {
          await AuditLog.create({
            action: 'face_verification_failed',
            performedBy: studentId,
            targetUser: studentId,
            reason: `Facial descriptor mismatch during attendance marking (similarity: ${comparison.similarity}).`,
            metadata: new Map([
              ['similarity', String(comparison.similarity ?? 0)],
              ['sessionId', session._id.toString()]
            ])
          });

          return {
            success: false,
            code: 'FACE_VERIFICATION_FAILED',
            message: 'Facial recognition failed: Candidate does not match the enrolled biometric profile.',
            similarity: comparison.similarity
          };
        }

        if (options.livenessVerified !== true) {
          return {
            success: false,
            code: 'LIVENESS_VERIFICATION_REQUIRED',
            message: 'Complete the live face challenge before marking attendance.'
          };
        }
        isFaceVerified = true;
      }

      // ==================== DEVICE TRUST VALIDATION ====================
      if (studentDoc?.trustedDevices && studentDoc.trustedDevices.length > 0) {
        const candidateFingerprint = options.deviceFingerprint;
        if (candidateFingerprint) {
          const isApproved = studentDoc.trustedDevices.some(d => d.fingerprint === candidateFingerprint && d.isApproved);
          if (!isApproved) {
            await AuditLog.create({
              action: 'unauthorized_device_attempt',
              performedBy: studentId,
              targetUser: studentId,
              reason: 'Attendance mark attempted from untrusted/unapproved hardware device.',
              metadata: new Map([
                ['fingerprint', candidateFingerprint],
                ['sessionId', session._id.toString()]
              ])
            });

            return {
              success: false,
              code: 'UNAUTHORIZED_DEVICE',
              message: 'This device is not authorized to mark attendance for this student account.'
            };
          }
        }
      }

      // 2. Persist the immutable record with transaction support (enabled when replica set is present)
      const mongoose = require('mongoose');
      const isReplicaSet = Boolean(mongoose.connection.client?.topology?.description?.setName);
      let dbSession = null;
      let transactionActive = false;

      if (isReplicaSet) {
        try {
          dbSession = await mongoose.startSession();
          dbSession.startTransaction();
          transactionActive = true;
        } catch (e) {
          transactionActive = false;
        }
      }

      let attendance;
      try {
        attendance = new Attendance({
          attendanceSession: eligibility.session._id,
          student: studentId,
          faculty: eligibility.session.faculty,
          teachingAssignment: eligibility.assignment._id,
          enrollment: eligibility.enrollment._id,
          subject: eligibility.assignment.subject,
          branch: eligibility.enrollment.branch,
          department: eligibility.enrollment.department,
          semester: eligibility.enrollment.semester,
          academicYear: eligibility.enrollment.academicYear,
          markedAt: new Date(),
          status: 'PRESENT',
          source: isFaceVerified ? 'FACE' : 'QR',
          verificationMethod: {
            qr: true,
            face: isFaceVerified,
            gps: isGpsVerified,
            liveness: isFaceVerified && options.livenessVerified === true
          }
        });

        await attendance.save(transactionActive ? { session: dbSession } : undefined);

        // 3. Audit Log
        await AuditLog.create([{
          action: 'attendance_marked',
          performedBy: studentId,
          targetUser: studentId,
          reason: 'Student marked attendance via QR scan.',
          metadata: new Map([
            ['attendanceId', attendance._id.toString()],
            ['sessionId', eligibility.session._id.toString()],
            ['subjectId', eligibility.assignment.subject.toString()]
          ])
        }], transactionActive ? { session: dbSession } : undefined);

        if (transactionActive && dbSession) {
          await dbSession.commitTransaction();
        }
      } catch (writeError) {
        if (transactionActive && dbSession) {
          await dbSession.abortTransaction();
        }
        throw writeError;
      } finally {
        if (dbSession) {
          dbSession.endSession();
        }
      }

      return {
        success: true,
        attendanceId: attendance._id,
        markedAt: attendance.markedAt,
        status: attendance.status
      };

    } catch (error) {
      if (error.code === 11000) { // MongoDB Duplicate Key Error
         await AuditLog.create({
             action: 'attendance_duplicate_attempt',
             performedBy: studentId,
             targetUser: studentId,
             reason: 'Concurrent request duplicate attempt blocked by database constraint.',
             metadata: new Map()
         });
         return {
           success: false,
           code: 'DUPLICATE_ATTENDANCE',
           message: 'Attendance has already been recorded.'
         };
      }
      console.error('Error in AttendanceRecordingService.recordAttendance:', error);
      return {
        success: false,
        code: 'INTERNAL_ERROR',
        message: 'An internal error occurred during attendance recording.'
      };
    }
  }
}

module.exports = AttendanceRecordingService;
