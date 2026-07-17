const User = require('../models/User');
const Department = require('../models/Department');
const Branch = require('../models/Branch');
const Subject = require('../models/Subject');
const TeachingAssignment = require('../models/TeachingAssignment');
const AuditLog = require('../models/AuditLog');
const csvExporter = require('../utils/csvExporter');
const mongoose = require('mongoose');

// Helper to sanitize dynamic string matching regexes
function getRegexQuery(searchStr) {
  if (!searchStr) return null;
  return { $regex: new RegExp(searchStr.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&'), 'i') };
}

// Helper to construct date ranges
function buildDateRangeQuery(startDate, endDate) {
  const query = {};
  if (startDate) query.$gte = new Date(startDate);
  if (endDate) query.$lte = new Date(endDate);
  return Object.keys(query).length > 0 ? query : null;
}

// GET /api/v1/admin/reports/overview
exports.getOverviewReport = async (req, res) => {
  try {
    const [
      totalUsers,
      students,
      faculty,
      admins,
      pendingApprovals,
      rejectedAccounts,
      lockedAccounts,
      inactiveAccounts,
      departments,
      branches,
      subjects,
      teachingAssignments
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'faculty' }),
      User.countDocuments({ role: 'admin' }),
      User.countDocuments({ isPending: true }),
      User.countDocuments({ isRejected: true }),
      User.countDocuments({ accountLockedUntil: { $gt: new Date() } }),
      User.countDocuments({ isActive: false }),
      Department.countDocuments({}),
      Branch.countDocuments({}),
      Subject.countDocuments({}),
      TeachingAssignment.countDocuments({})
    ]);

    // Unique academic years session count from subjects model
    const academicYearsList = await Subject.distinct('academicYear');

    // Recent activity metrics
    const recentRegistrations = await User.find({ isPending: false })
      .select('email role profile.fullName createdAt')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    const recentAssignments = await TeachingAssignment.find({})
      .populate('faculty', 'email profile.fullName')
      .populate('subject', 'name code')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    const recentAuditLogs = await AuditLog.find({})
      .populate('performedBy', 'email name')
      .populate('targetUser', 'email name')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    return res.json({
      success: true,
      data: {
        summary: {
          totalUsers,
          students,
          faculty,
          admins,
          pendingApprovals,
          rejectedAccounts,
          lockedAccounts,
          inactiveAccounts,
          departments,
          branches,
          subjects,
          teachingAssignments,
          academicYears: academicYearsList.length
        },
        recentActivity: {
          recentRegistrations,
          recentAssignments,
          recentAuditLogs
        },
        databaseStatus: 'connected',
        serverTime: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Overview report error:', error);
    return res.status(500).json({ success: false, message: 'Error generating overview metrics.' });
  }
};

// GET /api/v1/admin/reports/users
exports.getUsersReport = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      role,
      department,
      branch,
      semester,
      status,
      search,
      startDate,
      endDate,
      format
    } = req.query;

    const query = {};

    if (role) query.role = role;
    if (semester) query['profile.semester'] = parseInt(semester);
    if (branch) query['profile.branch'] = branch;

    // Resolve branches for a department filter first if provided
    if (department) {
      if (role === 'student') {
        const branches = await Branch.find({ department }).select('_id');
        query['profile.branch'] = { $in: branches.map(b => b._id) };
      } else {
        query['profile.department'] = department; // Exact matches for Faculty/Admin dept name/code
      }
    }

    if (status) {
      if (status === 'active') {
        query.isActive = true;
        query.isPending = false;
        query.isRejected = false;
      } else if (status === 'inactive') {
        query.isActive = false;
      } else if (status === 'pending') {
        query.isPending = true;
      } else if (status === 'rejected') {
        query.isRejected = true;
      } else if (status === 'locked') {
        query.accountLockedUntil = { $gt: new Date() };
      }
    }

    if (search) {
      const searchRegex = getRegexQuery(search);
      query.$or = [
        { email: searchRegex },
        { 'profile.fullName': searchRegex },
        { 'profile.rollNumber': searchRegex },
        { 'profile.employeeId': searchRegex }
      ];
    }

    const dateRange = buildDateRangeQuery(startDate, endDate);
    if (dateRange) query.createdAt = dateRange;

    // Secure select mapping projection
    const selectFields = 'email role profile.fullName profile.rollNumber profile.employeeId profile.department profile.semester academicInfo.year isActive isPending isRejected accountLockedUntil createdAt';

    if (format === 'csv') {
      const users = await User.find(query)
        .select(selectFields)
        .populate({ path: 'profile.branch', select: 'name code' })
        .sort({ createdAt: -1 })
        .lean();

      const csvHeaders = [
        { label: 'Full Name', key: 'profile.fullName' },
        { label: 'Email', key: 'email' },
        { label: 'Role', key: 'role' },
        { label: 'Semester', key: 'profile.semester' },
        { label: 'Employee/Roll ID', key: 'profile.employeeId' },
        { label: 'Department', key: 'profile.department' },
        { label: 'Status', key: 'isActive' },
        { label: 'Created At', key: 'createdAt' }
      ];

      // Format simple status string for rows
      const rows = users.map(u => {
        let uStatus = 'Active';
        if (u.isPending) uStatus = 'Pending';
        else if (u.isRejected) uStatus = 'Rejected';
        else if (u.accountLockedUntil && new Date(u.accountLockedUntil) > new Date()) uStatus = 'Locked';
        else if (!u.isActive) uStatus = 'Inactive';
        
        return {
          ...u,
          isActive: uStatus
        };
      });

      const csv = csvExporter.convertToCSV(rows, csvHeaders);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="users_report.csv"');
      return res.send(csv);
    }

    // Default Paginated JSON
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [users, total] = await Promise.all([
      User.find(query)
        .select(selectFields)
        .populate({ path: 'profile.branch', select: 'name code' })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      User.countDocuments(query)
    ]);

    return res.json({
      success: true,
      data: {
        users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('Users report error:', error);
    return res.status(500).json({ success: false, message: 'Error retrieving users report.' });
  }
};

// GET /api/v1/admin/reports/academic
exports.getAcademicReport = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      department,
      branch,
      semester,
      status,
      search,
      format
    } = req.query;

    const query = {};

    if (branch) query.branch = branch;
    if (semester) query.semester = parseInt(semester);
    if (status !== undefined && status !== '') query.isActive = status === 'true';

    if (department) {
      const branches = await Branch.find({ department }).select('_id');
      query.branch = { $in: branches.map(b => b._id) };
    }

    if (search) {
      const searchRegex = getRegexQuery(search);
      query.$or = [
        { name: searchRegex },
        { code: searchRegex }
      ];
    }

    if (format === 'csv') {
      const subjects = await Subject.find(query)
        .populate({
          path: 'branch',
          select: 'name code department',
          populate: { path: 'department', select: 'name code' }
        })
        .sort({ code: 1 })
        .lean();

      const csvHeaders = [
        { label: 'Subject Name', key: 'name' },
        { label: 'Subject Code', key: 'code' },
        { label: 'Branch Code', key: 'branch.code' },
        { label: 'Department Name', key: 'branch.department.name' },
        { label: 'Year', key: 'year' },
        { label: 'Semester', key: 'semester' },
        { label: 'Credits', key: 'credits' },
        { label: 'Status', key: 'isActive' }
      ];

      const rows = subjects.map(s => ({
        ...s,
        isActive: s.isActive ? 'Active' : 'Inactive'
      }));

      const csv = csvExporter.convertToCSV(rows, csvHeaders);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="academic_report.csv"');
      return res.send(csv);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [subjects, total] = await Promise.all([
      Subject.find(query)
        .populate({
          path: 'branch',
          select: 'name code department',
          populate: { path: 'department', select: 'name code' }
        })
        .sort({ code: 1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Subject.countDocuments(query)
    ]);

    return res.json({
      success: true,
      data: {
        subjects,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('Academic report error:', error);
    return res.status(500).json({ success: false, message: 'Error retrieving academic report.' });
  }
};

// GET /api/v1/admin/reports/assignments
exports.getAssignmentsReport = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      faculty,
      department,
      branch,
      semester,
      academicYear,
      status,
      format
    } = req.query;

    const query = {};

    if (faculty) query.faculty = faculty;
    if (department) query.department = department;
    if (branch) query.branch = branch;
    if (semester) query.semester = parseInt(semester);
    if (academicYear) query.academicYear = academicYear;
    if (status) query.isActive = status === 'active';

    if (format === 'csv') {
      const assignments = await TeachingAssignment.find(query)
        .populate('faculty', 'email profile.fullName')
        .populate('department', 'name code')
        .populate('branch', 'name code')
        .populate('subject', 'name code')
        .sort({ createdAt: -1 })
        .lean();

      const csvHeaders = [
        { label: 'Faculty Name', key: 'faculty.profile.fullName' },
        { label: 'Faculty Email', key: 'faculty.email' },
        { label: 'Department', key: 'department.name' },
        { label: 'Branch', key: 'branch.code' },
        { label: 'Subject Name', key: 'subject.name' },
        { label: 'Subject Code', key: 'subject.code' },
        { label: 'Semester', key: 'semester' },
        { label: 'Session', key: 'academicYear' },
        { label: 'Room Location', key: 'room' },
        { label: 'Division', key: 'division' },
        { label: 'Batch', key: 'batch' },
        { label: 'Status', key: 'isActive' }
      ];

      const rows = assignments.map(a => ({
        ...a,
        isActive: a.isActive ? 'Active' : 'Inactive'
      }));

      const csv = csvExporter.convertToCSV(rows, csvHeaders);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="assignments_report.csv"');
      return res.send(csv);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [assignments, total] = await Promise.all([
      TeachingAssignment.find(query)
        .populate('faculty', 'email profile.fullName')
        .populate('department', 'name code')
        .populate('branch', 'name code')
        .populate('subject', 'name code')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      TeachingAssignment.countDocuments(query)
    ]);

    return res.json({
      success: true,
      data: {
        assignments,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('Assignments report error:', error);
    return res.status(500).json({ success: false, message: 'Error retrieving assignments report.' });
  }
};

// GET /api/v1/admin/reports/lifecycle
exports.getLifecycleReport = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      action,
      startDate,
      endDate,
      format
    } = req.query;

    const query = {};
    if (action) {
      query.action = action;
    } else {
      query.action = { $in: ['approve', 'reject', 'deactivate', 'reactivate', 'lock', 'unlock'] };
    }

    const dateRange = buildDateRangeQuery(startDate, endDate);
    if (dateRange) query.createdAt = dateRange;

    if (format === 'csv') {
      const logs = await AuditLog.find(query)
        .populate('performedBy', 'email profile.fullName')
        .populate('targetUser', 'email profile.fullName')
        .sort({ createdAt: -1 })
        .lean();

      const csvHeaders = [
        { label: 'Action Event', key: 'action' },
        { label: 'Admin Name', key: 'performedBy.profile.fullName' },
        { label: 'Admin Email', key: 'performedBy.email' },
        { label: 'Target Name', key: 'targetUser.profile.fullName' },
        { label: 'Target Email', key: 'targetUser.email' },
        { label: 'Reason/Details', key: 'reason' },
        { label: 'IP Address', key: 'ipAddress' },
        { label: 'Timestamp', key: 'createdAt' }
      ];

      const csv = csvExporter.convertToCSV(logs, csvHeaders);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="lifecycle_report.csv"');
      return res.send(csv);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [logs, total] = await Promise.all([
      AuditLog.find(query)
        .populate('performedBy', 'email profile.fullName')
        .populate('targetUser', 'email profile.fullName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      AuditLog.countDocuments(query)
    ]);

    // Top performing admins aggregate summary
    const topAdmins = await AuditLog.aggregate([
      { $match: { action: { $in: ['approve', 'reject', 'deactivate', 'reactivate', 'lock', 'unlock'] } } },
      { $group: { _id: '$performedBy', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'adminInfo' } },
      { $unwind: '$adminInfo' },
      {
        $project: {
          count: 1,
          name: { $ifNull: ['$adminInfo.profile.fullName', '$adminInfo.name'] },
          email: '$adminInfo.email'
        }
      }
    ]);

    return res.json({
      success: true,
      data: {
        logs,
        topAdmins,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('Lifecycle report error:', error);
    return res.status(500).json({ success: false, message: 'Error retrieving lifecycle reports.' });
  }
};

// GET /api/v1/admin/reports/system
exports.getSystemReport = async (req, res) => {
  try {
    const { format } = req.query;

    const dbConnected = mongoose.connection.readyState === 1;

    const collectionStats = dbConnected ? {
      users: await User.countDocuments({}),
      departments: await Department.countDocuments({}),
      branches: await Branch.countDocuments({}),
      subjects: await Subject.countDocuments({}),
      teachingAssignments: await TeachingAssignment.countDocuments({}),
      auditLogs: await AuditLog.countDocuments({})
    } : { users: 0, departments: 0, branches: 0, subjects: 0, teachingAssignments: 0, auditLogs: 0 };

    const uptimeSeconds = process.uptime();
    const memory = process.memoryUsage();

    const systemMetrics = {
      status: 'healthy',
      uptime: uptimeSeconds,
      memory: {
        used: Math.round(memory.heapUsed / 1024 / 1024),
        total: Math.round(memory.heapTotal / 1024 / 1024)
      },
      database: dbConnected ? 'connected' : 'disconnected',
      collections: collectionStats
    };

    if (format === 'csv') {
      const flatStats = [
        { Metric: 'System Status', Value: systemMetrics.status },
        { Metric: 'Uptime (seconds)', Value: systemMetrics.uptime },
        { Metric: 'Heap Used Memory (MB)', Value: systemMetrics.memory.used },
        { Metric: 'Heap Total Memory (MB)', Value: systemMetrics.memory.total },
        { Metric: 'Database Status', Value: systemMetrics.database },
        { Metric: 'Collections Count - Users', Value: collectionStats.users },
        { Metric: 'Collections Count - Departments', Value: collectionStats.departments },
        { Metric: 'Collections Count - Branches', Value: collectionStats.branches },
        { Metric: 'Collections Count - Subjects', Value: collectionStats.subjects },
        { Metric: 'Collections Count - TeachingAssignments', Value: collectionStats.teachingAssignments },
        { Metric: 'Collections Count - AuditLogs', Value: collectionStats.auditLogs }
      ];

      const csv = csvExporter.convertToCSV(flatStats, [
        { label: 'System Metric Name', key: 'Metric' },
        { label: 'Value', key: 'Value' }
      ]);

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="system_health_report.csv"');
      return res.send(csv);
    }

    return res.json({
      success: true,
      data: systemMetrics
    });
  } catch (error) {
    console.error('System report error:', error);
    return res.status(500).json({ success: false, message: 'Error compiling system health report.' });
  }
};

// ==================== CHART ENDPOINTS ====================

// GET /api/v1/admin/reports/charts/users-by-role
exports.getUsersByRole = async (req, res) => {
  try {
    const data = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } },
      { $project: { name: '$_id', value: '$count', _id: 0 } }
    ]);
    return res.json({ success: true, data });
  } catch (error) {
    console.error('Users by role chart error:', error);
    return res.status(500).json({ success: false, message: 'Error generating chart data.' });
  }
};

// GET /api/v1/admin/reports/charts/users-by-dept
exports.getUsersByDept = async (req, res) => {
  try {
    const data = await User.aggregate([
      { $lookup: { from: 'branches', localField: 'profile.branch', foreignField: '_id', as: 'branchInfo' } },
      { $unwind: { path: '$branchInfo', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'departments', localField: 'branchInfo.department', foreignField: '_id', as: 'deptInfo' } },
      { $unwind: { path: '$deptInfo', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          dept: {
            $cond: {
              if: { $eq: ['$role', 'student'] },
              then: { $ifNull: ['$deptInfo.name', 'General'] },
              else: { $ifNull: ['$profile.department', 'Administration'] }
            }
          }
        }
      },
      { $group: { _id: '$dept', count: { $sum: 1 } } },
      { $project: { name: '$_id', value: '$count', _id: 0 } }
    ]);
    return res.json({ success: true, data });
  } catch (error) {
    console.error('Users by dept chart error:', error);
    return res.status(500).json({ success: false, message: 'Error generating chart data.' });
  }
};

// GET /api/v1/admin/reports/charts/faculty-by-dept
exports.getFacultyByDept = async (req, res) => {
  try {
    const data = await User.aggregate([
      { $match: { role: 'faculty' } },
      { $group: { _id: '$profile.department', count: { $sum: 1 } } },
      { $project: { name: '$_id', value: '$count', _id: 0 } }
    ]);
    return res.json({ success: true, data });
  } catch (error) {
    console.error('Faculty by dept chart error:', error);
    return res.status(500).json({ success: false, message: 'Error generating chart data.' });
  }
};

// GET /api/v1/admin/reports/charts/subjects-by-branch
exports.getSubjectsByBranch = async (req, res) => {
  try {
    const data = await Subject.aggregate([
      { $lookup: { from: 'branches', localField: 'branch', foreignField: '_id', as: 'branchInfo' } },
      { $unwind: '$branchInfo' },
      { $group: { _id: '$branchInfo.code', count: { $sum: 1 } } },
      { $project: { name: '$_id', value: '$count', _id: 0 } }
    ]);
    return res.json({ success: true, data });
  } catch (error) {
    console.error('Subjects by branch chart error:', error);
    return res.status(500).json({ success: false, message: 'Error generating chart data.' });
  }
};

// GET /api/v1/admin/reports/charts/assignments-by-semester
exports.getAssignmentsBySemester = async (req, res) => {
  try {
    const data = await TeachingAssignment.aggregate([
      { $group: { _id: '$semester', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { name: { $concat: ['Semester ', { $toString: '$_id' }] }, value: '$count', _id: 0 } }
    ]);
    return res.json({ success: true, data });
  } catch (error) {
    console.error('Assignments by semester chart error:', error);
    return res.status(500).json({ success: false, message: 'Error generating chart data.' });
  }
};

// GET /api/v1/admin/reports/charts/assignments-by-dept
exports.getAssignmentsByDept = async (req, res) => {
  try {
    const data = await TeachingAssignment.aggregate([
      { $lookup: { from: 'departments', localField: 'department', foreignField: '_id', as: 'deptInfo' } },
      { $unwind: '$deptInfo' },
      { $group: { _id: '$deptInfo.name', count: { $sum: 1 } } },
      { $project: { name: '$_id', value: '$count', _id: 0 } }
    ]);
    return res.json({ success: true, data });
  } catch (error) {
    console.error('Assignments by dept chart error:', error);
    return res.status(500).json({ success: false, message: 'Error generating chart data.' });
  }
};

// GET /api/v1/admin/reports/charts/registrations-per-month
exports.getRegistrationsPerMonth = async (req, res) => {
  try {
    const data = await User.aggregate([
      { $match: { createdAt: { $gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { name: '$_id', value: '$count', _id: 0 } }
    ]);
    return res.json({ success: true, data });
  } catch (error) {
    console.error('Registrations per month chart error:', error);
    return res.status(500).json({ success: false, message: 'Error generating chart data.' });
  }
};

// GET /api/v1/admin/reports/charts/approvals-per-month
exports.getApprovalsPerMonth = async (req, res) => {
  try {
    const data = await AuditLog.aggregate([
      { $match: { action: 'approve', createdAt: { $gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { name: '$_id', value: '$count', _id: 0 } }
    ]);
    return res.json({ success: true, data });
  } catch (error) {
    console.error('Approvals per month chart error:', error);
    return res.status(500).json({ success: false, message: 'Error generating chart data.' });
  }
};

// GET /api/v1/admin/reports/charts/rejections-per-month
exports.getRejectionsPerMonth = async (req, res) => {
  try {
    const data = await AuditLog.aggregate([
      { $match: { action: 'reject', createdAt: { $gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { name: '$_id', value: '$count', _id: 0 } }
    ]);
    return res.json({ success: true, data });
  } catch (error) {
    console.error('Rejections per month chart error:', error);
    return res.status(500).json({ success: false, message: 'Error generating chart data.' });
  }
};

// GET /api/v1/admin/reports/charts/account-status
exports.getAccountStatusDistribution = async (req, res) => {
  try {
    const [active, inactive, pending, rejected, locked] = await Promise.all([
      User.countDocuments({ isActive: true, isPending: false, isRejected: false }),
      User.countDocuments({ isActive: false }),
      User.countDocuments({ isPending: true }),
      User.countDocuments({ isRejected: true }),
      User.countDocuments({ accountLockedUntil: { $gt: new Date() } })
    ]);

    const data = [
      { name: 'Active', value: active },
      { name: 'Inactive', value: inactive },
      { name: 'Pending', value: pending },
      { name: 'Rejected', value: rejected },
      { name: 'Locked', value: locked }
    ];

    return res.json({ success: true, data });
  } catch (error) {
    console.error('Account status distribution chart error:', error);
    return res.status(500).json({ success: false, message: 'Error generating chart data.' });
  }
};
