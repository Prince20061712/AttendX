const mongoose = require('mongoose');
const User = require('../models/User');
const StudentEnrollment = require('../models/StudentEnrollment');
const AttendanceSession = require('../models/AttendanceSession');
const TeachingAssignment = require('../models/TeachingAssignment');

class AttendanceValidationService {
  /**
   * Main entry point for validating attendance eligibility
   * @param {string|ObjectId} studentId - The ID of the student
   * @param {string|ObjectId} sessionId - The ID of the attendance session
   * @returns {Promise<Object>} The validation result object
   */
  static async validateAttendance(studentId, sessionId) {
    try {
      // 1. Student Exists & 2. Student Status
      const student = await this.validateStudent(studentId);
      if (!student.valid) return student;

      // 4. Attendance Session Exists & 5. Session Status
      const session = await this.validateSession(sessionId);
      if (!session.valid) return session;

      // 6. Teaching Assignment
      const assignment = await this.validateAssignment(session.session.teachingAssignment);
      if (!assignment.valid) return assignment;

      // 3. Active Enrollment
      const enrollment = await this.validateEnrollment(studentId, session.session.academicYear);
      if (!enrollment.valid) return enrollment;

      // 7. Enrollment Matching
      const eligibility = this.validateEligibility(enrollment.enrollment, assignment.assignment, session.session);
      if (!eligibility.valid) return eligibility;

      // 8. Duplicate Attendance (Mock for now)
      const duplicate = await this.checkDuplicateAttendance(studentId, sessionId);
      if (!duplicate.valid) return duplicate;

      // 9. Success
      return {
        valid: true,
        student: student.student,
        session: session.session,
        assignment: assignment.assignment,
        enrollment: enrollment.enrollment
      };
    } catch (error) {
      console.error('Error in validateAttendance:', error);
      return {
        valid: false,
        code: 'INTERNAL_ERROR',
        message: 'An internal error occurred during validation.'
      };
    }
  }

  static async validateStudent(studentId) {
    const student = await User.findById(studentId);
    if (!student) {
      return { valid: false, code: 'STUDENT_NOT_FOUND', message: 'Student does not exist.' };
    }
    
    if (student.role !== 'student') {
      return { valid: false, code: 'INVALID_ROLE', message: 'User is not a student.' };
    }

    if (!student.isActive) {
      return { valid: false, code: 'STUDENT_INACTIVE', message: 'Student account is inactive.' };
    }
    
    if (student.accountLockedUntil && student.accountLockedUntil > Date.now()) {
      return { valid: false, code: 'STUDENT_INACTIVE', message: 'Student account is temporarily locked.' };
    }

    return { valid: true, student };
  }

  static async validateSession(sessionId) {
    const session = await AttendanceSession.findById(sessionId);
    if (!session) {
      return { valid: false, code: 'SESSION_NOT_FOUND', message: 'Attendance session does not exist.' };
    }
    
    if (session.status === 'ENDED') {
      return { valid: false, code: 'SESSION_ENDED', message: 'Attendance session has already ended.' };
    }

    if (session.status !== 'ACTIVE') {
      return { valid: false, code: 'SESSION_INACTIVE', message: 'Attendance session is not active.' };
    }

    return { valid: true, session };
  }

  static async validateAssignment(assignmentId) {
    const assignment = await TeachingAssignment.findById(assignmentId);
    if (!assignment) {
      return { valid: false, code: 'ASSIGNMENT_NOT_FOUND', message: 'Teaching assignment not found.' };
    }

    const isAssignmentActive = (assignment.isActive !== false) && (!assignment.status || assignment.status === 'ACTIVE');
    if (!isAssignmentActive) {
      return { valid: false, code: 'ASSIGNMENT_INACTIVE', message: 'Teaching assignment is inactive.' };
    }

    return { valid: true, assignment };
  }

  static async validateEnrollment(studentId, academicYear) {
    const enrollment = await StudentEnrollment.findOne({
      student: studentId,
      academicYear: academicYear,
      status: 'ACTIVE'
    });

    if (!enrollment) {
      return { valid: false, code: 'ENROLLMENT_NOT_FOUND', message: 'No active enrollment found for this academic year.' };
    }

    return { valid: true, enrollment };
  }

  static validateEligibility(enrollment, assignment, session) {
    const enrollmentDeptId = enrollment.department.toString();
    const assignmentDeptId = assignment.department.toString();
    
    const enrollmentBranchId = enrollment.branch.toString();
    const assignmentBranchId = assignment.branch.toString();
    
    const enrollmentSemester = enrollment.semester;
    const assignmentSemester = assignment.semester;

    if (enrollmentDeptId !== assignmentDeptId || 
        enrollmentBranchId !== assignmentBranchId || 
        enrollmentSemester !== assignmentSemester) {
      return { valid: false, code: 'ENROLLMENT_MISMATCH', message: 'Student is not eligible for this session based on branch/semester.' };
    }
    
    // Future expansion: division and batch checks can go here if the session strictly filters by them
    if (session.division && enrollment.division && session.division !== enrollment.division) {
       return { valid: false, code: 'ENROLLMENT_MISMATCH', message: 'Student is not in the correct division.' };
    }

    if (session.batch && enrollment.batch && session.batch !== enrollment.batch) {
       return { valid: false, code: 'ENROLLMENT_MISMATCH', message: 'Student is not in the correct batch.' };
    }

    return { valid: true };
  }

  static async checkDuplicateAttendance(studentId, sessionId) {
    const Attendance = require('../models/Attendance');
    const existing = await Attendance.findOne({ student: studentId, attendanceSession: sessionId });
    
    if (existing) {
      return { valid: false, code: 'DUPLICATE_ATTENDANCE', message: 'Attendance already recorded.' };
    }
    
    return { valid: true, duplicateAttendance: false };
  }
}

module.exports = AttendanceValidationService;
