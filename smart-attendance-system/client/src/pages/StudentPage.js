import React, { useState, useEffect } from 'react';
import { Navbar } from '../components/common/Navbar';
import { Sidebar } from '../components/common/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import  studentService  from '../services/studentService';
import  faceRecognitionService from '../services/faceRecognition';
import './StudentPage.css';

const StudentPage = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);

  const sidebarItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'profile', label: 'My Profile', icon: '👤' },
    { id: 'scan-qr', label: 'Scan QR Code', icon: '📱' },
    { id: 'attendance-sheet', label: 'Attendance Sheet', icon: '📋' },
    { id: 'schedule', label: 'Class Schedule', icon: '📅' }
  ];

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const data = await studentService.getDashboardData();
      setDashboardData(data);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <StudentDashboard data={dashboardData} />;
      case 'profile':
        return <StudentProfile user={user} />;
      case 'scan-qr':
        return <ScanQRComponent user={user} />;
      case 'attendance-sheet':
        return <AttendanceSheetComponent />;
      case 'schedule':
        return <ClassScheduleComponent />;
      default:
        return <StudentDashboard data={dashboardData} />;
    }
  };

  return (
    <div className="student-page">
      <Navbar user={user} onLogout={onLogout} />
      <div className="student-content">
        <Sidebar
          items={sidebarItems}
          activeItem={activeTab}
          onItemClick={setActiveTab}
        />
        <main className="student-main">
          {loading && activeTab === 'dashboard' ? <LoadingSpinner /> : renderContent()}
        </main>
      </div>
    </div>
  );
};

// Student Dashboard Component
const StudentDashboard = ({ data }) => {
  if (!data) return <LoadingSpinner />;

  const getAttendanceColor = (percentage) => {
    if (percentage >= 75) return 'green';
    if (percentage >= 60) return 'orange';
    return 'red';
  };

  return (
    <div className="student-dashboard">
      <div className="dashboard-header">
        <h2>Student Dashboard</h2>
        <p>Welcome back! Here's your attendance overview</p>
      </div>

      <div className="attendance-overview">
        <div className="overall-stats">
          <div className="stat-card main-stat">
            <div className="stat-icon">📊</div>
            <div className="stat-info">
              <h3 className={getAttendanceColor(data.overallAttendance)}>
                {data.overallAttendance}%
              </h3>
              <p>Overall Attendance</p>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon">📅</div>
            <div className="stat-info">
              <h3>{data.totalLectures}</h3>
              <p>Total Lectures</p>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon">✅</div>
            <div className="stat-info">
              <h3>{data.attendedLectures}</h3>
              <p>Attended</p>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon">❌</div>
            <div className="stat-info">
              <h3>{data.missedLectures}</h3>
              <p>Missed</p>
            </div>
          </div>
        </div>
      </div>

      <div className="subjects-grid">
        <h3>Subject-wise Attendance</h3>
        <div className="subjects-list">
          {data.subjects?.map((subject, index) => (
            <div key={index} className="subject-card">
              <div className="subject-header">
                <h4>{subject.name}</h4>
                <span className="subject-code">{subject.code}</span>
              </div>
              <div className="subject-stats">
                <div className="attendance-bar">
                  <div 
                    className={`attendance-fill ${getAttendanceColor(subject.attendance)}`}
                    style={{ width: `${subject.attendance}%` }}
                  ></div>
                </div>
                <div className="attendance-info">
                  <span className={`attendance-percent ${getAttendanceColor(subject.attendance)}`}>
                    {subject.attendance}%
                  </span>
                  <span className="attendance-count">
                    {subject.attended}/{subject.total}
                  </span>
                </div>
              </div>
              <div className="subject-details">
                <span>Faculty: {subject.faculty}</span>
                <span>Semester: {subject.semester}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="quick-actions">
        <h3>Quick Actions</h3>
        <div className="action-buttons">
          <button className="action-btn scan-qr">
            <span className="btn-icon">📱</span>
            Scan QR Code
          </button>
          <button className="action-btn view-sheet">
            <span className="btn-icon">📋</span>
            View Full Sheet
          </button>
          <button className="action-btn schedule">
            <span className="btn-icon">📅</span>
            Today's Schedule
          </button>
        </div>
      </div>

      <div className="recent-attendance">
        <h3>Recent Attendance</h3>
        <div className="attendance-timeline">
          {data.recentAttendance?.map((record, index) => (
            <div key={index} className="timeline-item">
              <div className={`timeline-dot ${record.status}`}></div>
              <div className="timeline-content">
                <h4>{record.subject}</h4>
                <p>{record.faculty}</p>
                <span className="timeline-date">{record.date}</span>
                <span className={`status-badge ${record.status}`}>
                  {record.status === 'present' ? 'Present' : 'Absent'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// Student Profile Component
const StudentProfile = ({ user }) => {
  const [profile, setProfile] = useState({
    fullName: '',
    rollNumber: '',
    dob: '',
    phoneNumber: '',
    email: user?.email || '',
    year: '',
    semester: '',
    branch: '',
    address: '',
    emergencyContact: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const data = await studentService.getProfile();
      if (data) {
        setProfile(data);
      }
    } catch (error) {
      console.error('Failed to load profile:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setProfile(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await studentService.updateProfile(profile);
      setMessage('Profile updated successfully!');
    } catch (error) {
      setMessage('Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="student-profile">
      <div className="profile-header">
        <h2>My Profile</h2>
        <p>Manage your personal and academic information</p>
      </div>

      {message && <div className="message">{message}</div>}

      <form onSubmit={saveProfile} className="profile-form">
        <div className="form-section">
          <h3>Personal Information</h3>
          <div className="form-grid">
            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                name="fullName"
                value={profile.fullName}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label>Roll Number</label>
              <input
                type="text"
                name="rollNumber"
                value={profile.rollNumber}
                onChange={handleInputChange}
                placeholder="e.g., 2021CS001"
                required
              />
            </div>

            <div className="form-group">
              <label>Date of Birth</label>
              <input
                type="date"
                name="dob"
                value={profile.dob}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label>Phone Number</label>
              <input
                type="tel"
                name="phoneNumber"
                value={profile.phoneNumber}
                onChange={handleInputChange}
                placeholder="+91 9876543210"
                required
              />
            </div>

            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                name="email"
                value={profile.email}
                readOnly
                className="readonly-field"
              />
            </div>

            <div className="form-group">
              <label>Emergency Contact</label>
              <input
                type="tel"
                name="emergencyContact"
                value={profile.emergencyContact}
                onChange={handleInputChange}
                placeholder="Emergency contact number"
              />
            </div>
          </div>
        </div>

        <div className="form-section">
          <h3>Academic Information</h3>
          <div className="form-grid">
            <div className="form-group">
              <label>Current Year</label>
              <select
                name="year"
                value={profile.year}
                onChange={handleInputChange}
                required
              >
                <option value="">Select Year</option>
                {[1, 2, 3, 4].map(year => (
                  <option key={year} value={year}>{year} Year</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Current Semester</label>
              <select
                name="semester"
                value={profile.semester}
                onChange={handleInputChange}
                required
              >
                <option value="">Select Semester</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map(sem => (
                  <option key={sem} value={sem}>Semester {sem}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Branch</label>
              <select
                name="branch"
                value={profile.branch}
                onChange={handleInputChange}
                required
              >
                <option value="">Select Branch</option>
                <option value="computer-science">Computer Science</option>
                <option value="data-science">Data Science</option>
                <option value="ai-ml">AI & ML</option>
                <option value="information-technology">Information Technology</option>
              </select>
            </div>
          </div>
        </div>

        <div className="form-section">
          <h3>Address Information</h3>
          <div className="form-group">
            <label>Address</label>
            <textarea
              name="address"
              value={profile.address}
              onChange={handleInputChange}
              rows="3"
              placeholder="Your complete address"
            />
          </div>
        </div>

        <button type="submit" className="save-btn" disabled={loading}>
          {loading ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
};

// Scan QR Component
const ScanQRComponent = ({ user }) => {
  const [step, setStep] = useState('face-scan'); // face-scan, qr-scan, success
  const [faceVerified, setFaceVerified] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState('');
  const [attendanceMarked, setAttendanceMarked] = useState(false);

  const startFaceVerification = async () => {
    setScanning(true);
    try {
      const result = await faceRecognitionService.verifyStudent(user.email);
      if (result.success) {
        setFaceVerified(true);
        setStep('qr-scan');
        setMessage('Face verified! Now scan the QR code');
      } else {
        setMessage('Face verification failed. Please try again.');
      }
    } catch (error) {
      setMessage('Face verification error. Please try again.');
    } finally {
      setScanning(false);
    }
  };

  const startQRScan = async () => {
    setScanning(true);
    try {
      // This would integrate with QR scanner
      const qrResult = await scanQRCode();
      if (qrResult.success) {
        const attendanceResult = await studentService.markAttendance({
          qrData: qrResult.data,
          studentId: user.id,
          faceVerified: true
        });
        
        if (attendanceResult.success) {
          setAttendanceMarked(true);
          setStep('success');
          setMessage('Attendance marked successfully!');
        } else {
          setMessage(attendanceResult.message || 'Failed to mark attendance');
        }
      } else {
        setMessage('Invalid or expired QR code');
      }
    } catch (error) {
      setMessage('QR scan failed. Please try again.');
    } finally {
      setScanning(false);
    }
  };

  const resetScan = () => {
    setStep('face-scan');
    setFaceVerified(false);
    setAttendanceMarked(false);
    setMessage('');
  };

  // Mock QR scanner function
  const scanQRCode = async () => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({ success: true, data: 'mock-qr-data' });
      }, 2000);
    });
  };

  return (
    <div className="scan-qr">
      <div className="scan-header">
        <h2>Scan QR Code</h2>
        <p>Verify your identity and scan the QR code to mark attendance</p>
      </div>

      {message && <div className="scan-message">{message}</div>}

      {step === 'face-scan' && (
        <div className="face-verification">
          <div className="verification-card">
            <div className="verification-icon">
              {faceVerified ? '✅' : '📷'}
            </div>
            <h3>Face Verification Required</h3>
            <p>Please verify your identity before scanning QR code</p>
            <button 
              onClick={startFaceVerification}
              disabled={scanning}
              className="verify-btn"
            >
              {scanning ? 'Verifying...' : 'Start Face Verification'}
            </button>
          </div>
        </div>
      )}

      {step === 'qr-scan' && (
        <div className="qr-scanning">
          <div className="scan-area">
            <div className="camera-frame">
              <div className="scan-overlay">
                <div className="scan-box"></div>
              </div>
            </div>
            <p>Position the QR code within the frame</p>
          </div>
          <button 
            onClick={startQRScan}
            disabled={scanning}
            className="scan-btn"
          >
            {scanning ? 'Scanning...' : 'Start QR Scan'}
          </button>
        </div>
      )}

      {step === 'success' && (
        <div className="scan-success">
          <div className="success-card">
            <div className="success-icon">🎉</div>
            <h3>Attendance Marked!</h3>
            <p>Your attendance has been successfully recorded</p>
            <div className="success-details">
              <p><strong>Date:</strong> {new Date().toLocaleDateString()}</p>
              <p><strong>Time:</strong> {new Date().toLocaleTimeString()}</p>
              <p><strong>Status:</strong> Present</p>
            </div>
            <button onClick={resetScan} className="scan-again-btn">
              Scan Another QR Code
            </button>
          </div>
        </div>
      )}

      <div className="scan-info">
        <h4>Important Guidelines:</h4>
        <ul>
          <li>📱 Face verification is required for every QR scan</li>
          <li>📍 You must be within 25 meters of the QR code</li>
          <li>⏰ QR codes are time-limited and refresh frequently</li>
          <li>🚫 Proxy scanning is strictly prohibited</li>
          <li>⚡ Ensure good lighting for face verification</li>
        </ul>
      </div>
    </div>
  );
};

// Attendance Sheet Component
const AttendanceSheetComponent = () => {
  const [attendanceData, setAttendanceData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');

  useEffect(() => {
    loadAttendanceSheet();
  }, [selectedSemester, selectedSubject]);

  const loadAttendanceSheet = async () => {
    try {
      const data = await studentService.getAttendanceSheet({
        semester: selectedSemester,
        subject: selectedSubject
      });
      setAttendanceData(data);
    } catch (error) {
      console.error('Failed to load attendance sheet:', error);
    } finally {
      setLoading(false);
    }
  };

  const getAttendanceColor = (percentage) => {
    if (percentage >= 75) return 'good';
    if (percentage >= 60) return 'warning';
    return 'danger';
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="attendance-sheet">
      <div className="sheet-header">
        <h2>Attendance Sheet</h2>
        <p>View your detailed attendance records</p>
      </div>

      <div className="sheet-filters">
        <select
          value={selectedSemester}
          onChange={(e) => setSelectedSemester(e.target.value)}
        >
          <option value="">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map(sem => (
            <option key={sem} value={sem}>Semester {sem}</option>
          ))}
        </select>

        <select
          value={selectedSubject}
          onChange={(e) => setSelectedSubject(e.target.value)}
        >
          <option value="">All Subjects</option>
          {/* Populate with subjects */}
        </select>
      </div>

      <div className="subjects-attendance">
        {attendanceData.map((subject, index) => (
          <div key={index} className="subject-attendance-card">
            <div className="subject-header">
              <h3>{subject.name}</h3>
              <span className="subject-code">{subject.code}</span>
              <span className={`attendance-badge ${getAttendanceColor(subject.percentage)}`}>
                {subject.percentage}%
              </span>
            </div>

            <div className="subject-stats">
              <div className="stat">
                <span className="label">Total Lectures:</span>
                <span className="value">{subject.totalLectures}</span>
              </div>
              <div className="stat">
                <span className="label">Attended:</span>
                <span className="value">{subject.attended}</span>
              </div>
              <div className="stat">
                <span className="label">Missed:</span>
                <span className="value">{subject.missed}</span>
              </div>
              <div className="stat">
                <span className="label">Faculty:</span>
                <span className="value">{subject.faculty}</span>
              </div>
            </div>

            <div className="attendance-timeline">
              <h4>Recent Records</h4>
              <div className="timeline-list">
                {subject.recentRecords?.map((record, idx) => (
                  <div key={idx} className={`timeline-record ${record.status}`}>
                    <span className="record-date">{record.date}</span>
                    <span className="record-time">{record.time}</span>
                    <span className={`record-status ${record.status}`}>
                      {record.status === 'present' ? '✅' : '❌'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Class Schedule Component
const ClassScheduleComponent = () => {
  const [schedule, setSchedule] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState('today');

  useEffect(() => {
    loadSchedule();
  }, [selectedDay]);

  const loadSchedule = async () => {
    try {
      const data = await studentService.getSchedule(selectedDay);
      setSchedule(data);
    } catch (error) {
      console.error('Failed to load schedule:', error);
    } finally {
      setLoading(false);
    }
  };

  const days = [
    { value: 'today', label: 'Today' },
    { value: 'tomorrow', label: 'Tomorrow' },
    { value: 'week', label: 'This Week' }
  ];

  if (loading) return <LoadingSpinner />;

  return (
    <div className="class-schedule">
      <div className="schedule-header">
        <h2>Class Schedule</h2>
        <p>Your upcoming classes and lectures</p>
      </div>

      <div className="schedule-filters">
        {days.map(day => (
          <button
            key={day.value}
            className={selectedDay === day.value ? 'active' : ''}
            onClick={() => setSelectedDay(day.value)}
          >
            {day.label}
          </button>
        ))}
      </div>

      <div className="schedule-list">
        {schedule.map((classItem, index) => (
          <div key={index} className="schedule-item">
            <div className="time-slot">
              <span className="start-time">{classItem.startTime}</span>
              <span className="end-time">{classItem.endTime}</span>
            </div>
            <div className="class-info">
              <h4>{classItem.subject}</h4>
              <p>Faculty: {classItem.faculty}</p>
              <p>Room: {classItem.room}</p>
              <span className="class-type">{classItem.type}</span>
            </div>
            <div className="class-actions">
              {classItem.isLive && (
                <span className="live-indicator">🔴 Live</span>
              )}
              {classItem.hasQR && (
                <button className="scan-btn">Scan QR</button>
              )}
            </div>
          </div>
        ))}
      </div>

      {schedule.length === 0 && (
        <div className="no-schedule">
          <p>No classes scheduled for {selectedDay}</p>
        </div>
      )}
    </div>
  );
};

export default StudentPage;