const Attendance = require('../models/Attendance');
const AttendanceSession = require('../models/AttendanceSession');
const StudentEnrollment = require('../models/StudentEnrollment');
const Subject = require('../models/Subject');
const User = require('../models/User');
const { sendDefaulterWarningEmail } = require('../utils/emailService');

// Helper function to calculate defaulters across cohorts
async function computeDefaulters({ threshold = 75, branch, semester, subjectId } = {}) {
  const enrollmentQuery = {};
  if (branch) enrollmentQuery.branch = branch;
  if (semester) enrollmentQuery.semester = Number(semester);

  // Get active student enrollments
  const enrollments = await StudentEnrollment.find(enrollmentQuery)
    .populate('student', 'name email rollNumber profile guardianEmail')
    .populate('branch', 'name code')
    .lean();

  if (enrollments.length === 0) {
    // If no explicit enrollments, fallback to active students
    const students = await User.find({ role: 'student', isActive: true })
      .select('name email rollNumber profile guardianEmail branch semester')
      .lean();
    return calculateDefaultersForStudents(students, { threshold, subjectId });
  }

  const studentList = enrollments.map(e => ({
    ...e.student,
    branch: e.branch,
    semester: e.semester,
    academicYear: e.academicYear
  }));

  return calculateDefaultersForStudents(studentList, { threshold, subjectId });
}

async function calculateDefaultersForStudents(students, { threshold = 75, subjectId }) {
  const defaulterList = [];

  for (const student of students) {
    if (!student || !student._id) continue;

    const matchQuery = { student: student._id };
    if (subjectId) matchQuery.subject = subjectId;

    // Aggregate attendance count for this student
    const [stats] = await Attendance.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: '$student',
          totalRecorded: { $sum: 1 },
          presentCount: {
            $sum: { $cond: [{ $eq: ['$status', 'PRESENT'] }, 1, 0] }
          },
          excusedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'EXCUSED'] }, 1, 0] }
          },
          absentCount: {
            $sum: { $cond: [{ $eq: ['$status', 'ABSENT'] }, 1, 0] }
          }
        }
      }
    ]);

    const total = stats ? stats.totalRecorded : 0;
    const attended = stats ? (stats.presentCount + stats.excusedCount) : 0;
    const percentage = total > 0 ? Number(((attended / total) * 100).toFixed(2)) : 100;

    if (total > 0 && percentage < threshold) {
      let severity = 'ADVISORY';
      if (percentage < 60) {
        severity = 'CRITICAL';
      } else if (percentage < 70) {
        severity = 'WARNING';
      }

      defaulterList.push({
        student: {
          _id: student._id,
          name: student.name || student.profile?.fullName || 'Student',
          email: student.email,
          rollNumber: student.rollNumber || 'N/A',
          guardianEmail: student.guardianEmail || student.profile?.parentEmail || null
        },
        stats: {
          totalSessions: total,
          presentCount: stats.presentCount,
          excusedCount: stats.excusedCount,
          absentCount: stats.absentCount,
          percentage
        },
        severity,
        deficitSessionsNeeded: Math.ceil(((threshold / 100) * total - attended) / (1 - (threshold / 100)))
      });
    }
  }

  // Sort by lowest percentage first
  return defaulterList.sort((a, b) => a.stats.percentage - b.stats.percentage);
}

// GET /api/v1/reports/defaulters
exports.getDefaulters = async (req, res) => {
  try {
    const { threshold = 75, branch, semester, subjectId } = req.query;
    const defaulters = await computeDefaulters({
      threshold: Number(threshold),
      branch,
      semester,
      subjectId
    });

    const summary = {
      totalDefaulters: defaulters.length,
      criticalCount: defaulters.filter(d => d.severity === 'CRITICAL').length,
      warningCount: defaulters.filter(d => d.severity === 'WARNING').length,
      advisoryCount: defaulters.filter(d => d.severity === 'ADVISORY').length,
      threshold: Number(threshold)
    };

    return res.json({
      success: true,
      summary,
      data: defaulters
    });
  } catch (error) {
    console.error('Defaulters report error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate defaulters report'
    });
  }
};

// POST /api/v1/reports/defaulters/send-warnings
exports.sendDefaulterWarnings = async (req, res) => {
  try {
    const { threshold = 75, branch, semester, subjectId } = req.body;
    const defaulters = await computeDefaulters({
      threshold: Number(threshold),
      branch,
      semester,
      subjectId
    });

    if (defaulters.length === 0) {
      return res.json({
        success: true,
        message: 'No defaulters found below the specified threshold',
        sentCount: 0
      });
    }

    const dispatchResults = [];
    for (const d of defaulters) {
      const emailResult = await sendDefaulterWarningEmail({
        to: d.student.email,
        studentName: d.student.name,
        subjectName: 'Curriculum Aggregate Attendance',
        percentage: d.stats.percentage,
        level: d.severity,
        guardianEmail: d.student.guardianEmail
      });

      dispatchResults.push({
        studentId: d.student._id,
        email: d.student.email,
        percentage: d.stats.percentage,
        severity: d.severity,
        dispatched: true,
        guardianNotified: Boolean(d.severity === 'CRITICAL' && d.student.guardianEmail)
      });
    }

    return res.json({
      success: true,
      message: `Dispatched ${dispatchResults.length} attendance warning advisories successfully`,
      sentCount: dispatchResults.length,
      results: dispatchResults
    });
  } catch (error) {
    console.error('Send warnings error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to dispatch defaulter alerts'
    });
  }
};

