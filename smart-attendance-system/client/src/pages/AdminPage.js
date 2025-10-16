import React, { useState, useEffect } from 'react';
import  Navbar  from '../components/common/Navbar';
import  Sidebar  from '../components/common/Sidebar';
import { adminService } from '../services/adminService';
import  LoadingSpinner  from '../components/common/LoadingSpinner';
import './AdminPage.css';

const AdminPage = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);

  const sidebarItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'add-subjects', label: 'Add Subjects', icon: '📚' },
    { id: 'add-users', label: 'Add Users', icon: '👥' },
    { id: 'view-attendance', label: 'View Attendance', icon: '📋' },
    { id: 'reports', label: 'Reports', icon: '📈' }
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
    } finally {
      setLoading(false);
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardComponent data={dashboardData} />;
      case 'add-subjects':
        return <AddSubjectsComponent />;
      case 'add-users':
        return <AddUsersComponent />;
      case 'view-attendance':
        return <ViewAttendanceComponent />;
      case 'reports':
        return <ReportsComponent />;
      default:
        return <DashboardComponent data={dashboardData} />;
    }
  };

  return (
    <div className="admin-page">
      <Navbar user={user} onLogout={onLogout} />
      <div className="admin-content">
        <Sidebar
          items={sidebarItems}
          activeItem={activeTab}
          onItemClick={setActiveTab}
        />
        <main className="admin-main">
          {loading && activeTab === 'dashboard' ? <LoadingSpinner /> : renderContent()}
        </main>
      </div>
    </div>
  );
};

export default AdminPage;

// Dashboard Component
const DashboardComponent = ({ data }) => {
  if (!data) return <LoadingSpinner />;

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
            <h3>{data.totalStudents}</h3>
            <p>Total Students</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">👨‍🏫</div>
          <div className="stat-info">
            <h3>{data.totalFaculty}</h3>
            <p>Total Faculty</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">📚</div>
          <div className="stat-info">
            <h3>{data.totalSubjects}</h3>
            <p>Total Subjects</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">📊</div>
          <div className="stat-info">
            <h3>{data.averageAttendance}%</h3>
            <p>Average Attendance</p>
          </div>
        </div>
      </div>

      <div className="dashboard-charts">
        <div className="chart-container">
          <h3>Attendance by Branch</h3>
          <BranchAttendanceChart data={data.branchAttendance} />
        </div>

        <div className="chart-container">
          <h3>Weekly Attendance Trend</h3>
          <WeeklyTrendChart data={data.weeklyTrend} />
        </div>
      </div>

      <div className="recent-activity">
        <h3>Recent Activity</h3>
        <div className="activity-list">
          {data.recentActivities?.map((activity, index) => (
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

// In your AdminPage.js, add user management functionality
const AddUserForm = () => {
  const [formData, setFormData] = useState({
    email: '',
    role: 'student',
    name: '',
    branch: '',
    semester: '',
    rollNumber: '',
    phoneNumber: ''
  });

  const handleAddUser = async () => {
    try {
      const response = await adminService.addUser(formData);
      alert('User added successfully! They can now register.');
    } catch (error) {
      alert('Error adding user: ' + error.message);
    }
  };

  return (
    <div>
      <h3>Add User to Whitelist</h3>
      {/* Form fields for user details */}
      <button onClick={handleAddUser}>Add User</button>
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
      const data = await adminService.getBranches();
      setBranches(data);
    } catch (error) {
      console.error('Failed to load branches:', error);
    }
  };

  const addBranch = async () => {
    if (!newBranch.trim()) return;

    try {
      await adminService.addBranch({ name: newBranch.trim() });
      setMessage('Branch added successfully!');
      setNewBranch('');
      loadBranches();
    } catch (error) {
      setMessage('Failed to add branch');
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
    } catch (error) {
      setMessage('Failed to add subject');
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

      {message && <div className="message">{message}</div>}

      {/* Course Configuration */}
      <div className="course-config">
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

      {/* Add Branch */}
      <div className="add-branch">
        <h3>Add New Branch</h3>
        <div className="branch-input">
          <input
            type="text"
            value={newBranch}
            onChange={(e) => setNewBranch(e.target.value)}
            placeholder="Enter branch name (e.g., Computer Science)"
          />
          <button onClick={addBranch}>Add Branch</button>
        </div>
      </div>

      {/* Current Branches */}
      <div className="current-branches">
        <h3>Current Branches</h3>
        <div className="branches-list">
          {branches.map((branch) => (
            <div key={branch._id} className="branch-item">
              {branch.name}
            </div>
          ))}
        </div>
      </div>

      {/* Add Subject */}
      <div className="add-subject">
        <h3>Add Subject</h3>
        <form onSubmit={addSubject}>
          <div className="form-row">
            <div className="form-group">
              <label>Year</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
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
                required
              >
                <option value="">Select Branch</option>
                {branches.map(branch => (
                  <option key={branch._id} value={branch._id}>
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
                required
              />
            </div>
          </div>

          <button type="submit" disabled={loading}>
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
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [bulkEmails, setBulkEmails] = useState('');

  const addSingleUser = async (e) => {
    e.preventDefault();
    if (!email || !name) {
      setMessage('Please fill all fields');
      return;
    }

    setLoading(true);
    try {
      await adminService.addUser({
        email: email.trim(),
        name: name.trim(),
        role: userType,
        temporaryPassword: generateTempPassword()
      });
      setMessage(`${userType} added successfully!`);
      setEmail('');
      setName('');
    } catch (error) {
      setMessage(`Failed to add ${userType}`);
    } finally {
      setLoading(false);
    }
  };

  const addBulkUsers = async () => {
    const emails = bulkEmails.split('\n').filter(email => email.trim());
    if (emails.length === 0) {
      setMessage('Please enter at least one email');
      return;
    }

    setLoading(true);
    try {
      await adminService.addBulkUsers({
        emails: emails.map(email => email.trim()),
        role: userType
      });
      setMessage(`${emails.length} ${userType}s added successfully!`);
      setBulkEmails('');
    } catch (error) {
      setMessage(`Failed to add ${userType}s`);
    } finally {
      setLoading(false);
    }
  };

  const generateTempPassword = () => {
    return Math.random().toString(36).slice(-8);
  };

  return (
    <div className="add-users">
      <div className="section-header">
        <h2>Add Users</h2>
        <p>Add faculty and students to the system</p>
      </div>

      {message && <div className="message">{message}</div>}

      <div className="user-type-selector">
        <button
          className={userType === 'student' ? 'active' : ''}
          onClick={() => setUserType('student')}
        >
          👨‍🎓 Students
        </button>
        <button
          className={userType === 'faculty' ? 'active' : ''}
          onClick={() => setUserType('faculty')}
        >
          👨‍🏫 Faculty
        </button>
      </div>

      {/* Single User Add */}
      <div className="single-user-add">
        <h3>Add Single {userType}</h3>
        <form onSubmit={addSingleUser}>
          <div className="form-group">
            <label>Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter full name"
              required
            />
          </div>
          <div className="form-group">
            <label>Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email address"
              required
            />
          </div>
          <button type="submit" disabled={loading}>
            {loading ? `Adding ${userType}...` : `Add ${userType}`}
          </button>
        </form>
      </div>

      {/* Bulk User Add */}
      <div className="bulk-user-add">
        <h3>Add Multiple {userType}s</h3>
        <div className="form-group">
          <label>Email Addresses (one per line)</label>
          <textarea
            value={bulkEmails}
            onChange={(e) => setBulkEmails(e.target.value)}
            placeholder="john.doe@example.com&#10;jane.smith@example.com&#10;..."
            rows="10"
          />
        </div>
        <button onClick={addBulkUsers} disabled={loading}>
          {loading ? `Adding ${userType}s...` : `Add ${userType}s`}
        </button>
      </div>
    </div>
  );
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
      const data = await adminService.getBranches();
      setBranches(data);
    } catch (error) {
      console.error('Failed to load branches:', error);
    }
  };

  const loadSubjects = async () => {
    try {
      const data = await adminService.getSubjects({
        year: selectedYear,
        semester: selectedSemester,
        branch: selectedBranch
      });
      setSubjects(data);
    } catch (error) {
      console.error('Failed to load subjects:', error);
    }
  };

  const searchStudentAttendance = async () => {
    if (!searchEmail) return;
    
    setLoading(true);
    try {
      const data = await adminService.getStudentAttendance(searchEmail);
      setAttendanceData(data);
    } catch (error) {
      console.error('Failed to fetch attendance:', error);
    } finally {
      setLoading(false);
    }
  };

  const getGeneralAttendance = async () => {
    if (!selectedYear || !selectedSemester || !selectedBranch || !selectedSubject) {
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
      setAttendanceData(data);
    } catch (error) {
      console.error('Failed to fetch attendance:', error);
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
          className={viewType === 'search' ? 'active' : ''}
          onClick={() => setViewType('search')}
        >
          🔍 Search by Student
        </button>
        <button
          className={viewType === 'general' ? 'active' : ''}
          onClick={() => setViewType('general')}
        >
          📊 General View
        </button>
      </div>

      {viewType === 'search' && (
        <div className="student-search">
          <div className="search-form">
            <input
              type="email"
              value={searchEmail}
              onChange={(e) => setSearchEmail(e.target.value)}
              placeholder="Enter student email"
            />
            <button onClick={searchStudentAttendance} disabled={loading}>
              {loading ? 'Searching...' : 'Search'}
            </button>
          </div>
          
          {attendanceData && (
            <div className="attendance-results">
              <h3>Attendance for {attendanceData.studentName}</h3>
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
                    {attendanceData.subjects.map((subject, index) => (
                      <tr key={index}>
                        <td>{subject.name}</td>
                        <td>{subject.present}</td>
                        <td>{subject.absent}</td>
                        <td>{subject.percentage}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {viewType === 'general' && (
        <div className="general-filters">
          <div className="filters-grid">
            <select value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)}>
              <option value="">Select Year</option>
              {[1, 2, 3, 4].map(year => (
                <option key={year} value={year}>{year} Year</option>
              ))}
            </select>

            <select value={selectedSemester} onChange={(e) => setSelectedSemester(e.target.value)}>
              <option value="">Select Semester</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map(sem => (
                <option key={sem} value={sem}>Semester {sem}</option>
              ))}
            </select>

            <select value={selectedBranch} onChange={(e) => setSelectedBranch(e.target.value)}>
              <option value="">Select Branch</option>
              {branches.map(branch => (
                <option key={branch._id} value={branch._id}>{branch.name}</option>
              ))}
            </select>

            <select value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}>
              <option value="">Select Subject</option>
              {subjects.map(subject => (
                <option key={subject._id} value={subject._id}>{subject.name}</option>
              ))}
            </select>

            <button onClick={getGeneralAttendance} disabled={loading}>
              {loading ? 'Loading...' : 'Get Attendance'}
            </button>
          </div>

          {attendanceData && (
            <div className="general-results">
              <h3>Attendance for {attendanceData.subjectName}</h3>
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
                    {attendanceData.students.map((student, index) => (
                      <tr key={index}>
                        <td>{student.name}</td>
                        <td>{student.email}</td>
                        <td>{student.present}</td>
                        <td>{student.absent}</td>
                        <td>{student.percentage}%</td>
                      </tr>
                    ))}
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

// Add this to your AdminPage temporarily
<button onClick={() => {
  localStorage.clear();
  window.location.href = '/login';
}}>
  Force Logout
</button>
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
  }, []);

  const loadBranches = async () => {
    try {
      const data = await adminService.getBranches();
      setBranches(data);
    } catch (error) {
      console.error('Failed to load branches:', error);
    }
  };

  const generateReport = async () => {
    setLoading(true);
    try {
      const data = await adminService.generateReport({
        type: reportType,
        startDate,
        endDate,
        branch: selectedBranch
      });
      setReportData(data);
    } catch (error) {
      console.error('Failed to generate report:', error);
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
        <button
          className={reportType === 'daily' ? 'active' : ''}
          onClick={() => setReportType('daily')}
        >
          📅 Daily Report
        </button>
        <button
          className={reportType === 'weekly' ? 'active' : ''}
          onClick={() => setReportType('weekly')}
        >
          📆 Weekly Report
        </button>
        <button
          className={reportType === 'monthly' ? 'active' : ''}
          onClick={() => setReportType('monthly')}
        >
          📊 Monthly Report
        </button>
      </div>

      <div className="report-filters">
        <div className="form-group">
          <label>Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label>End Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label>Branch (Optional)</label>
          <select
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
          >
            <option value="">All Branches</option>
            {branches.map(branch => (
              <option key={branch._id} value={branch._id}>{branch.name}</option>
            ))}
          </select>
        </div>

        <button onClick={generateReport} disabled={loading}>
          {loading ? 'Generating...' : 'Generate Report'}
        </button>
      </div>

      {reportData && (
        <div className="report-results">
          <h3>{reportType.charAt(0).toUpperCase() + reportType.slice(1)} Attendance Report</h3>
          <div className="report-summary">
            <p>Total Students: {reportData.totalStudents}</p>
            <p>Average Attendance: {reportData.averageAttendance}%</p>
            <p>Period: {new Date(reportData.startDate).toLocaleDateString()} - {new Date(reportData.endDate).toLocaleDateString()}</p>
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
                {reportData.records.map((record, index) => (
                  <tr key={index}>
                    <td>{new Date(record.date).toLocaleDateString()}</td>
                    <td>{record.subject}</td>
                    <td>{record.presentCount}/{record.totalStudents}</td>
                    <td>{record.percentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// Chart Components (Placeholder implementations)
const BranchAttendanceChart = ({ data }) => {
  return (
    <div className="chart">
      <p>Branch attendance chart would be displayed here</p>
      <div className="chart-placeholder">
        {data && data.map((item, index) => (
          <div key={index} className="chart-bar" style={{ height: `${item.percentage}%` }}>
            {item.branch}
          </div>
        ))}
      </div>
    </div>
  );
};

const WeeklyTrendChart = ({ data }) => {
  return (
    <div className="chart">
      <p>Weekly trend chart would be displayed here</p>
      <div className="chart-placeholder">
        {data && data.map((item, index) => (
          <div key={index} className="chart-point" style={{ left: `${index * 20}px`, bottom: `${item.attendance}%` }}>
            {item.day}
          </div>
        ))}
      </div>
    </div>
  );
};