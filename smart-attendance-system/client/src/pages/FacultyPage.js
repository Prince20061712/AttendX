import React, { useState, useEffect } from 'react';
import  Navbar from '../components/common/Navbar';
import  Sidebar  from '../components/common/Sidebar';
import  facultyService  from '../services/facultyService';
import  LoadingSpinner  from '../components/common/LoadingSpinner';
import './FacultyPage.css';

const FacultyPage = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);

  const sidebarItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'profile', label: 'Your Profile', icon: '👤' },
    { id: 'add-student', label: 'Add Student', icon: '👨‍🎓' },
    { id: 'generate-qr', label: 'Generate QR Code', icon: '📱' },
    { id: 'attendance-history', label: 'Attendance History', icon: '📋' }
  ];

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const data = await facultyService.getDashboardData();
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
        return <FacultyDashboard data={dashboardData} />;
      case 'profile':
        return <FacultyProfile user={user} />;
      case 'add-student':
        return <AddStudentComponent />;
      case 'generate-qr':
        return <GenerateQRComponent user={user} />;
      case 'attendance-history':
        return <AttendanceHistoryComponent />;
      default:
        return <FacultyDashboard data={dashboardData} />;
    }
  };

  return (
    <div className="faculty-page">
      <Navbar user={user} onLogout={onLogout} />
      <div className="faculty-content">
        <Sidebar
          items={sidebarItems}
          activeItem={activeTab}
          onItemClick={setActiveTab}
        />
        <main className="faculty-main">
          {loading && activeTab === 'dashboard' ? <LoadingSpinner /> : renderContent()}
        </main>
      </div>
    </div>
  );
};

// Faculty Dashboard Component
const FacultyDashboard = ({ data }) => {
  if (!data) return <LoadingSpinner />;

  return (
    <div className="faculty-dashboard">
      <div className="dashboard-header">
        <h2>Faculty Dashboard</h2>
        <p>Today's overview and quick actions</p>
      </div>

      <div className="today-stats">
        <div className="stat-card">
          <div className="stat-icon">📅</div>
          <div className="stat-info">
            <h3>{data.todayLectures || 0}</h3>
            <p>Lectures Today</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">👨‍🎓</div>
          <div className="stat-info">
            <h3>{data.totalStudentsToday || 0}</h3>
            <p>Students Present</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">📚</div>
          <div className="stat-info">
            <h3>{data.activeSubjects || 0}</h3>
            <p>Active Subjects</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">⏰</div>
          <div className="stat-info">
            <h3>{data.upcomingClasses || 0}</h3>
            <p>Upcoming Classes</p>
          </div>
        </div>
      </div>

      <div className="quick-actions">
        <h3>Quick Actions</h3>
        <div className="action-buttons">
          <button className="action-btn generate-qr">
            <span className="btn-icon">📱</span>
            Generate QR Code
          </button>
          <button className="action-btn add-student">
            <span className="btn-icon">➕</span>
            Add Student
          </button>
          <button className="action-btn view-attendance">
            <span className="btn-icon">📊</span>
            View Attendance
          </button>
        </div>
      </div>

      <div className="recent-lectures">
        <h3>Recent Lectures</h3>
        <div className="lectures-list">
          {data.recentLectures?.map((lecture, index) => (
            <div key={index} className="lecture-item">
              <div className="lecture-info">
                <h4>{lecture.subject}</h4>
                <p>{lecture.branch} - {lecture.year} Year</p>
                <span className="lecture-time">{lecture.time}</span>
              </div>
              <div className="lecture-stats">
                <span className="attendance-count">
                  {lecture.presentCount}/{lecture.totalStudents}
                </span>
                <span className="attendance-percentage">
                  {Math.round((lecture.presentCount / lecture.totalStudents) * 100)}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="subject-overview">
        <h3>Subject Overview</h3>
        <div className="subjects-grid">
          {data.subjectStats?.map((subject, index) => (
            <div key={index} className="subject-card">
              <h4>{subject.name}</h4>
              <p>{subject.branch} - Sem {subject.semester}</p>
              <div className="subject-stats">
                <span>Total Lectures: {subject.totalLectures}</span>
                <span>Avg Attendance: {subject.averageAttendance}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// Faculty Profile Component
const FacultyProfile = ({ user }) => {
  const [profile, setProfile] = useState({
    fullName: '',
    age: '',
    dob: '',
    idNumber: '',
    phoneNumber: '',
    email: user?.email || '',
    subjects: [],
    branches: []
  });
  const [availableSubjects, setAvailableSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadProfile();
    loadAvailableSubjects();
  }, []);

  const loadProfile = async () => {
    try {
      const data = await facultyService.getProfile();
      if (data) {
        setProfile(data);
      }
    } catch (error) {
      console.error('Failed to load profile:', error);
    }
  };

  const loadAvailableSubjects = async () => {
    try {
      const subjects = await facultyService.getAvailableSubjects();
      setAvailableSubjects(subjects);
    } catch (error) {
      console.error('Failed to load subjects:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setProfile(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubjectToggle = (subjectId) => {
    setProfile(prev => ({
      ...prev,
      subjects: prev.subjects.includes(subjectId)
        ? prev.subjects.filter(id => id !== subjectId)
        : [...prev.subjects, subjectId]
    }));
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await facultyService.updateProfile(profile);
      setMessage('Profile updated successfully!');
    } catch (error) {
      setMessage('Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="faculty-profile">
      <div className="profile-header">
        <h2>Your Profile</h2>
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
              <label>Age</label>
              <input
                type="number"
                name="age"
                value={profile.age}
                onChange={handleInputChange}
                min="18"
                max="100"
              />
            </div>

            <div className="form-group">
              <label>Date of Birth</label>
              <input
                type="date"
                name="dob"
                value={profile.dob}
                onChange={handleInputChange}
              />
            </div>

            <div className="form-group">
              <label>ID Number</label>
              <input
                type="text"
                name="idNumber"
                value={profile.idNumber}
                onChange={handleInputChange}
                placeholder="Faculty ID"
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
          </div>
        </div>

        <div className="form-section">
          <h3>Academic Information</h3>
          <div className="subjects-selection">
            <label>Subjects You Teach</label>
            <div className="subjects-grid">
              {availableSubjects.map(subject => (
                <div key={subject._id} className="subject-checkbox">
                  <input
                    type="checkbox"
                    id={subject._id}
                    checked={profile.subjects.includes(subject._id)}
                    onChange={() => handleSubjectToggle(subject._id)}
                  />
                  <label htmlFor={subject._id}>
                    <strong>{subject.name}</strong>
                    <span>{subject.branch} - Year {subject.year}, Sem {subject.semester}</span>
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>

        <button type="submit" className="save-btn" disabled={loading}>
          {loading ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
};

// Add Student Component
const AddStudentComponent = () => {
  const [studentEmail, setStudentEmail] = useState('');
  const [studentName, setStudentName] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const addStudent = async (e) => {
    e.preventDefault();
    if (!studentEmail || !studentName) {
      setMessage('Please fill all required fields');
      return;
    }

    setLoading(true);
    try {
      await facultyService.addStudent({
        email: studentEmail,
        name: studentName,
        reason: reason,
        manualAdd: true
      });
      setMessage('Student added successfully!');
      setStudentEmail('');
      setStudentName('');
      setReason('');
    } catch (error) {
      setMessage('Failed to add student');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="add-student">
      <div className="section-header">
        <h2>Add Student Manually</h2>
        <p>Add students who are having technical issues with the app</p>
      </div>

      {message && <div className="message">{message}</div>}

      <form onSubmit={addStudent} className="add-student-form">
        <div className="form-group">
          <label>Student Email *</label>
          <input
            type="email"
            value={studentEmail}
            onChange={(e) => setStudentEmail(e.target.value)}
            placeholder="Enter student's registered email"
            required
          />
        </div>

        <div className="form-group">
          <label>Student Name *</label>
          <input
            type="text"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="Enter student's full name"
            required
          />
        </div>

        <div className="form-group">
          <label>Reason for Manual Addition</label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Phone technical issue, app not working, etc."
            rows="3"
          />
        </div>

        <button type="submit" disabled={loading}>
          {loading ? 'Adding Student...' : 'Add Student'}
        </button>
      </form>

      <div className="add-student-info">
        <h3>Important Notes</h3>
        <ul>
          <li>Only add students manually when they have genuine technical issues</li>
          <li>The student must be registered in the system by the admin</li>
          <li>Manual additions are logged for audit purposes</li>
          <li>Students should resolve their technical issues for future classes</li>
        </ul>
      </div>
    </div>
  );
};

// Generate QR Component
const GenerateQRComponent = ({ user }) => {
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [duration, setDuration] = useState(30);
  const [qrCode, setQrCode] = useState(null);
  const [isActive, setIsActive] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [loading, setLoading] = useState(false);
  const [subjects, setSubjects] = useState([]);

  useEffect(() => {
    loadFacultySubjects();
  }, []);

  useEffect(() => {
    let interval;
    if (isActive && timeRemaining > 0) {
      interval = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            setIsActive(false);
            setQrCode(null);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isActive, timeRemaining]);

  const loadFacultySubjects = async () => {
    try {
      const data = await facultyService.getMySubjects();
      setSubjects(data);
    } catch (error) {
      console.error('Failed to load subjects:', error);
    }
  };

  const generateQR = async () => {
    if (!selectedYear || !selectedBranch || !selectedSemester || !selectedSubject) {
      alert('Please fill all fields');
      return;
    }

    setLoading(true);
    try {
      const qrData = await facultyService.generateQRCode({
        year: selectedYear,
        branch: selectedBranch,
        semester: selectedSemester,
        subject: selectedSubject,
        duration: duration * 60, // Convert to seconds
        facultyId: user.id
      });

      setQrCode(qrData);
      setIsActive(true);
      setTimeRemaining(duration * 60);
    } catch (error) {
      console.error('Failed to generate QR:', error);
      alert('Failed to generate QR code');
    } finally {
      setLoading(false);
    }
  };

  const stopQR = () => {
    setIsActive(false);
    setQrCode(null);
    setTimeRemaining(0);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="generate-qr">
      <div className="section-header">
        <h2>Generate QR Code</h2>
        <p>Create time-limited QR codes for attendance</p>
      </div>

      {!isActive ? (
        <div className="qr-setup">
          <div className="form-grid">
            <div className="form-group">
              <label>Year</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                required
              >
                <option value="">Select Year</option>
                {[1, 2, 3, 4].map(year => (
                  <option key={year} value={year}>{year} Year</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Branch</label>
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                required
              >
                <option value="">Select Branch</option>
                {/* Populate from faculty's assigned branches */}
              </select>
            </div>

            <div className="form-group">
              <label>Semester</label>
              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(e.target.value)}
                required
              >
                <option value="">Select Semester</option>
                {selectedYear && [1, 2].map(sem => (
                  <option key={sem} value={(selectedYear - 1) * 2 + sem}>
                    Semester {(selectedYear - 1) * 2 + sem}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Subject</label>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                required
              >
                <option value="">Select Subject</option>
                {subjects.map(subject => (
                  <option key={subject._id} value={subject._id}>
                    {subject.name} ({subject.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Duration (minutes)</label>
              <select
                value={duration}
                onChange={(e) => setDuration(parseInt(e.target.value))}
              >
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
            </div>
          </div>

          <button 
            onClick={generateQR} 
            className="generate-btn"
            disabled={loading}
          >
            {loading ? 'Generating...' : 'Generate QR Code'}
          </button>
        </div>
      ) : (
        <div className="qr-active">
          <div className="qr-display">
            <div className="qr-code">
              {qrCode && <img src={qrCode.qrImage} alt="QR Code" />}
            </div>
            
            <div className="qr-info">
              <h3>QR Code Active</h3>
              <p className="time-remaining">
                Time Remaining: <strong>{formatTime(timeRemaining)}</strong>
              </p>
              <p className="scan-range">
                📍 Scan Range: 25 meters
              </p>
              <p className="students-scanned">
                Students Scanned: <strong>{qrCode?.scannedCount || 0}</strong>
              </p>
            </div>
          </div>

          <div className="qr-actions">
            <button onClick={stopQR} className="stop-btn">
              Stop QR Code
            </button>
          </div>

          <div className="qr-features">
            <h4>QR Code Features:</h4>
            <ul>
              <li>🔄 Code refreshes every 3 seconds</li>
              <li>📍 25-meter scanning range limit</li>
              <li>👤 Face verification required</li>
              <li>⏰ Time-limited session</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

// Attendance History Component
const AttendanceHistoryComponent = () => {
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    subject: '',
    dateRange: { start: '', end: '' }
  });

  useEffect(() => {
    loadAttendanceHistory();
  }, []);

  const loadAttendanceHistory = async () => {
    try {
      const data = await facultyService.getAttendanceHistory(filters);
      setAttendanceHistory(data);
    } catch (error) {
      console.error('Failed to load attendance history:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="attendance-history">
      <div className="section-header">
        <h2>Attendance History</h2>
        <p>View your past lecture attendance records</p>
      </div>

      <div className="history-filters">
        {/* Add filters for date range, subject, etc. */}
      </div>

      <div className="history-list">
        {attendanceHistory.map((record, index) => (
          <div key={index} className="history-item">
            <div className="history-info">
              <h4>{record.subject.name}</h4>
              <p>{record.branch} - {record.year} Year, Sem {record.semester}</p>
              <span className="history-date">{new Date(record.date).toLocaleDateString()}</span>
            </div>
            <div className="history-stats">
              <span className="attendance-count">
                {record.presentStudents}/{record.totalStudents}
              </span>
              <span className="attendance-percentage">
                {Math.round((record.presentStudents / record.totalStudents) * 100)}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default FacultyPage;