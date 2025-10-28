import React, { useState, useEffect } from 'react';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import adminService from '../services/adminService';
import LoadingSpinner from '../components/common/LoadingSpinner';
import AssignSubjects from '../components/admin/AssignSubjects';
import './AdminPage.css';

const AdminPage = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const sidebarItems = [
    { 
      id: 'dashboard', 
      label: 'Dashboard', 
      icon: '📊',
      badge: null
    },
    { 
      id: 'add-users', 
      label: 'User Management', 
      icon: '👥',
      badge: '3 new'
    },
    { 
      id: 'add-subjects', 
      label: 'Subject Management', 
      icon: '📚',
      badge: null
    },
    { 
      id: 'assign-subjects', 
      label: 'Assign Subjects', 
      icon: '📋',
      badge: null
    },
    { 
      id: 'view-attendance', 
      label: 'Attendance View', 
      icon: '📋',
      badge: '12 low'
    },
    { 
      id: 'reports', 
      label: 'Reports & Analytics', 
      icon: '📈',
      badge: 'new'
    },
    { 
      id: 'settings', 
      label: 'System Settings', 
      icon: '⚙️',
      badge: null
    }
  ];

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const data = await adminService.getDashboardData();
      setDashboardData(data);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      setDashboardData({
        totalStudents: 156,
        totalFaculty: 18,
        totalSubjects: 32,
        todayAttendance: 142,
        attendanceRate: 89,
        overview: {
          totalStudents: 156,
          totalFaculty: 18,
          totalAdmins: 4,
          totalSubjects: 32,
          todayPresent: 142,
          todayTotal: 160,
          averageAttendance: 89
        },
        branchStats: [
          { branch: 'Computer Science', studentCount: 65, percentage: 92 },
          { branch: 'Data Science', studentCount: 38, percentage: 88 },
          { branch: 'AI & ML', studentCount: 28, percentage: 85 },
          { branch: 'Information Technology', studentCount: 45, percentage: 90 }
        ],
        weeklyTrend: [
          { day: 'Mon', attendance: 85, date: '2024-01-15' },
          { day: 'Tue', attendance: 88, date: '2024-01-16' },
          { day: 'Wed', attendance: 82, date: '2024-01-17' },
          { day: 'Thu', attendance: 90, date: '2024-01-18' },
          { day: 'Fri', attendance: 78, date: '2024-01-19' }
        ],
        recentActivities: [
          { 
            time: '2 hours ago', 
            message: 'New student registered: John Doe (CS2024001)',
            type: 'registration'
          },
          { 
            time: '4 hours ago', 
            message: 'QR attendance marked for Data Structures class',
            type: 'attendance'
          },
          { 
            time: '1 day ago', 
            message: 'Monthly attendance report generated for December',
            type: 'report'
          },
          { 
            time: '2 days ago', 
            message: 'New faculty member added: Dr. Sarah Wilson',
            type: 'registration'
          }
        ],
        quickStats: {
          pendingApprovals: 3,
          lowAttendance: 12,
          upcomingClasses: 8
        }
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSidebarItemClick = (itemId) => {
    setActiveTab(itemId);
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  const handleMenuToggle = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardComponent data={dashboardData} loading={loading} />;
      case 'add-subjects':
        return <AddSubjectsComponent />;
      case 'add-users':
        return <AddUsersComponent />;
      case 'assign-subjects':
        return <AssignSubjectsComponent />;
      case 'view-attendance':
        return <ViewAttendanceComponent />;
      case 'reports':
        return <ReportsComponent />;
      case 'settings':
        return <SettingsComponent />;
      default:
        return <DashboardComponent data={dashboardData} loading={loading} />;
    }
  };

  return (
    <div className="admin-page">
      <Navbar 
        user={user} 
        onLogout={onLogout} 
        onMenuClick={handleMenuToggle}
        title="Smart Attendance - Admin"
      />
      <div className="admin-content">
        <Sidebar
          user={user}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          items={sidebarItems}
          activeItem={activeTab}
          onItemClick={handleSidebarItemClick}
          variant={window.innerWidth >= 768 ? "permanent" : "temporary"}
          width={280}
        />
        <main className={`admin-main ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
          <div className="content-wrapper">
            {renderContent()}
          </div>
        </main>
      </div>
    </div>
  );
};

// Dashboard Component
const DashboardComponent = ({ data, loading }) => {
  if (loading || !data) {
    return (
      <div className="dashboard-loading">
        <LoadingSpinner />
        <p>Loading dashboard data...</p>
      </div>
    );
  }

  const stats = data.data || data;
  const overview = stats.overview || stats;

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h2>Admin Dashboard</h2>
        <p>Overview of attendance system</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">👨‍🎓</div>
          <div className="stat-info">
            <h3>{overview.totalStudents || stats.totalStudents || 0}</h3>
            <p>Total Students</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">👨‍🏫</div>
          <div className="stat-info">
            <h3>{overview.totalFaculty || stats.totalFaculty || 0}</h3>
            <p>Total Faculty</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">📚</div>
          <div className="stat-info">
            <h3>{overview.totalSubjects || stats.totalSubjects || 0}</h3>
            <p>Total Subjects</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">📊</div>
          <div className="stat-info">
            <h3>{overview.averageAttendance || stats.averageAttendance || 0}%</h3>
            <p>Average Attendance</p>
          </div>
        </div>
      </div>

      <div className="dashboard-charts">
        <div className="chart-container">
          <h3>Attendance by Branch</h3>
          <BranchAttendanceChart data={stats.branchStats || stats.branchAttendance} />
        </div>

        <div className="chart-container">
          <h3>Weekly Attendance Trend</h3>
          <WeeklyTrendChart data={stats.weeklyTrend} />
        </div>
      </div>

      <div className="recent-activity">
        <h3>Recent Activity</h3>
        <div className="activity-list">
          {stats.recentActivities?.map((activity, index) => (
            <div key={index} className="activity-item">
              <span className="activity-time">{activity.time}</span>
              <span className="activity-text">{activity.message}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// Add Subjects Component
const AddSubjectsComponent = () => {
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [courseYears, setCourseYears] = useState(4);
  const [branches, setBranches] = useState([]);
  const [newBranch, setNewBranch] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const years = Array.from({ length: courseYears }, (_, i) => i + 1);
  const semesters = selectedYear ? [
    (selectedYear - 1) * 2 + 1,
    (selectedYear - 1) * 2 + 2
  ] : [];

  useEffect(() => {
    loadBranches();
  }, []);

  const loadBranches = async () => {
    try {
      const response = await adminService.getBranches();
      const branchesData = response.data || response;
      setBranches(branchesData);
    } catch (error) {
      console.error('Failed to load branches:', error);
      setBranches([
        { _id: 'cs', name: 'Computer Science' },
        { _id: 'it', name: 'Information Technology' },
        { _id: 'ai', name: 'Artificial Intelligence' },
        { _id: 'ds', name: 'Data Science' }
      ]);
    }
  };

  const addBranch = async () => {
    if (!newBranch.trim()) {
      setMessage('Please enter a branch name');
      return;
    }

    try {
      await adminService.addBranch({ name: newBranch.trim() });
      setMessage('Branch added successfully!');
      setNewBranch('');
      loadBranches();
    } catch (error) {
      setMessage('Failed to add branch: ' + error.message);
    }
  };

  const addSubject = async (e) => {
    e.preventDefault();
    if (!selectedYear || !selectedSemester || !selectedBranch || !subjectName || !subjectCode) {
      setMessage('Please fill all fields');
      return;
    }

    setLoading(true);
    try {
      await adminService.addSubject({
        year: selectedYear,
        semester: selectedSemester,
        branch: selectedBranch,
        name: subjectName,
        code: subjectCode
      });
      setMessage('Subject added successfully!');
      setSubjectName('');
      setSubjectCode('');
      setSelectedYear('');
      setSelectedSemester('');
      setSelectedBranch('');
    } catch (error) {
      setMessage('Failed to add subject: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="add-subjects">
      <div className="section-header">
        <h2>Manage Subjects</h2>
        <p>Add branches and subjects for different courses</p>
      </div>

      {message && (
        <div className={`message ${message.includes('successfully') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}

      <div className="course-config card">
        <h3>Course Configuration</h3>
        <div className="form-group">
          <label>Course Duration (Years)</label>
          <select
            value={courseYears}
            onChange={(e) => setCourseYears(parseInt(e.target.value))}
          >
            {[2, 3, 4, 5].map(year => (
              <option key={year} value={year}>{year} Years</option>
            ))}
          </select>
        </div>
      </div>

      <div className="add-branch card">
        <h3>Add New Branch</h3>
        <div className="branch-input">
          <input
            type="text"
            value={newBranch}
            onChange={(e) => setNewBranch(e.target.value)}
            placeholder="Enter branch name (e.g., Computer Science)"
            className="form-control"
          />
          <button onClick={addBranch} className="btn btn-primary">Add Branch</button>
        </div>
      </div>

      <div className="current-branches card">
        <h3>Current Branches</h3>
        <div className="branches-list">
          {branches.map((branch) => (
            <div key={branch._id || branch.value} className="branch-item">
              {branch.name}
            </div>
          ))}
        </div>
      </div>

      <div className="add-subject card">
        <h3>Add Subject</h3>
        <form onSubmit={addSubject}>
          <div className="form-row">
            <div className="form-group">
              <label>Year</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="form-control"
                required
              >
                <option value="">Select Year</option>
                {years.map(year => (
                  <option key={year} value={year}>{year} Year</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Semester</label>
              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(e.target.value)}
                className="form-control"
                disabled={!selectedYear}
                required
              >
                <option value="">Select Semester</option>
                {semesters.map(sem => (
                  <option key={sem} value={sem}>Semester {sem}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Branch</label>
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="form-control"
                required
              >
                <option value="">Select Branch</option>
                {branches.map(branch => (
                  <option key={branch._id || branch.value} value={branch.name}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Subject Name</label>
              <input
                type="text"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g., Data Structures"
                className="form-control"
                required
              />
            </div>

            <div className="form-group">
              <label>Subject Code</label>
              <input
                type="text"
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value)}
                placeholder="e.g., CS201"
                className="form-control"
                required
              />
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn btn-primary">
            {loading ? 'Adding Subject...' : 'Add Subject'}
          </button>
        </form>
      </div>
    </div>
  );
};

// Add Users Component
const AddUsersComponent = () => {
  const [userType, setUserType] = useState('student');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('');
  const [studentId, setStudentId] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [year, setYear] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [bulkEmails, setBulkEmails] = useState('');

  const departments = [
    'Computer Science',
    'Information Technology', 
    'Artificial Intelligence',
    'Data Science',
    'Electronics & Communication',
    'Mechanical Engineering',
    'Civil Engineering'
  ];

  const addSingleUser = async (e) => {
    e.preventDefault();
    if (!email || !name || !password || !department) {
      setMessage('Please fill all required fields');
      return;
    }

    if (userType === 'student' && (!studentId || !year)) {
      setMessage('Please fill student ID and year');
      return;
    }

    setLoading(true);
    try {
      const userData = {
        email: email.trim(),
        name: name.trim(),
        password: password,
        role: userType,
        department: department
      };

      if (userType === 'student') {
        userData.studentId = studentId;
        userData.year = parseInt(year);
      } else if (userType === 'faculty') {
        userData.facultyId = facultyId || `FAC${Date.now()}`;
      }

      await adminService.addUser(userData);
      setMessage(`${userType.charAt(0).toUpperCase() + userType.slice(1)} added successfully!`);
      
      setEmail('');
      setName('');
      setPassword('');
      setDepartment('');
      setStudentId('');
      setFacultyId('');
      setYear('');
    } catch (error) {
      setMessage(`Failed to add ${userType}: ${error.response?.data?.message || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const addBulkUsers = async () => {
    const emails = bulkEmails.split('\n')
      .map(email => email.trim())
      .filter(email => email.length > 0);
    
    if (emails.length === 0) {
      setMessage('Please enter at least one email');
      return;
    }

    setLoading(true);
    try {
      await adminService.addBulkUsers({
        users: emails.map(email => ({ 
          email, 
          role: userType,
          department: department || 'Computer Science'
        })),
        role: userType
      });
      setMessage(`${emails.length} ${userType}s added successfully!`);
      setBulkEmails('');
    } catch (error) {
      setMessage(`Failed to add ${userType}s: ${error.response?.data?.message || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="add-users">
      <div className="section-header">
        <h2>Add Users</h2>
        <p>Add faculty and students to the system</p>
      </div>

      {message && (
        <div className={`message ${message.includes('successfully') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}

      <div className="user-type-selector">
        <button
          className={`btn ${userType === 'student' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setUserType('student')}
        >
          👨‍🎓 Students
        </button>
        <button
          className={`btn ${userType === 'faculty' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setUserType('faculty')}
        >
          👨‍🏫 Faculty
        </button>
      </div>

      <div className="single-user-add card">
        <h3>Add Single {userType.charAt(0).toUpperCase() + userType.slice(1)}</h3>
        <form onSubmit={addSingleUser}>
          <div className="form-row">
            <div className="form-group">
              <label>Full Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter full name"
                className="form-control"
                required
              />
            </div>
            
            <div className="form-group">
              <label>Email Address *</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter email address"
                className="form-control"
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Password *</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="form-control"
                required
              />
            </div>

            <div className="form-group">
              <label>Department *</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="form-control"
                required
              >
                <option value="">Select Department</option>
                {departments.map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>
          </div>

          {userType === 'student' && (
            <div className="form-row">
              <div className="form-group">
                <label>Student ID *</label>
                <input
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="e.g., CS2024001"
                  className="form-control"
                  required
                />
              </div>
              
              <div className="form-group">
                <label>Year *</label>
                <select
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="form-control"
                  required
                >
                  <option value="">Select Year</option>
                  <option value="1">1st Year</option>
                  <option value="2">2nd Year</option>
                  <option value="3">3rd Year</option>
                  <option value="4">4th Year</option>
                </select>
              </div>
            </div>
          )}

          {userType === 'faculty' && (
            <div className="form-row">
              <div className="form-group">
                <label>Faculty ID (Optional)</label>
                <input
                  type="text"
                  value={facultyId}
                  onChange={(e) => setFacultyId(e.target.value)}
                  placeholder="e.g., FAC001 (auto-generated if empty)"
                  className="form-control"
                />
              </div>
              <div className="form-group">
                <label>&nbsp;</label>
                <div style={{paddingTop: '8px'}}>
                  <small>Leave empty for auto-generation</small>
                </div>
              </div>
            </div>
          )}

          <button type="submit" disabled={loading} className="btn btn-primary">
            {loading ? `Adding ${userType}...` : `Add ${userType}`}
          </button>
        </form>
      </div>

      <div className="bulk-user-add card">
        <h3>Add Multiple {userType.charAt(0).toUpperCase() + userType.slice(1)}s</h3>
        <div className="form-group">
          <label>Department for all users</label>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="form-control"
          >
            <option value="">Select Department</option>
            {departments.map(dept => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>
        </div>
        
        <div className="form-group">
          <label>Email Addresses (one per line) *</label>
          <textarea
            value={bulkEmails}
            onChange={(e) => setBulkEmails(e.target.value)}
            placeholder="john.doe@example.com&#10;jane.smith@example.com&#10;..."
            rows="8"
            className="form-control"
          />
          <small>Each email will be used to create a user account</small>
        </div>
        
        <button onClick={addBulkUsers} disabled={loading || !department} className="btn btn-primary">
          {loading ? `Adding ${userType}s...` : `Add ${userType}s`}
        </button>
      </div>
    </div>
  );
};

// Assign Subjects Component
const AssignSubjectsComponent = () => {
  return <AssignSubjects />;
};

// View Attendance Component
const ViewAttendanceComponent = () => {
  const [viewType, setViewType] = useState('search');
  const [searchEmail, setSearchEmail] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [attendanceData, setAttendanceData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [branches, setBranches] = useState([]);
  const [subjects, setSubjects] = useState([]);

  useEffect(() => {
    loadBranches();
  }, []);

  useEffect(() => {
    if (selectedYear && selectedSemester && selectedBranch) {
      loadSubjects();
    }
  }, [selectedYear, selectedSemester, selectedBranch]);

  const loadBranches = async () => {
    try {
      const response = await adminService.getBranches();
      const branchesData = response.data || response;
      setBranches(branchesData);
    } catch (error) {
      console.error('Failed to load branches:', error);
    }
  };

  const loadSubjects = async () => {
    try {
      const response = await adminService.getSubjects({
        year: selectedYear,
        semester: selectedSemester,
        branch: selectedBranch
      });
      const subjectsData = response.data || response;
      setSubjects(subjectsData);
    } catch (error) {
      console.error('Failed to load subjects:', error);
    }
  };

  const searchStudentAttendance = async () => {
    if (!searchEmail) {
      alert('Please enter student email');
      return;
    }
    
    setLoading(true);
    try {
      const data = await adminService.getStudentAttendance(searchEmail);
      setAttendanceData(data.data || data);
    } catch (error) {
      console.error('Failed to fetch attendance:', error);
      alert('Failed to fetch attendance data');
    } finally {
      setLoading(false);
    }
  };

  const getGeneralAttendance = async () => {
    if (!selectedYear || !selectedSemester || !selectedBranch || !selectedSubject) {
      alert('Please select all filters');
      return;
    }

    setLoading(true);
    try {
      const data = await adminService.getGeneralAttendance({
        year: selectedYear,
        semester: selectedSemester,
        branch: selectedBranch,
        subject: selectedSubject
      });
      setAttendanceData(data.data || data);
    } catch (error) {
      console.error('Failed to fetch attendance:', error);
      alert('Failed to fetch attendance data');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="view-attendance">
      <div className="section-header">
        <h2>View Attendance</h2>
        <p>Access attendance records by student or subject</p>
      </div>

      <div className="view-type-selector">
        <button
          className={`btn ${viewType === 'search' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => {
            setViewType('search');
            setAttendanceData(null);
          }}
        >
          🔍 Search by Student
        </button>
        <button
          className={`btn ${viewType === 'general' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => {
            setViewType('general');
            setAttendanceData(null);
          }}
        >
          📊 General View
        </button>
      </div>

      {viewType === 'search' && (
        <div className="student-search card">
          <h3>Search Student Attendance</h3>
          <div className="search-form">
            <input
              type="email"
              value={searchEmail}
              onChange={(e) => setSearchEmail(e.target.value)}
              placeholder="Enter student email"
              className="form-control"
            />
            <button 
              onClick={searchStudentAttendance} 
              disabled={loading}
              className="btn btn-primary"
            >
              {loading ? 'Searching...' : 'Search'}
            </button>
          </div>
          
          {attendanceData && (
            <div className="attendance-results">
              <h4>Attendance for {attendanceData.student?.name || searchEmail}</h4>
              <div className="attendance-table">
                <table>
                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th>Present</th>
                      <th>Absent</th>
                      <th>Percentage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendanceData.subjects?.map((subject, index) => (
                      <tr key={index}>
                        <td>{subject.name}</td>
                        <td>{subject.present}</td>
                        <td>{subject.absent}</td>
                        <td>{subject.percentage}%</td>
                      </tr>
                    )) || (
                      <tr>
                        <td colSpan="4" className="text-center">No attendance data found</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {viewType === 'general' && (
        <div className="general-filters card">
          <h3>General Attendance View</h3>
          <div className="filters-grid">
            <select 
              value={selectedYear} 
              onChange={(e) => setSelectedYear(e.target.value)}
              className="form-control"
            >
              <option value="">Select Year</option>
              {[1, 2, 3, 4].map(year => (
                <option key={year} value={year}>{year} Year</option>
              ))}
            </select>

            <select 
              value={selectedSemester} 
              onChange={(e) => setSelectedSemester(e.target.value)}
              className="form-control"
            >
              <option value="">Select Semester</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map(sem => (
                <option key={sem} value={sem}>Semester {sem}</option>
              ))}
            </select>

            <select 
              value={selectedBranch} 
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="form-control"
            >
              <option value="">Select Branch</option>
              {branches.map(branch => (
                <option key={branch._id || branch.value} value={branch.name}>
                  {branch.name}
                </option>
              ))}
            </select>

            <select 
              value={selectedSubject} 
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="form-control"
            >
              <option value="">Select Subject</option>
              {subjects.map(subject => (
                <option key={subject._id} value={subject.name}>
                  {subject.name} ({subject.code})
                </option>
              ))}
            </select>

            <button 
              onClick={getGeneralAttendance} 
              disabled={loading}
              className="btn btn-primary"
            >
              {loading ? 'Loading...' : 'Get Attendance'}
            </button>
          </div>

          {attendanceData && (
            <div className="general-results">
              <h4>Attendance Results</h4>
              <div className="attendance-table">
                <table>
                  <thead>
                    <tr>
                      <th>Student Name</th>
                      <th>Email</th>
                      <th>Present</th>
                      <th>Absent</th>
                      <th>Percentage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendanceData.students?.map((student, index) => (
                      <tr key={index}>
                        <td>{student.name}</td>
                        <td>{student.email}</td>
                        <td>{student.present}</td>
                        <td>{student.absent}</td>
                        <td>{student.percentage}%</td>
                      </tr>
                    )) || (
                      <tr>
                        <td colSpan="5" className="text-center">No attendance data found</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Reports Component
const ReportsComponent = () => {
  const [reportType, setReportType] = useState('daily');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [branches, setBranches] = useState([]);

  useEffect(() => {
    loadBranches();
    const today = new Date();
    const oneWeekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    setStartDate(oneWeekAgo.toISOString().split('T')[0]);
    setEndDate(today.toISOString().split('T')[0]);
  }, []);

  const loadBranches = async () => {
    try {
      const response = await adminService.getBranches();
      const branchesData = response.data || response;
      setBranches(branchesData);
    } catch (error) {
      console.error('Failed to load branches:', error);
    }
  };

  const generateReport = async () => {
    if (!startDate || !endDate) {
      alert('Please select start and end dates');
      return;
    }

    setLoading(true);
    try {
      const data = await adminService.generateReport({
        type: reportType,
        startDate,
        endDate,
        branch: selectedBranch
      });
      setReportData(data.data || data);
    } catch (error) {
      console.error('Failed to generate report:', error);
      alert('Failed to generate report');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="reports">
      <div className="section-header">
        <h2>Reports</h2>
        <p>Generate attendance reports</p>
      </div>

      <div className="report-type-selector">
        {['daily', 'weekly', 'monthly'].map(type => (
          <button
            key={type}
            className={`btn ${reportType === type ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setReportType(type)}
          >
            {type === 'daily' ? '📅 Daily' : type === 'weekly' ? '📆 Weekly' : '📊 Monthly'} Report
          </button>
        ))}
      </div>

      <div className="report-filters card">
        <h3>Report Filters</h3>
        <div className="filters-grid">
          <div className="form-group">
            <label>Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Branch (Optional)</label>
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="form-control"
            >
              <option value="">All Branches</option>
              {branches.map(branch => (
                <option key={branch._id || branch.value} value={branch.name}>
                  {branch.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>&nbsp;</label>
            <button onClick={generateReport} disabled={loading} className="btn btn-primary">
              {loading ? 'Generating...' : 'Generate Report'}
            </button>
          </div>
        </div>
      </div>

      {reportData && (
        <div className="report-results card">
          <h3>{reportType.charAt(0).toUpperCase() + reportType.slice(1)} Attendance Report</h3>
          <div className="report-summary">
            <p><strong>Total Students:</strong> {reportData.totalStudents || 'N/A'}</p>
            <p><strong>Average Attendance:</strong> {reportData.averageAttendance || 'N/A'}%</p>
            <p><strong>Period:</strong> {new Date(reportData.startDate || startDate).toLocaleDateString()} - {new Date(reportData.endDate || endDate).toLocaleDateString()}</p>
          </div>
          
          <div className="report-table">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Subject</th>
                  <th>Present Students</th>
                  <th>Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {reportData.records?.map((record, index) => (
                  <tr key={index}>
                    <td>{new Date(record.date).toLocaleDateString()}</td>
                    <td>{record.subject}</td>
                    <td>{record.presentCount}/{record.totalStudents}</td>
                    <td>{record.percentage}%</td>
                  </tr>
                )) || (
                  <tr>
                    <td colSpan="4" className="text-center">No report data available</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// Settings Component
const SettingsComponent = () => {
  return (
    <div className="settings-page">
      <div className="page-header">
        <h1>System Settings</h1>
        <p>Configure system preferences and settings</p>
      </div>
      
      <div className="settings-grid">
        <div className="setting-card">
          <h3>⚙️ General Settings</h3>
          <div className="setting-item">
            <label>System Name</label>
            <input type="text" defaultValue="Smart Attendance System" className="form-control" />
          </div>
          <div className="setting-item">
            <label>Attendance Threshold</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input type="number" defaultValue="75" className="form-control" style={{ width: '80px' }} />
              <span>%</span>
            </div>
          </div>
        </div>

        <div className="setting-card">
          <h3>🔐 Security Settings</h3>
          <div className="setting-item">
            <label>Session Timeout</label>
            <select defaultValue="30" className="form-control">
              <option value="15">15 minutes</option>
              <option value="30">30 minutes</option>
              <option value="60">60 minutes</option>
            </select>
          </div>
          <div className="setting-item">
            <label>Password Policy</label>
            <select defaultValue="medium" className="form-control">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
        </div>

        <div className="setting-card">
          <h3>📊 Report Settings</h3>
          <div className="setting-item">
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input type="checkbox" defaultChecked />
              Auto-generate Reports
            </label>
          </div>
          <div className="setting-item">
            <label>Report Frequency</label>
            <select defaultValue="weekly" className="form-control">
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
        </div>
      </div>

      <div className="action-buttons">
        <button className="btn btn-primary">Save Settings</button>
        <button className="btn btn-secondary">Reset to Default</button>
      </div>
    </div>
  );
};

// Chart Components
const BranchAttendanceChart = ({ data }) => {
  if (!data || data.length === 0) {
    return <div className="chart-placeholder">No branch data available</div>;
  }

  return (
    <div className="chart">
      <div className="chart-bars">
        {data.map((item, index) => (
          <div key={index} className="chart-bar-container">
            <div 
              className="chart-bar" 
              style={{ height: `${item.percentage}%` }}
              title={`${item.branch}: ${item.percentage}%`}
            >
              <span className="chart-bar-value">{item.percentage}%</span>
            </div>
            <div className="chart-bar-label">{item.branch}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

const WeeklyTrendChart = ({ data }) => {
  if (!data || data.length === 0) {
    return <div className="chart-placeholder">No trend data available</div>;
  }

  const maxAttendance = Math.max(...data.map(item => item.attendance));

  return (
    <div className="chart">
      <div className="chart-line">
        {data.map((item, index) => (
          <div key={index} className="chart-point-container">
            <div 
              className="chart-point" 
              style={{ bottom: `${(item.attendance / maxAttendance) * 100}%` }}
              title={`${item.day}: ${item.attendance}%`}
            >
              <span className="chart-point-value">{item.attendance}%</span>
            </div>
            <div className="chart-point-label">{item.day}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminPage;
import React, { useState, useEffect } from 'react';
import Navbar from '../components/common/Navbar';
import FacultySidebar from '../components/faculty/FacultySidebar';
import Dashboard from '../components/faculty/Dashboard'; // ✅ Correct import
import Profile from '../components/faculty/Profile';     // ✅ Correct import
import AddStudent from '../components/faculty/AddStudent';
import GenerateQR from '../components/faculty/GenerateQR';
import AttendanceHistory from '../components/faculty/AttendanceHistory';
import facultyService from '../services/facultyService';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Box, useTheme, useMediaQuery } from '@mui/material';
import './FacultyPage.css';

const FacultyPage = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));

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
      const data = await facultyService.getDashboardStats();
      setDashboardData(data);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (tabId) => {
    console.log('Changing tab to:', tabId);
    setActiveTab(tabId);
    // Close sidebar on mobile after selection
    if (isMobile) {
      setSidebarOpen(false);
    }
  };

  const toggleSidebar = () => {
    console.log('Toggling sidebar, current state:', sidebarOpen);
    setSidebarOpen(!sidebarOpen);
  };

  const handleSidebarClose = () => {
    console.log('Closing sidebar');
    setSidebarOpen(false);
  };

  const renderContent = () => {
    console.log('Rendering content for tab:', activeTab);
    
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard data={dashboardData} loading={loading} />;
      case 'profile':
        return <Profile user={user} />;
      case 'add-student':
        return <AddStudent />;
      case 'generate-qr':
        return <GenerateQR user={user} />;
      case 'attendance-history':
        return <AttendanceHistory />;
      default:
        return <Dashboard data={dashboardData} loading={loading} />;
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Navbar 
        user={user} 
        onLogout={onLogout} 
        onMenuToggle={toggleSidebar}
        title="Smart Attendance System - Faculty Portal"
        showMenuButton={true}
      />
      
      <Box sx={{ display: 'flex', flexGrow: 1 }}>
        {/* Sidebar */}
        <FacultySidebar
          user={user}
          open={sidebarOpen}
          onClose={handleSidebarClose}
          items={sidebarItems}
          activeItem={activeTab}
          onItemClick={handleTabChange}
        />
        
        {/* Main Content Area */}
        <Box 
          component="main" 
          sx={{ 
            flexGrow: 1,
            p: 3,
            ml: { lg: 0 },
            width: { lg: `calc(100% - 280px)` },
            backgroundColor: '#f5f5f5',
            minHeight: 'calc(100vh - 64px)'
          }}
        >
          <Box sx={{ maxWidth: '1200px', mx: 'auto' }}>
            {loading && activeTab === 'dashboard' ? <LoadingSpinner /> : renderContent()}
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default FacultyPage;
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { authService, checkServerHealth } from '../services/api';
import faceRecognitionService from '../services/faceRecognition';
import LoadingSpinner from '../components/common/LoadingSpinner';
import FaceScanModal from '../components/face/FaceScanModal';
import './LoginPage.css';

const LoginPage = ({ onLogin }) => {
  const navigate = useNavigate();
  const location = useLocation();
  
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    role: 'student'
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [serverStatus, setServerStatus] = useState('checking');
  const [showFaceScan, setShowFaceScan] = useState(false);
  const [faceScanStatus, setFaceScanStatus] = useState('');
  const [faceServiceStatus, setFaceServiceStatus] = useState('loading');
  const [faceRegistrationStatus, setFaceRegistrationStatus] = useState('unknown');

  // Check server health and existing auth on component mount
  useEffect(() => {
    const initialize = async () => {
      try {
        // Check server health first
        const health = await checkServerHealth();
        setServerStatus('online');
        console.log('✅ Server is online:', health);

        // Initialize face recognition service
        try {
          await faceRecognitionService.loadModels();
          const status = await faceRecognitionService.getServiceStatus();
          setFaceServiceStatus(status.available ? 'ready' : 'fallback');
          console.log('✅ Face recognition service status:', status);
        } catch (faceError) {
          console.warn('⚠️ Face recognition service in fallback mode:', faceError);
          setFaceServiceStatus('fallback');
        }

      } catch (error) {
        setServerStatus('offline');
        console.error('❌ Server is offline:', error.message);
      }

      // Check if user is already logged in
      if (authService.isAuthenticated()) {
        try {
          console.log('🔐 Checking existing authentication...');
          const user = authService.getCurrentUser();
          if (user) {
            console.log('✅ User found in storage:', user.email);
            onLogin(user);
            const redirectPath = location.state?.from || `/${user.role}/dashboard`;
            console.log('🔄 Redirecting to:', redirectPath);
            navigate(redirectPath, { replace: true });
          }
        } catch (error) {
          console.log('❌ Token verification failed, clearing auth');
          authService.logout();
        }
      }
    };
    
    initialize();
  }, [navigate, onLogin, location]);

  // Check face registration status when student email is entered
  useEffect(() => {
    const checkFaceRegistration = async () => {
      if (formData.role === 'student' && formData.email && formData.email.includes('@')) {
        try {
          console.log('🔍 Checking face registration for:', formData.email);
          const response = await authService.checkFaceRegistration(formData.email);
          setFaceRegistrationStatus(response.faceRegistered ? 'registered' : 'not_registered');
          console.log('📊 Face registration status:', response);
        } catch (error) {
          console.log('❌ Face registration check failed:', error);
          setFaceRegistrationStatus('unknown');
        }
      }
    };

    checkFaceRegistration();
  }, [formData.email, formData.role]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    console.log(`📝 Input change: ${name} =`, value, `(type: ${typeof value})`);
    
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear message when user starts typing
    if (message) setMessage('');
    
    // Reset face registration status when email changes
    if (name === 'email') {
      setFaceRegistrationStatus('unknown');
    }
  };

  // Pre-filled credentials for testing
  const testCredentials = {
    admin: { email: 'princegupta09372@gmail.com', password: 'Admin123@' },
    faculty: { email: 'faculty.cs@example.com', password: 'Faculty123@' },
    student: { email: 'student1.cs@example.com', password: '' }
  };

  const handleTestLogin = (role) => {
    const credentials = testCredentials[role];
    console.log(`🧪 Loading test credentials for ${role}:`, credentials);
    
    setFormData(prev => ({
      ...prev,
      email: credentials.email,
      password: credentials.password,
      role: role
    }));
    setMessage(`✅ ${role.charAt(0).toUpperCase() + role.slice(1)} credentials loaded`);
  };

  // Register face for student
  const handleFaceRegistration = async (videoElement) => {
    try {
      setFaceScanStatus('registering');
      
      // Detect face and get descriptor
      const faceDescriptor = await faceRecognitionService.detectFace(videoElement);
      
      if (!faceDescriptor) {
        throw new Error('No face detected. Please ensure your face is clearly visible.');
      }

      setFaceScanStatus('saving');
      
      console.log('📸 Face registration for:', formData.email);
      
      // Register face with server
      const result = await authService.registerFace(faceDescriptor);

      if (result.success) {
        setFaceScanStatus('registered');
        setFaceRegistrationStatus('registered');
        setMessage('✅ Face registered successfully! You can now login with face recognition.');
        
        // Close modal after success
        setTimeout(() => {
          setShowFaceScan(false);
          setFaceScanStatus('');
        }, 3000);
      } else {
        throw new Error(result.message || 'Face registration failed');
      }

    } catch (error) {
      console.error('❌ Face registration error:', error);
      setFaceScanStatus('error');
      setMessage(`❌ ${error.message || 'Face registration failed. Please try again.'}`);
      
      // Auto-clear error after 5 seconds
      setTimeout(() => {
        setFaceScanStatus('');
        setMessage('');
      }, 5000);
    }
  };

  // Handle face scan for student login
  const handleFaceScan = async (videoElement) => {
    try {
      setFaceScanStatus('scanning');
      
      // Detect face and get descriptor
      const faceDescriptor = await faceRecognitionService.detectFace(videoElement);
      
      if (!faceDescriptor) {
        throw new Error('No face detected. Please ensure your face is clearly visible.');
      }

      setFaceScanStatus('verifying');
      
      // Prepare login data with face descriptor
      const loginCredentials = {
        email: formData.email,
        role: formData.role,
        faceData: faceDescriptor
      };

      console.log('🎭 Sending face login with:', {
        email: formData.email,
        role: formData.role,
        faceDataLength: faceDescriptor.length
      });

      // Perform login with face data
      const result = await authService.login(loginCredentials);

      if (result.success) {
        setFaceScanStatus('success');
        setMessage('✅ Face verification successful! Logging in...');
        
        // Notify parent component
        onLogin(result.user);
        
        // Close modal and redirect
        setTimeout(() => {
          setShowFaceScan(false);
          console.log('🔄 Redirecting student to:', `/${result.user.role}/dashboard`);
          navigate(`/${result.user.role}/dashboard`, { replace: true });
        }, 1500);
      } else {
        throw new Error(result.message || 'Face verification failed');
      }

    } catch (error) {
      console.error('❌ Face scan error:', error);
      setFaceScanStatus('error');
      
      // Enhanced error handling for face login
      if (error.message?.includes('Face not registered')) {
        setMessage('❌ Face not registered. Please register your face first.');
        setFaceRegistrationStatus('not_registered');
      } else {
        setMessage(`❌ ${error.message || 'Face verification failed. Please try again.'}`);
      }
      
      // Auto-clear error after 5 seconds
      setTimeout(() => {
        setFaceScanStatus('');
        setMessage('');
      }, 5000);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setLoading(true);

    // Debug the form data
    console.log('🔍 DEBUG Form Data:', {
      email: formData.email,
      emailType: typeof formData.email,
      role: formData.role,
      password: formData.password ? '***' : 'empty',
      faceRegistrationStatus: faceRegistrationStatus
    });

    try {
      // Enhanced validation
      if (!formData.email || typeof formData.email !== 'string') {
        setMessage('❌ Please enter a valid email address');
        setLoading(false);
        return;
      }

      const cleanEmail = formData.email.trim().toLowerCase();
      
      // Basic email format validation
      if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
        setMessage('❌ Please enter a valid email address');
        setLoading(false);
        return;
      }

      if (formData.role !== 'student' && !formData.password) {
        setMessage('❌ Password is required for faculty/admin login');
        setLoading(false);
        return;
      }

      console.log('🚀 Sending login with:', {
        email: cleanEmail,
        role: formData.role,
        hasPassword: !!formData.password,
        faceRegistrationStatus: faceRegistrationStatus
      });

      // For student login, initiate face scan or registration
      if (formData.role === 'student') {
        setLoading(false);
        
        // Check if face service is ready
        if (faceServiceStatus === 'loading') {
          setMessage('🔄 Face recognition service is initializing...');
          return;
        }

        // Check if face is registered
        if (faceRegistrationStatus === 'not_registered') {
          setMessage('📸 Face not registered. Please register your face first.');
          setShowFaceScan(true);
          return;
        } else if (faceRegistrationStatus === 'unknown') {
          // Try to check registration status
          try {
            const response = await authService.checkFaceRegistration(cleanEmail);
            if (!response.faceRegistered) {
              setMessage('📸 Face not registered. Please register your face first.');
              setFaceRegistrationStatus('not_registered');
              setShowFaceScan(true);
              return;
            }
          } catch (error) {
            console.log('⚠️ Could not check face registration, proceeding with login');
          }
        }
        
        setShowFaceScan(true);
        return;
      }

      // For faculty/admin, proceed with regular login
      const result = await authService.login({
        email: cleanEmail,
        password: formData.password,
        role: formData.role
      });

      console.log('🔐 Login API response:', result);

      if (result.success) {
        setMessage('✅ Login successful! Redirecting...');
        
        // Notify parent component
        onLogin(result.user);
        
        // Redirect based on role with enhanced logging
        const redirectPath = `/${result.user.role}/dashboard`;
        console.log('🔄 Preparing redirect to:', redirectPath);
        
        setTimeout(() => {
          console.log('🎯 Executing redirect to:', redirectPath);
          navigate(redirectPath, { replace: true });
        }, 1500);
      } else {
        setMessage(result.message || 'Login failed');
      }

    } catch (error) {
      console.error('❌ Login error:', error);
      
      // Enhanced error handling
      if (error.code === 'NETWORK_ERROR' || error.code === 'SERVER_OFFLINE') {
        setMessage('🌐 Cannot connect to server. Please make sure the backend is running on port 5001.');
      } else if (error.status === 401) {
        setMessage('❌ Invalid email or password');
      } else if (error.status === 403) {
        setMessage('🚫 Account deactivated. Please contact administrator.');
      } else if (error.status === 429) {
        setMessage('⏰ Too many login attempts. Please try again later.');
      } else if (error.message) {
        setMessage(`❌ ${error.message}`);
      } else {
        setMessage('❌ Login failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterRedirect = () => {
    navigate('/register');
  };

  const handleCloseFaceScan = () => {
    setShowFaceScan(false);
    setFaceScanStatus('');
  };

  // Determine modal mode based on face registration status
  const getFaceModalMode = () => {
    if (faceRegistrationStatus === 'not_registered') {
      return 'registration';
    }
    return 'login';
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-header">
          <div className="logo">
            <h1>🎓 Smart Attendance</h1>
          </div>
          <h2>Welcome Back</h2>
          <p>Sign in to your account</p>
        </div>

        {/* Server Status Alert */}
        {serverStatus === 'offline' && (
          <div className="server-error">
            <strong>⚠️ Server Connection Issue</strong>
            <p>Cannot connect to backend server. Please make sure:</p>
            <ul>
              <li>Backend server is running on port 5001</li>
              <li>Check terminal for server errors</li>
              <li>Refresh page after starting server</li>
            </ul>
          </div>
        )}

        {/* Face Service Status */}
        {faceServiceStatus === 'fallback' && (
          <div className="face-service-warning">
            <strong>⚠️ Face Recognition in Demo Mode</strong>
            <p>Using mock face recognition for demonstration purposes.</p>
          </div>
        )}

        {message && (
          <div className={`message ${message.includes('✅') ? 'success' : 'error'}`}>
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form">
          {/* Role Selection */}
          <div className="form-group">
            <label htmlFor="role">Login As *</label>
            <div className="role-selector">
              {[
                { value: 'student', label: '👨‍🎓 Student', icon: '🎓' },
                { value: 'faculty', label: '👨‍🏫 Faculty', icon: '📚' },
                { value: 'admin', label: '⚙️ Admin', icon: '⚙️' }
              ].map(role => (
                <div
                  key={role.value}
                  className={`role-option ${formData.role === role.value ? 'selected' : ''}`}
                  onClick={() => handleInputChange({ target: { name: 'role', value: role.value } })}
                >
                  <span className="role-icon">{role.icon}</span>
                  <span className="role-label">{role.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Email Input */}
          <div className="form-group">
            <label htmlFor="email">Email Address *</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              placeholder="Enter your registered email"
              required
              disabled={loading}
            />
          </div>

          {/* Password Input (for faculty/admin) */}
          {formData.role !== 'student' && (
            <div className="form-group">
              <label htmlFor="password">Password *</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder="Enter your password"
                required
                disabled={loading}
              />
            </div>
          )}

          {/* Student Login Notice */}
          {formData.role === 'student' && (
            <div className="student-notice">
              <p>📸 <strong>Face Recognition Login:</strong> Student login requires face verification for enhanced security.</p>
              <ul>
                <li>✅ Ensure good lighting</li>
                <li>✅ Face the camera directly</li>
                <li>✅ Remove sunglasses/hats</li>
                <li>
                  Face Status: 
                  <span className={`face-status ${faceRegistrationStatus}`}>
                    {faceRegistrationStatus === 'registered' ? ' ✅ Registered' : 
                     faceRegistrationStatus === 'not_registered' ? ' ❌ Not Registered' : 
                     ' 🔄 Checking...'}
                  </span>
                </li>
                <li>
                  Service: 
                  <span className={`face-status ${faceServiceStatus}`}>
                    {faceServiceStatus === 'ready' ? ' ✅ Ready' : 
                     faceServiceStatus === 'fallback' ? ' 🔄 Demo Mode' : 
                     ' ⏳ Loading...'}
                  </span>
                </li>
              </ul>
            </div>
          )}

          {/* Login Button */}
          <button
            type="submit"
            className="btn btn-primary btn-login"
            disabled={loading || serverStatus === 'offline' || (formData.role === 'student' && faceServiceStatus === 'loading')}
          >
            {loading ? (
              <>
                <LoadingSpinner size="small" />
                Signing In...
              </>
            ) : formData.role === 'student' ? (
              faceServiceStatus === 'loading' ? (
                '🔄 Initializing Face Recognition...'
              ) : faceRegistrationStatus === 'not_registered' ? (
                '📸 Register Face'
              ) : (
                '👤 Sign In with Face Recognition'
              )
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        {/* Quick Test Login Buttons */}
        <div className="test-logins">
          <h4>🚀 Quick Test Logins</h4>
          <div className="test-buttons">
            <button 
              type="button"
              className="test-btn admin"
              onClick={() => handleTestLogin('admin')}
              disabled={loading}
            >
              👑 Admin
            </button>
            <button 
              type="button"
              className="test-btn faculty"
              onClick={() => handleTestLogin('faculty')}
              disabled={loading}
            >
              👨‍🏫 Faculty
            </button>
            <button 
              type="button"
              className="test-btn student"
              onClick={() => handleTestLogin('student')}
              disabled={loading || faceServiceStatus === 'loading'}
            >
              🎓 Student
            </button>
          </div>
        </div>

        {/* Demo Credentials */}
        <div className="demo-credentials">
          <h4>🔐 Demo Credentials</h4>
          <div className="credentials-list">
            <div className="credential-item">
              <strong>Admin:</strong> princegupta09372@gmail.com / Admin123@
            </div>
            <div className="credential-item">
              <strong>Faculty:</strong> faculty.cs@example.com / Faculty123@
            </div>
            <div className="credential-item">
              <strong>Student:</strong> student1.cs@example.com (Face recognition required)
            </div>
          </div>
        </div>

        {/* Registration Prompt */}
        <div className="register-prompt">
          <p>Don't have an account? Contact administrator to get whitelisted.</p>
          <button
            type="button"
            onClick={handleRegisterRedirect}
            className="btn btn-link"
            disabled={loading}
          >
            Registration Info
          </button>
        </div>

        {/* Security Features Info */}
        <div className="security-features">
          <h4>🔒 Security Features</h4>
          <ul>
            <li>✅ Face recognition for students</li>
            <li>✅ Email whitelisting</li>
            <li>✅ JWT token authentication</li>
            <li>✅ Rate limiting protection</li>
            <li>✅ Secure password hashing</li>
          </ul>
        </div>

        {/* Server Status */}
        <div className="server-status">
          <p>
            <strong>Server Status:</strong> 
            <span className={serverStatus === 'online' ? 'status-online' : 'status-offline'}>
              {serverStatus === 'online' ? ' ✅ Online' : ' ❌ Offline'}
            </span>
          </p>
          {serverStatus === 'offline' && (
            <p className="status-help">
              💡 Make sure to run: <code>npm start</code> in your server directory
            </p>
          )}
        </div>
      </div>

      {/* Face Scan Modal */}
      {showFaceScan && (
        <FaceScanModal
          isOpen={showFaceScan}
          onClose={handleCloseFaceScan}
          onFaceScan={getFaceModalMode() === 'login' ? handleFaceScan : handleFaceRegistration}
          onFaceRegister={handleFaceRegistration}
          status={faceScanStatus}
          userEmail={formData.email}
          serviceStatus={faceServiceStatus}
          mode={getFaceModalMode()}
          faceRegistrationStatus={faceRegistrationStatus}
        />
      )}
    </div>
  );
};

export default LoginPage;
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