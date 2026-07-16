const Attendance = require('../models/Attendance');
const QRCode = require('../models/QRCode');
const User = require('../models/User');
const Subject = require('../models/Subject');

exports.getAttendanceStats = async (req, res) => {
  try {
    const { startDate, endDate, branch, year, semester, subject } = req.query;
    const filter = {};

    // Build filter based on query parameters
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }

    if (branch) {
      const students = await User.find({ 
        'profile.branch': branch, 
        role: 'student' 
      }).select('_id');
      filter.student = { $in: students.map(s => s._id) };
    }

    if (year) {
      const students = await User.find({ 
        'profile.year': parseInt(year), 
        role: 'student' 
      }).select('_id');
      filter.student = { $in: students.map(s => s._id) };
    }

    if (semester) {
      const subjects = await Subject.find({ 
        semester: parseInt(semester) 
      }).select('_id');
      filter.subject = { $in: subjects.map(s => s._id) };
    }

    if (subject) {
      filter.subject = subject;
    }

    // Get attendance statistics
    const stats = await Attendance.aggregate([
      { $match: filter },
      {
        $group: {
          _id: {
            year: { $year: '$date' },
            month: { $month: '$date' },
            day: { $dayOfMonth: '$date' }
          },
          total: { $sum: 1 },
          present: {
            $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] }
          },
          absent: {
            $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] }
          },
          late: {
            $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] }
          }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
    ]);

    // Get branch-wise statistics if no branch filter
    let branchStats = [];
    if (!branch) {
      branchStats = await Attendance.aggregate([
        { $match: filter },
        {
          $lookup: {
            from: 'users',
            localField: 'student',
            foreignField: '_id',
            as: 'studentData'
          }
        },
        { $unwind: '$studentData' },
        {
          $group: {
            _id: '$studentData.profile.branch',
            total: { $sum: 1 },
            present: {
              $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] }
            }
          }
        },
        {
          $project: {
            branch: '$_id',
            total: 1,
            present: 1,
            percentage: {
              $cond: [
                { $eq: ['$total', 0] },
                0,
                { $multiply: [{ $divide: ['$present', '$total'] }, 100] }
            ]
            }
          }
        }
      ]);
    }

    res.json({
      success: true,
      data: {
        dailyStats: stats,
        branchStats,
        totalRecords: stats.reduce((sum, day) => sum + day.total, 0),
        totalPresent: stats.reduce((sum, day) => sum + day.present, 0),
        overallPercentage: stats.reduce((sum, day) => sum + day.total, 0) > 0 
          ? Math.round((stats.reduce((sum, day) => sum + day.present, 0) / 
            stats.reduce((sum, day) => sum + day.total, 0)) * 100)
          : 0
      }
    });

  } catch (error) {
    console.error('Get attendance stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching attendance statistics'
    });
  }
};

exports.exportAttendance = async (req, res) => {
  try {
    const { format = 'csv', startDate, endDate, branch, year, semester, subject } = req.query;
    const filter = {};

    // Build filter based on query parameters
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }

    if (branch) {
      const students = await User.find({ 
        'profile.branch': branch, 
        role: 'student' 
      }).select('_id');
      filter.student = { $in: students.map(s => s._id) };
    }

    if (year) {
      const students = await User.find({ 
        'profile.year': parseInt(year), 
        role: 'student' 
      }).select('_id');
      filter.student = { $in: students.map(s => s._id) };
    }

    if (semester) {
      const subjects = await Subject.find({ 
        semester: parseInt(semester) 
      }).select('_id');
      filter.subject = { $in: subjects.map(s => s._id) };
    }

    if (subject) {
      filter.subject = subject;
    }

    // Get attendance data with populated fields
    const attendanceData = await Attendance.find(filter)
      .populate('student', 'profile.fullName profile.rollNumber email profile.branch profile.year profile.semester')
      .populate('subject', 'name code')
      .populate('faculty', 'profile.fullName')
      .sort({ date: 1 })
      .lean();

    if (format === 'csv') {
      // Convert to CSV format
      const csvData = convertToCSV(attendanceData);
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=attendance.csv');
      res.send(csvData);
    } else if (format === 'json') {
      res.json({
        success: true,
        data: attendanceData
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Unsupported format. Use "csv" or "json"'
      });
    }

  } catch (error) {
    console.error('Export attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error exporting attendance data'
    });
  }
};

exports.getAttendanceTrends = async (req, res) => {
  try {
    const { period = 'month', branch, year, subject } = req.query;
    const dateRange = getDateRange(period);
    const filter = { date: { $gte: dateRange.start, $lte: dateRange.end } };

    if (branch) {
      const students = await User.find({ 
        'profile.branch': branch, 
        role: 'student' 
      }).select('_id');
      filter.student = { $in: students.map(s => s._id) };
    }

    if (year) {
      const students = await User.find({ 
        'profile.year': parseInt(year), 
        role: 'student' 
      }).select('_id');
      filter.student = { $in: students.map(s => s._id) };
    }

    if (subject) {
      filter.subject = subject;
    }

    const trends = await Attendance.aggregate([
      { $match: filter },
      {
        $group: {
          _id: {
            year: { $year: '$date' },
            month: { $month: '$date' },
            week: { $week: '$date' },
            day: { $dayOfMonth: '$date' }
          },
          total: { $sum: 1 },
          present: {
            $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] }
          }
        }
      },
      {
        $project: {
          date: {
            $dateFromParts: {
              year: '$_id.year',
              month: '$_id.month',
              day: '$_id.day'
            }
          },
          total: 1,
          present: 1,
          percentage: {
            $cond: [
              { $eq: ['$total', 0] },
              0,
              { $multiply: [{ $divide: ['$present', '$total'] }, 100] }
            ]
          }
        }
      },
      { $sort: { date: 1 } }
    ]);

    res.json({
      success: true,
      data: trends
    });

  } catch (error) {
    console.error('Get attendance trends error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching attendance trends'
    });
  }
};

// Helper function to convert attendance data to CSV
function convertToCSV(attendanceData) {
  const headers = [
    'Date',
    'Student Name',
    'Roll Number',
    'Email',
    'Branch',
    'Year',
    'Semester',
    'Subject',
    'Subject Code',
    'Faculty',
    'Status',
    'Marked By',
    'Face Verified',
    'Location'
  ];

  const rows = attendanceData.map(record => [
    record.date.toISOString().split('T')[0],
    record.student.profile.fullName,
    record.student.profile.rollNumber || '',
    record.student.email,
    record.student.profile.branch,
    record.student.profile.year,
    record.student.profile.semester,
    record.subject.name,
    record.subject.code,
    record.faculty.profile.fullName,
    record.status,
    record.markedBy,
    record.faceVerified ? 'Yes' : 'No',
    record.location ? `${record.location.coordinates[1]}, ${record.location.coordinates[0]}` : ''
  ]);

  return [headers, ...rows].map(row => row.join(',')).join('\n');
}

// Helper function to get date range
function getDateRange(period) {
  const now = new Date();
  const start = new Date();
  
  switch (period) {
    case 'week':
      start.setDate(now.getDate() - 7);
      break;
    case 'month':
      start.setMonth(now.getMonth() - 1);
      break;
    case 'quarter':
      start.setMonth(now.getMonth() - 3);
      break;
    case 'year':
      start.setFullYear(now.getFullYear() - 1);
      break;
    default:
      start.setMonth(now.getMonth() - 1);
  }
  
  return { start, end: now };
}