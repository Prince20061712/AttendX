const StudentEnrollment = require('../models/StudentEnrollment');
const User = require('../models/User');
const Department = require('../models/Department');
const Branch = require('../models/Branch');
const AuditLog = require('../models/AuditLog');
const mongoose = require('mongoose');

async function syncStudentProfile(studentId) {
  const [student, enrollment] = await Promise.all([
    User.findById(studentId),
    StudentEnrollment.findOne({ student: studentId, status: 'ACTIVE' }).sort({ academicYear: -1, updatedAt: -1 })
  ]);
  if (!student) {
    throw new Error('Enrollment academic references are invalid');
  }

  if (!enrollment) {
    student.profile.branch = undefined;
    student.profile.department = 'General';
    student.profile.semester = 1;
    await student.save({ validateBeforeSave: false });
    return;
  }

  const [department, branch] = await Promise.all([
    Department.findById(enrollment.department),
    Branch.findById(enrollment.branch)
  ]);
  if (!department || !branch || String(branch.department) !== String(department._id)) {
    throw new Error('Enrollment academic references are invalid');
  }

  student.profile.branch = branch._id;
  student.profile.department = department.name;
  student.profile.semester = enrollment.semester;
  await student.save({ validateBeforeSave: false });
}

// Get enrollments with pagination and filters
exports.getEnrollments = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      branch,
      semester,
      division,
      academicYear,
      search
    } = req.query;

    const query = {};

    if (status) query.status = status;
    if (branch && mongoose.Types.ObjectId.isValid(branch)) query.branch = branch;
    if (semester) query.semester = parseInt(semester, 10);
    if (division) query.division = division;
    if (academicYear) query.academicYear = academicYear;

    if (search) {
      // Find matching users first
      const users = await User.find({
        role: 'student',
        $or: [
          { 'profile.fullName': { $regex: search, $options: 'i' } },
          { 'profile.rollNumber': { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } }
        ]
      }).select('_id');
      const userIds = users.map(u => u._id);
      query.student = { $in: userIds };
    }

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const [enrollments, total] = await Promise.all([
      StudentEnrollment.find(query)
        .populate('student', 'email profile.fullName profile.rollNumber')
        .populate('department', 'name code')
        .populate('branch', 'name code')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit, 10))
        .lean(),
      StudentEnrollment.countDocuments(query)
    ]);

    res.json({
      success: true,
      data: enrollments,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        pages: Math.ceil(total / parseInt(limit, 10))
      }
    });
  } catch (error) {
    console.error('Error fetching enrollments:', error);
    res.status(500).json({ success: false, message: 'Error fetching enrollments' });
  }
};

// Create an enrollment
exports.createEnrollment = async (req, res) => {
  try {
    const { student, department, branch, semester, division, batch, academicYear } = req.body;

    if (!student || !department || !branch || !semester || !academicYear) {
      return res.status(400).json({ success: false, message: 'Missing required fields' });
    }

    // Verify student exists and is active
    const user = await User.findOne({ _id: student, role: 'student', isActive: true });
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or inactive student' });
    }

    const [departmentDoc, branchDoc] = await Promise.all([
      Department.findById(department),
      Branch.findById(branch)
    ]);
    if (!departmentDoc?.isActive || !branchDoc?.isActive
      || String(branchDoc.department) !== String(departmentDoc._id)) {
      return res.status(400).json({ success: false, message: 'Select an active branch belonging to the selected department' });
    }

    // Check if active enrollment exists for this academic year
    const existing = await StudentEnrollment.findOne({
      student,
      academicYear,
      status: 'ACTIVE'
    });

    if (existing) {
      return res.status(400).json({ success: false, message: 'Duplicate active enrollment: Student already has an active enrollment for this academic year' });
    }

    const enrollment = new StudentEnrollment({
      student,
      department,
      branch,
      semester,
      division: division || 'A',
      batch: batch || 'B1',
      academicYear,
      createdBy: req.user.id
    });

    await enrollment.save();
    await syncStudentProfile(enrollment.student);

    await AuditLog.create({
      action: 'enrollment_created',
      performedBy: req.user.id,
      targetUser: student,
      reason: 'Admin created student enrollment',
      metadata: { enrollmentId: enrollment._id, academicYear },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(201).json({
      success: true,
      message: 'Enrollment created successfully',
      data: enrollment
    });
  } catch (error) {
    console.error('Error creating enrollment:', error);
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Duplicate active enrollment found' });
    }
    res.status(500).json({ success: false, message: 'Error creating enrollment' });
  }
};

// Get single enrollment
exports.getEnrollment = async (req, res) => {
  try {
    const enrollment = await StudentEnrollment.findById(req.params.id)
      .populate('student', 'email profile.fullName profile.rollNumber')
      .populate('department', 'name code')
      .populate('branch', 'name code')
      .populate('createdBy', 'profile.fullName')
      .populate('updatedBy', 'profile.fullName');

    if (!enrollment) {
      return res.status(404).json({ success: false, message: 'Enrollment not found' });
    }

    res.json({ success: true, data: enrollment });
  } catch (error) {
    console.error('Error fetching enrollment:', error);
    res.status(500).json({ success: false, message: 'Error fetching enrollment' });
  }
};

// Update enrollment
exports.updateEnrollment = async (req, res) => {
  try {
    const { department, branch, semester, division, batch, academicYear } = req.body;
    
    const enrollment = await StudentEnrollment.findById(req.params.id);
    if (!enrollment) {
      return res.status(404).json({ success: false, message: 'Enrollment not found' });
    }

    const nextDepartment = department || enrollment.department;
    const nextBranch = branch || enrollment.branch;
    const [departmentDoc, branchDoc] = await Promise.all([
      Department.findById(nextDepartment),
      Branch.findById(nextBranch)
    ]);
    if (!departmentDoc?.isActive || !branchDoc?.isActive
      || String(branchDoc.department) !== String(departmentDoc._id)) {
      return res.status(400).json({ success: false, message: 'Select an active branch belonging to the selected department' });
    }

    if (department) enrollment.department = department;
    if (branch) enrollment.branch = branch;
    if (semester) enrollment.semester = semester;
    if (division) enrollment.division = division;
    if (batch) enrollment.batch = batch;
    if (academicYear) enrollment.academicYear = academicYear;
    
    enrollment.updatedBy = req.user.id;
    await enrollment.save();
    if (enrollment.status === 'ACTIVE') await syncStudentProfile(enrollment.student);

    await AuditLog.create({
      action: 'enrollment_updated',
      performedBy: req.user.id,
      targetUser: enrollment.student,
      reason: 'Admin updated student enrollment',
      metadata: { enrollmentId: enrollment._id },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({
      success: true,
      message: 'Enrollment updated successfully',
      data: enrollment
    });
  } catch (error) {
    console.error('Error updating enrollment:', error);
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Update causes duplicate active enrollment' });
    }
    res.status(500).json({ success: false, message: 'Error updating enrollment' });
  }
};

// Deactivate enrollment
exports.deactivateEnrollment = async (req, res) => {
  try {
    const enrollment = await StudentEnrollment.findById(req.params.id);
    if (!enrollment) {
      return res.status(404).json({ success: false, message: 'Enrollment not found' });
    }

    if (enrollment.status === 'INACTIVE') {
      return res.status(400).json({ success: false, message: 'Already inactive' });
    }

    enrollment.status = 'INACTIVE';
    enrollment.updatedBy = req.user.id;
    await enrollment.save();
    await syncStudentProfile(enrollment.student);

    await AuditLog.create({
      action: 'enrollment_deactivated',
      performedBy: req.user.id,
      targetUser: enrollment.student,
      reason: 'Admin deactivated student enrollment',
      metadata: { enrollmentId: enrollment._id },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ success: true, message: 'Enrollment deactivated', data: enrollment });
  } catch (error) {
    console.error('Error deactivating enrollment:', error);
    res.status(500).json({ success: false, message: 'Error deactivating enrollment' });
  }
};

// Reactivate enrollment
exports.reactivateEnrollment = async (req, res) => {
  try {
    const enrollment = await StudentEnrollment.findById(req.params.id);
    if (!enrollment) {
      return res.status(404).json({ success: false, message: 'Enrollment not found' });
    }

    if (enrollment.status === 'ACTIVE') {
      return res.status(400).json({ success: false, message: 'Already active' });
    }

    const [departmentDoc, branchDoc] = await Promise.all([
      Department.findById(enrollment.department),
      Branch.findById(enrollment.branch)
    ]);
    if (!departmentDoc?.isActive || !branchDoc?.isActive
      || String(branchDoc.department) !== String(departmentDoc._id)) {
      return res.status(400).json({ success: false, message: 'The enrollment references an inactive or mismatched academic structure' });
    }

    // Check for existing active enrollment in the same academic year
    const existing = await StudentEnrollment.findOne({
      student: enrollment.student,
      academicYear: enrollment.academicYear,
      status: 'ACTIVE'
    });

    if (existing) {
      return res.status(400).json({ success: false, message: 'Cannot reactivate. Student already has an active enrollment for this academic year.' });
    }

    enrollment.status = 'ACTIVE';
    enrollment.updatedBy = req.user.id;
    await enrollment.save();
    await syncStudentProfile(enrollment.student);

    await AuditLog.create({
      action: 'enrollment_reactivated',
      performedBy: req.user.id,
      targetUser: enrollment.student,
      reason: 'Admin reactivated student enrollment',
      metadata: { enrollmentId: enrollment._id },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ success: true, message: 'Enrollment reactivated', data: enrollment });
  } catch (error) {
    console.error('Error reactivating enrollment:', error);
    res.status(500).json({ success: false, message: 'Error reactivating enrollment' });
  }
};
