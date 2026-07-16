const express = require('express');
const router = express.Router();
const User = require('../../models/User');
const FacultySubject = require('../../models/FacultySubject');
const { authenticate, requireAdmin } = require('../../middleware/auth');

// Apply middleware
router.use(authenticate);
router.use(requireAdmin);

// GET /api/admin/faculty-assignments
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 50, facultyId, branch, year, semester } = req.query;
    
    const query = { isActive: true };
    if (facultyId) query.faculty = facultyId;
    if (branch) query.branch = branch;
    if (year) query.year = parseInt(year);
    if (semester) query.semester = parseInt(semester);

    const assignments = await FacultySubject.find(query)
      .populate('faculty', 'email profile.fullName profile.employeeId profile.department profile.designation')
      .populate('subject', 'name code credits year semester')
      .populate('branch', 'name code')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await FacultySubject.countDocuments(query);

    res.json({
      success: true,
      data: {
        assignments,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get faculty assignments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch faculty assignments'
    });
  }
});

// GET faculty assignments by faculty ID
router.get('/faculty/:facultyId', async (req, res) => {
  try {
    const { facultyId } = req.params;
    
    const assignments = await FacultySubject.find({
      faculty: facultyId,
      isActive: true
    })
    .populate('subject', 'name code credits year semester')
    .populate('branch', 'name code')
    .sort({ year: 1, semester: 1 });

    res.json({
      success: true,
      data: assignments
    });
  } catch (error) {
    console.error('Get faculty assignments by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch faculty assignments'
    });
  }
});

module.exports = router;