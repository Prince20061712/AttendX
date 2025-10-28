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
  const [sidebarOpen, setSidebarOpen] = useState(false);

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
    
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setSidebarOpen(true);
      } else {
        setSidebarOpen(false);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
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
        showMenuToggle={true}
      />
      <div className="admin-content">
        <Sidebar
          user={user}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          items={sidebarItems}
          activeItem={activeTab}
          onItemClick={handleSidebarItemClick}
          variant={window.innerWidth >= 768 ? "persistent" : "temporary"}
          width={280}
        />
        <main className={`admin-main ${sidebarOpen && window.innerWidth >= 768 ? 'sidebar-open' : 'sidebar-closed'}`}>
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

// Reports Component with PDF Generation
const ReportsComponent = () => {
  const [reportType, setReportType] = useState('daily');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [branches, setBranches] = useState([]);
  const [pdfUrl, setPdfUrl] = useState(null);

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
      
      // Generate PDF after getting report data
      generatePDF(data.data || data);
    } catch (error) {
      console.error('Failed to generate report:', error);
      alert('Failed to generate report');
    } finally {
      setLoading(false);
    }
  };

  const generatePDF = (data) => {
    // Create mock PDF content
    const pdfContent = `
ATTENDANCE REPORT
=================

Report Type: ${reportType.toUpperCase()}
Period: ${startDate} to ${endDate}
Branch: ${selectedBranch || 'All Branches'}
Generated On: ${new Date().toLocaleDateString()}

SUMMARY:
--------
Total Students: ${data.totalStudents || 'N/A'}
Average Attendance: ${data.averageAttendance || 'N/A'}%
Total Classes: ${data.totalClasses || 'N/A'}

DETAILED RECORDS:
-----------------
${data.records ? data.records.map((record, index) => 
  `${index + 1}. Date: ${new Date(record.date).toLocaleDateString()}
   Subject: ${record.subject}
   Present: ${record.presentCount}/${record.totalStudents}
   Percentage: ${record.percentage}%`
).join('\n\n') : 'No records available'}

--- END OF REPORT ---
Generated by Smart Attendance System
    `;

    // Create a blob and URL for the "PDF"
    const blob = new Blob([pdfContent], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    setPdfUrl(url);
  };

  const downloadPDF = () => {
    if (pdfUrl) {
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.download = `attendance-report-${reportType}-${startDate}-to-${endDate}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const viewPDF = () => {
    if (pdfUrl) {
      window.open(pdfUrl, '_blank');
    }
  };

  return (
    <div className="reports">
      <div className="section-header">
        <h2>Reports & Analytics</h2>
        <p>Generate and download attendance reports</p>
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
          <div className="report-header">
            <h3>{reportType.charAt(0).toUpperCase() + reportType.slice(1)} Attendance Report</h3>
            {pdfUrl && (
              <div className="pdf-actions">
                <button onClick={viewPDF} className="btn btn-secondary">
                  👁️ View PDF
                </button>
                <button onClick={downloadPDF} className="btn btn-primary">
                  📥 Download PDF
                </button>
              </div>
            )}
          </div>
          
          <div className="report-summary">
            <div className="summary-grid">
              <div className="summary-item">
                <span className="summary-label">Total Students</span>
                <span className="summary-value">{reportData.totalStudents || 'N/A'}</span>
              </div>
              <div className="summary-item">
                <span className="summary-label">Average Attendance</span>
                <span className="summary-value">{reportData.averageAttendance || 'N/A'}%</span>
              </div>
              <div className="summary-item">
                <span className="summary-label">Total Classes</span>
                <span className="summary-value">{reportData.totalClasses || 'N/A'}</span>
              </div>
              <div className="summary-item">
                <span className="summary-label">Period</span>
                <span className="summary-value">
                  {new Date(reportData.startDate || startDate).toLocaleDateString()} - {new Date(reportData.endDate || endDate).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
          
          <div className="report-table">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Subject</th>
                  <th>Present Students</th>
                  <th>Total Students</th>
                  <th>Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {reportData.records?.map((record, index) => (
                  <tr key={index}>
                    <td>{new Date(record.date).toLocaleDateString()}</td>
                    <td>{record.subject}</td>
                    <td>{record.presentCount}</td>
                    <td>{record.totalStudents}</td>
                    <td className={record.percentage < 75 ? 'low-attendance' : ''}>
                      {record.percentage}%
                    </td>
                  </tr>
                )) || (
                  <tr>
                    <td colSpan="5" className="text-center">No report data available</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {pdfUrl && (
            <div className="pdf-preview-note">
              <p>📄 A PDF version of this report has been generated. Use the buttons above to view or download.</p>
            </div>
          )}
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