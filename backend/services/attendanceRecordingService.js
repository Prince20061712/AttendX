const Attendance = require('../models/Attendance');
const AuditLog = require('../models/AuditLog');
const QRVerificationService = require('./qrVerificationService');

class AttendanceRecordingService {
  /**
   * Records attendance for a student after verifying the QR token
   * @param {string} token - The JWT from the scanned QR
   * @param {string|ObjectId} studentId - The ID of the student attempting to record attendance
   * @returns {Promise<Object>} The recording result
   */
  static async recordAttendance(token, studentId) {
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
        return verification;
      }

      // At this point, we know the session is active, the token is valid, and the student is eligible.
      // Wait, verifyQR doesn't return the full eligibility object. Let's look up the missing fields or update verifyQR.
      // Since we updated checkDuplicateAttendance, we don't need to manually check again here, but we should wrap creation in a try-catch for the unique index.
      // But verifyQR returns ONLY valid, session, faculty, expiresAt, nextStep.
      // We need teachingAssignment, enrollment, subject, branch, department, semester, academicYear for the Attendance model.
      // We can just call AttendanceValidationService.validateAttendance directly to get these!
      
      const AttendanceValidationService = require('./attendanceValidationService');
      const eligibility = await AttendanceValidationService.validateAttendance(studentId, verification.session.id);
      
      if (!eligibility.valid) {
          return eligibility; // Duplicate will be caught here too!
      }

      // 2. Persist the immutable record
      const attendance = new Attendance({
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
        source: 'QR',
        verificationMethod: {
          qr: true,
          face: false,
          gps: false,
          liveness: false
        }
      });

      await attendance.save();

      // 3. Audit Log
      await AuditLog.create({
        action: 'attendance_marked',
        performedBy: studentId,
        targetUser: studentId,
        reason: 'Student marked attendance via QR scan.',
        metadata: new Map([
          ['attendanceId', attendance._id.toString()],
          ['sessionId', eligibility.session._id.toString()],
          ['subjectId', eligibility.assignment.subject.toString()]
        ])
      });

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
