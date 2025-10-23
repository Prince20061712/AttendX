const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');

// All student routes require authentication and student role
router.use(authenticate);
router.use(requireRole('student'));

// ==================== STUDENT DASHBOARD ====================
router.get('/dashboard', async (req, res) => {
  try {
    console.log('📊 Student dashboard accessed by:', req.user.email);
    
    const studentData = {
      studentName: req.user.profile?.fullName || req.user.name || 'Student',
      email: req.user.email,
      rollNumber: req.user.profile?.rollNumber || 'N/A',
      branch: req.user.profile?.branch || 'N/A',
      semester: req.user.profile?.semester || 'N/A',
      overallAttendance: 85,
      subjects: [
        { name: 'Data Structures', attendance: 45, total: 48, percentage: 94 },
        { name: 'Algorithms', attendance: 40, total: 48, percentage: 83 },
        { name: 'Database Systems', attendance: 42, total: 48, percentage: 88 }
      ],
      todayClasses: [
        { time: '10:00 AM', subject: 'Data Structures', faculty: 'Dr. Smith', room: 'Lab 101' },
        { time: '02:00 PM', subject: 'Algorithms', faculty: 'Dr. Johnson', room: 'Room 205' }
      ]
    };

    res.json({
      success: true,
      data: studentData,
      message: 'Student dashboard data fetched successfully'
    });

  } catch (error) {
    console.error('Student dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching student dashboard data'
    });
  }
});

// ==================== ATTENDANCE ====================
router.get('/attendance', async (req, res) => {
  try {
    const { subject, startDate, endDate } = req.query;
    
    console.log('📊 Fetching attendance for student:', req.user.email);

    const attendanceData = {
      student: {
        name: req.user.profile?.fullName || req.user.name,
        rollNumber: req.user.profile?.rollNumber,
        branch: req.user.profile?.branch
      },
      overall: {
        totalClasses: 144,
        attended: 122,
        percentage: 85
      },
      subjects: [
        {
          name: 'Data Structures',
          attendance: 45,
          total: 48,
          percentage: 94,
          records: [
            { date: '2024-01-15', status: 'present' },
            { date: '2024-01-14', status: 'present' },
            { date: '2024-01-13', status: 'absent' }
          ]
        },
        {
          name: 'Algorithms',
          attendance: 40,
          total: 48,
          percentage: 83,
          records: [
            { date: '2024-01-15', status: 'present' },
            { date: '2024-01-14', status: 'absent' },
            { date: '2024-01-13', status: 'present' }
          ]
        }
      ]
    };

    res.json({
      success: true,
      data: attendanceData,
      message: 'Attendance data fetched successfully'
    });

  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching attendance data'
    });
  }
});

// ==================== QR CODE ATTENDANCE ====================
router.post('/attendance/qr-scan', async (req, res) => {
  try {
    const { qrCode, subjectId } = req.body;
    
    console.log('📱 QR code scanned by student:', req.user.email, 'for subject:', subjectId);

    const attendanceResult = {
      success: true,
      studentId: req.user._id,
      subjectId: subjectId,
      timestamp: new Date(),
      status: 'present',
      message: 'Attendance marked successfully via QR code'
    };

    res.json({
      success: true,
      data: attendanceResult,
      message: 'Attendance marked successfully'
    });

  } catch (error) {
    console.error('QR scan attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking attendance via QR code'
    });
  }
});

// ==================== PROFILE ====================
router.get('/profile', async (req, res) => {
  try {
    console.log('👤 Fetching profile for student:', req.user.email);

    const profileData = {
      personal: {
        name: req.user.profile?.fullName || req.user.name,
        email: req.user.email,
        rollNumber: req.user.profile?.rollNumber,
        phoneNumber: req.user.profile?.phoneNumber,
        branch: req.user.profile?.branch,
        semester: req.user.profile?.semester
      },
      academic: {
        year: 'Second Year',
        department: req.user.profile?.branch || 'Computer Science',
        joiningDate: req.user.createdAt
      }
    };

    res.json({
      success: true,
      data: profileData,
      message: 'Profile data fetched successfully'
    });

  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching profile data'
    });
  }
});

router.put('/profile', async (req, res) => {
  try {
    const { phoneNumber, fullName } = req.body;
    
    console.log('✏️ Updating profile for student:', req.user.email);

    // Update user profile
    if (phoneNumber) req.user.profile.phoneNumber = phoneNumber;
    if (fullName) req.user.profile.fullName = fullName;

    await req.user.save();

    res.json({
      success: true,
      data: {
        profile: req.user.profile
      },
      message: 'Profile updated successfully'
    });

  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating profile'
    });
  }
});

// ==================== SUBJECTS ====================
router.get('/subjects', async (req, res) => {
  try {
    console.log('📚 Fetching subjects for student:', req.user.email);

    const subjectsData = [
      {
        id: '1',
        name: 'Data Structures',
        code: 'CS201',
        faculty: 'Dr. Smith',
        schedule: 'Mon, Wed, Fri 10:00 AM',
        room: 'Lab 101',
        attendance: 45,
        totalClasses: 48,
        percentage: 94
      },
      {
        id: '2',
        name: 'Algorithms',
        code: 'CS202',
        faculty: 'Dr. Johnson',
        schedule: 'Tue, Thu 02:00 PM',
        room: 'Room 205',
        attendance: 40,
        totalClasses: 48,
        percentage: 83
      },
      {
        id: '3',
        name: 'Database Systems',
        code: 'CS203',
        faculty: 'Dr. Williams',
        schedule: 'Mon, Wed 11:00 AM',
        room: 'Lab 102',
        attendance: 42,
        totalClasses: 48,
        percentage: 88
      }
    ];

    res.json({
      success: true,
      data: subjectsData,
      message: 'Subjects data fetched successfully'
    });

  } catch (error) {
    console.error('Get subjects error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subjects data'
    });
  }
});

module.exports = router;