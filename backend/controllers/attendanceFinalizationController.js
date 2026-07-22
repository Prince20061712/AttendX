const AttendanceFinalizationService = require('../services/attendanceFinalizationService');
const { ApiError } = require('../utils/errors');
const AttendanceSession = require('../models/AttendanceSession');

exports.finalizeSession = async (req, res, next) => {
  try {
    const { id: sessionId } = req.params;
    
    const statistics = await AttendanceFinalizationService.finalizeSession(sessionId, req.user);
    
    res.status(200).json({
      success: true,
      status: 'FINALIZED',
      statistics
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
        code: error.statusCode === 403 ? 'UNAUTHORIZED' : (error.statusCode === 400 ? 'BAD_REQUEST' : 'ERROR')
      });
    }
    next(error);
  }
};

exports.getFinalSummary = async (req, res, next) => {
  try {
    const { id: sessionId } = req.params;
    const session = await AttendanceSession.findById(sessionId);
    
    if (!session) {
      return res.status(404).json({ success: false, message: 'Session not found' });
    }
    
    // Auth Check
    AttendanceFinalizationService._checkAuthorization(session, req.user);

    if (session.status !== 'FINALIZED' || !session.finalized) {
      return res.status(400).json({ success: false, message: 'Session is not finalized yet' });
    }
    
    res.status(200).json({
      success: true,
      data: {
        status: session.status,
        finalizedAt: session.finalizedAt,
        finalizedBy: session.finalizedBy,
        statistics: session.finalStatistics
      }
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
};
