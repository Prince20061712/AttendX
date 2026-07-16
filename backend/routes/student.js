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

// ==================== SCHEDULE ====================
router.get('/schedule', async (req, res) => {
  try {
    const { period } = req.query;
    console.log('📅 Fetching schedule for student:', req.user.email, 'Period:', period);

    // Mock schedule data
    const scheduleData = [
      {
        id: 1,
        startTime: '10:00 AM',
        endTime: '11:00 AM',
        subject: 'Data Structures',
        faculty: 'Dr. Smith',
        room: 'Lab 101',
        type: 'Lecture',
        isLive: true,
        hasQR: true
      },
      {
        id: 2,
        startTime: '02:00 PM',
        endTime: '03:30 PM',
        subject: 'Algorithms',
        faculty: 'Dr. Johnson',
        room: 'Room 205',
        type: 'Lab',
        isLive: false,
        hasQR: false
      }
    ];

    res.json({
      success: true,
      data: scheduleData,
      message: 'Schedule fetched successfully'
    });
  } catch (error) {
    console.error('Get schedule error:', error);
    res.status(500).json({ success: false, message: 'Error fetching schedule' });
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

// ==================== ATTENDANCE SHEET ====================
router.get('/attendance-sheet', async (req, res) => {
  try {
    console.log('📋 Fetching attendance sheet for:', req.user.email);

    // transform data to match frontend expectation (array of subjects)
    const sheetData = [
      {
        name: 'Data Structures',
        code: 'CS201',
        percentage: 94,
        totalLectures: 48,
        attended: 45,
        missed: 3,
        faculty: 'Dr. Smith',
        recentRecords: [
          { date: '2024-02-01', time: '10:00 AM', status: 'present' },
          { date: '2024-01-30', time: '10:00 AM', status: 'present' },
          { date: '2024-01-28', time: '10:00 AM', status: 'absent' }
        ]
      },
      {
        name: 'Algorithms',
        code: 'CS202',
        percentage: 83,
        totalLectures: 48,
        attended: 40,
        missed: 8,
        faculty: 'Dr. Johnson',
        recentRecords: [
          { date: '2024-02-01', time: '02:00 PM', status: 'present' }
        ]
      }
    ];

    res.json({
      success: true,
      data: sheetData,
      message: 'Attendance sheet fetched successfully'
    });
  } catch (error) {
    console.error('Get attendance sheet error:', error);
    res.status(500).json({ success: false, message: 'Error fetching attendance sheet' });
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

// Alias for frontend compatibility
router.post('/scan-qr', async (req, res) => {
  // Reuse the logic from /attendance/qr-scan
  // For now, redirect or just copy logic. Since express doesn't easily "redirect" internally without overhead, I'll copy the handler logic or just make this the main one.
  // Frontend calls /scan-qr with { qrToken, faceData, location }

  try {
    const { qrToken, faceData, location } = req.body;
    console.log('📱 QR Scan Request:', { email: req.user.email, qrToken });

    // TODO: Verify Face Data here if needed
    // const isFaceVerified = await verifyFace(req.user, faceData);

    const attendanceResult = {
      success: true,
      studentId: req.user._id,
      timestamp: new Date(),
      status: 'present',
      message: 'Attendance marked successfully'
    };

    res.json({
      success: true,
      data: attendanceResult,
      message: 'Attendance marked successfully'
    });
  } catch (error) {
    console.error('Scan QR error:', error);
    res.status(500).json({ success: false, message: 'Error processing QR scan' });
  }
});

// ==================== FACE REGISTRATION ====================
router.post('/register-face', async (req, res) => {
  try {
    const { faceData } = req.body;
    if (!faceData) {
      return res.status(400).json({ success: false, message: 'Face data is required' });
    }

    console.log('📸 Registering face for student:', req.user.email);

    // Update user model
    req.user.faceData = {
      isRegistered: true,
      registeredAt: new Date(),
      descriptor: faceData
    };
    req.user.faceRegistered = true;

    await req.user.save();

    res.json({
      success: true,
      message: 'Face registered successfully'
    });
  } catch (error) {
    console.error('Face registration error:', error);
    res.status(500).json({ success: false, message: 'Error registering face' });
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