const AttendanceMonitoringService = require('../services/attendanceMonitoringService');
const { ApiError } = require('../utils/errors');

exports.getSessionSummary = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = req.user;
    const summary = await AttendanceMonitoringService.getSessionSummary(id, user);
    res.status(200).json({ success: true, data: summary });
  } catch (error) {
    if (error instanceof ApiError) {
      res.status(error.statusCode).json({ success: false, message: error.message });
    } else {
      next(error);
    }
  }
};

exports.getStudentList = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = req.user;
    const query = req.query; // search, status, page, limit, sortBy, sortOrder
    const result = await AttendanceMonitoringService.getStudentList(id, user, query);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    if (error instanceof ApiError) {
      res.status(error.statusCode).json({ success: false, message: error.message });
    } else {
      next(error);
    }
  }
};

exports.getRecentFeed = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = req.user;
    const feed = await AttendanceMonitoringService.getRecentFeed(id, user);
    res.status(200).json({ success: true, data: feed });
  } catch (error) {
    if (error instanceof ApiError) {
      res.status(error.statusCode).json({ success: false, message: error.message });
    } else {
      next(error);
    }
  }
};
