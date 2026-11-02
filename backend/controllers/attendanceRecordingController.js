const AttendanceRecordingService = require('../services/attendanceRecordingService');

exports.markAttendance = async (req, res, next) => {
  try {
    const { token, location, faceDescriptor, livenessVerified, deviceFingerprint } = req.body;
    const clientDeviceFingerprint = req.header('X-Device-Fingerprint') || deviceFingerprint;
    const studentId = req.user._id || req.user.id;

    if (!token) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_TOKEN',
        message: 'No QR token provided in the request body.'
      });
    }

    const result = await AttendanceRecordingService.recordAttendance(token, studentId, {
      location,
      faceDescriptor,
      livenessVerified,
      deviceFingerprint: clientDeviceFingerprint
    });

    const statusCode = result.success ? 201 : 400; // 201 Created for success

    return res.status(statusCode).json(result);
  } catch (error) {
    console.error('Error in markAttendance controller:', error);
    return res.status(500).json({
      success: false,
      code: 'INTERNAL_ERROR',
      message: 'An internal server error occurred.'
    });
  }
};
