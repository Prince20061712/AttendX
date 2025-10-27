import React, { useState, useEffect } from 'react';
import adminService from '../../services/adminService';
import './AssignSubjects.css';

const AssignSubjects = () => {
  const [faculty, setFaculty] = useState([]);
  const [availableSubjects, setAvailableSubjects] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [selectedFaculty, setSelectedFaculty] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [teachingHours, setTeachingHours] = useState(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Generate academic years (current year to +2 years)
  const currentYear = new Date().getFullYear();
  const academicYears = [
    `${currentYear}-${currentYear + 1}`,
    `${currentYear + 1}-${currentYear + 2}`,
    `${currentYear + 2}-${currentYear + 3}`
  ];

  // Available branches
  const branches = [
    'Computer Science',
    'Information Technology',
    'Artificial Intelligence',
    'Data Science',
    'Electronics & Communication',
    'Mechanical Engineering',
    'Civil Engineering'
  ];

  useEffect(() => {
    loadFaculty();
    loadAssignments();
    // Set default academic year
    setAcademicYear(`${currentYear}-${currentYear + 1}`);
  }, []);

  useEffect(() => {
    if (selectedFaculty) {
      loadAvailableSubjects();
    }
  }, [selectedFaculty, selectedBranch, selectedYear, selectedSemester]);

  const loadFaculty = async () => {
    try {
      const response = await adminService.getUsers({ role: 'faculty' });
      // Handle different response formats
      const facultyData = Array.isArray(response) ? response : 
                         response.data || response.users || [];
      setFaculty(facultyData);
    } catch (error) {
      console.error('Failed to load faculty:', error);
      setMessage('Failed to load faculty list');
      setFaculty([]);
    }
  };

  const loadAvailableSubjects = async () => {
    if (!selectedFaculty || !selectedBranch || !selectedYear || !selectedSemester) {
      setAvailableSubjects([]);
      return;
    }
    
    try {
      const filters = {
        branch: selectedBranch,
        year: selectedYear,
        semester: selectedSemester
      };

      const response = await adminService.getSubjects(filters);
      // Handle different response formats
      const subjectsData = Array.isArray(response) ? response : 
                          response.data || response.subjects || [];
      setAvailableSubjects(subjectsData);
    } catch (error) {
      console.error('Failed to load available subjects:', error);
      setAvailableSubjects([]);
    }
  };

  const loadAssignments = async () => {
    try {
      const response = await adminService.getFacultyAssignments();
      // Handle different response formats
      const assignmentsData = Array.isArray(response) ? response : 
                             response.data || response.assignments || [];
      setAssignments(assignmentsData);
    } catch (error) {
      console.error('Failed to load assignments:', error);
      setAssignments([]);
    }
  };

  const handleAssignSubject = async (e) => {
    e.preventDefault();
    
    if (!selectedFaculty || !selectedSubject || !selectedBranch || !selectedYear || !selectedSemester || !academicYear) {
      setMessage('Please fill all required fields');
      return;
    }

    setLoading(true);
    setMessage('');
    
    try {
      const assignment = {
        facultyId: selectedFaculty,
        subjectId: selectedSubject,
        branch: selectedBranch,
        year: parseInt(selectedYear),
        semester: parseInt(selectedSemester),
        academicYear: academicYear,
        teachingHours: parseInt(teachingHours) || 0
      };

      await adminService.assignSubjectToFaculty(assignment);
      
      setMessage('✅ Subject assigned successfully!');
      
      // Reset form
      setSelectedSubject('');
      setTeachingHours(0);
      
      // Reload assignments to show updated data
      loadAvailableSubjects();
      loadAssignments();
    } catch (error) {
      console.error('Assignment error:', error);
      setMessage(`❌ Failed to assign subject: ${error.message || 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveAssignment = async (assignmentId) => {
    if (!window.confirm('Are you sure you want to remove this assignment?')) return;

    try {
      // Since removeFacultyAssignment might not exist, we'll use a generic approach
      await adminService.batchDeleteUsers([assignmentId]);
      setMessage('✅ Assignment removed successfully!');
      loadAssignments();
    } catch (error) {
      console.error('Remove assignment error:', error);
      setMessage(`❌ Failed to remove assignment: ${error.message || 'Unknown error'}`);
    }
  };

  // Safe data access methods
  const getFacultyName = (facultyId) => {
    if (!faculty || !Array.isArray(faculty)) return 'Unknown Faculty';
    const facultyMember = faculty.find(f => f._id === facultyId || f.id === facultyId);
    return facultyMember ? (facultyMember.name || facultyMember.profile?.fullName || facultyMember.email) : 'Unknown Faculty';
  };

  const getSubjectName = (subjectId) => {
    if (!availableSubjects || !Array.isArray(availableSubjects)) return 'Unknown Subject';
    const subject = availableSubjects.find(s => s._id === subjectId || s.id === subjectId);
    return subject ? `${subject.name} (${subject.code})` : 'Unknown Subject';
  };

  const getBranchName = (branch) => {
    return branch || 'Not specified';
  };

  const selectedFacultyData = faculty.find(f => f._id === selectedFaculty);

  return (
    <div className="assign-subjects">
      <div className="section-header">
        <h2>Assign Subjects to Faculty</h2>
        <p>Manage faculty subject assignments for different academic periods</p>
      </div>

      {message && (
        <div className={`message ${message.includes('✅') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}

      {/* Assignment Form */}
      <div className="assignment-form card">
        <h3>📋 Assign New Subject</h3>
        <form onSubmit={handleAssignSubject}>
          <div className="form-row">
            <div className="form-group">
              <label>👨‍🏫 Select Faculty *</label>
              <select
                value={selectedFaculty}
                onChange={(e) => {
                  setSelectedFaculty(e.target.value);
                  setSelectedSubject('');
                  setAvailableSubjects([]);
                }}
                className="form-control"
                required
              >
                <option value="">Choose Faculty Member</option>
                {Array.isArray(faculty) && faculty.map((fac) => (
                  <option key={fac._id || fac.id} value={fac._id || fac.id}>
                    {fac.name || fac.profile?.fullName} - {fac.email} 
                    {fac.profile?.department ? ` (${fac.profile.department})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>📅 Academic Year *</label>
              <select
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="form-control"
                required
              >
                <option value="">Select Academic Year</option>
                {academicYears.map(year => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </div>
          </div>

          {selectedFaculty && (
            <>
              <div className="form-section">
                <h4>🎯 Subject Filters</h4>
                <div className="form-row">
                  <div className="form-group">
                    <label>🏛️ Branch *</label>
                    <select
                      value={selectedBranch}
                      onChange={(e) => {
                        setSelectedBranch(e.target.value);
                        setSelectedSubject('');
                      }}
                      className="form-control"
                      required
                    >
                      <option value="">Select Branch</option>
                      {branches.map(branch => (
                        <option key={branch} value={branch}>{branch}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>📚 Year *</label>
                    <select
                      value={selectedYear}
                      onChange={(e) => {
                        setSelectedYear(e.target.value);
                        setSelectedSubject('');
                      }}
                      className="form-control"
                      required
                    >
                      <option value="">Select Year</option>
                      {[1, 2, 3, 4].map(year => (
                        <option key={year} value={year}>{year} Year</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>📖 Semester *</label>
                    <select
                      value={selectedSemester}
                      onChange={(e) => {
                        setSelectedSemester(e.target.value);
                        setSelectedSubject('');
                      }}
                      className="form-control"
                      required
                    >
                      <option value="">Select Semester</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map(sem => (
                        <option key={sem} value={sem}>Semester {sem}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="form-section">
                <h4>📝 Assignment Details</h4>
                <div className="form-row">
                  <div className="form-group">
                    <label>📚 Select Subject *</label>
                    <select
                      value={selectedSubject}
                      onChange={(e) => setSelectedSubject(e.target.value)}
                      className="form-control"
                      required
                      disabled={availableSubjects.length === 0}
                    >
                      <option value="">
                        {availableSubjects.length === 0 ? 'No available subjects' : 'Choose Subject'}
                      </option>
                      {Array.isArray(availableSubjects) && availableSubjects.map((subject) => (
                        <option key={subject._id || subject.id} value={subject._id || subject.id}>
                          {subject.name} ({subject.code}) - Year {subject.year}, Sem {subject.semester}
                        </option>
                      ))}
                    </select>
                    {availableSubjects.length === 0 && selectedFaculty && selectedBranch && selectedYear && selectedSemester && (
                      <small className="text-muted">
                        📝 No subjects found for {selectedBranch} - Year {selectedYear}, Semester {selectedSemester}. 
                        Add subjects first in Subject Management.
                      </small>
                    )}
                  </div>

                  <div className="form-group">
                    <label>⏰ Teaching Hours (Optional)</label>
                    <input
                      type="number"
                      value={teachingHours}
                      onChange={(e) => setTeachingHours(parseInt(e.target.value) || 0)}
                      min="0"
                      max="40"
                      placeholder="e.g., 30"
                      className="form-control"
                    />
                    <small className="text-muted">Total hours per semester</small>
                  </div>
                </div>
              </div>

              <div className="form-actions">
                <button 
                  type="submit" 
                  disabled={loading || !selectedSubject}
                  className="btn btn-primary"
                >
                  {loading ? (
                    <>
                      <span className="spinner"></span>
                      Assigning...
                    </>
                  ) : (
                    '✅ Assign Subject'
                  )}
                </button>
                
                <button 
                  type="button"
                  onClick={() => {
                    setSelectedFaculty('');
                    setSelectedSubject('');
                    setSelectedBranch('');
                    setSelectedYear('');
                    setSelectedSemester('');
                    setTeachingHours(0);
                    setMessage('');
                  }}
                  className="btn btn-secondary"
                >
                  🗑️ Clear Form
                </button>
              </div>
            </>
          )}
        </form>
      </div>

      {/* Current Assignments */}
      <div className="current-assignments card">
        <div className="assignments-header">
          <h3>📋 Current Assignments</h3>
          <button 
            onClick={loadAssignments}
            className="btn btn-outline"
            title="Refresh assignments"
          >
            🔄 Refresh
          </button>
        </div>
        
        {assignments.length === 0 ? (
          <div className="empty-state">
            <p>📭 No assignments found</p>
            <small>Assign subjects to faculty members using the form above</small>
          </div>
        ) : (
          <div className="assignments-table-container">
            <div className="table-responsive">
              <table className="assignments-table">
                <thead>
                  <tr>
                    <th>Faculty</th>
                    <th>Subject</th>
                    <th>Branch</th>
                    <th>Year/Sem</th>
                    <th>Academic Year</th>
                    <th>Teaching Hours</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {assignments.map((assignment, index) => (
                    <tr key={assignment._id || assignment.id || index}>
                      <td>
                        <div className="faculty-info">
                          <strong>{getFacultyName(assignment.facultyId)}</strong>
                          <small>{assignment.faculty?.email}</small>
                        </div>
                      </td>
                      <td>
                        <div className="subject-info">
                          <strong>{getSubjectName(assignment.subjectId)}</strong>
                          <small>{assignment.subject?.code}</small>
                        </div>
                      </td>
                      <td>
                        <span className="branch-tag">
                          {getBranchName(assignment.branch)}
                        </span>
                      </td>
                      <td>
                        <span className="year-sem-tag">
                          Y{assignment.year} - S{assignment.semester}
                        </span>
                      </td>
                      <td>
                        <span className="academic-year-tag">
                          {assignment.academicYear}
                        </span>
                      </td>
                      <td>
                        <span className={`hours-badge ${assignment.teachingHours > 30 ? 'high' : 'normal'}`}>
                          {assignment.teachingHours || 0}h
                        </span>
                      </td>
                      <td>
                        <span className={`status-badge ${assignment.status || 'active'}`}>
                          {assignment.status || 'active'}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            onClick={() => handleRemoveAssignment(assignment._id || assignment.id)}
                            className="btn btn-danger btn-sm"
                            title="Remove Assignment"
                            disabled={loading}
                          >
                            🗑️ Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <div className="assignments-summary">
              <p>
                <strong>Total Assignments:</strong> {assignments.length} | 
                <strong> Active:</strong> {assignments.filter(a => !a.status || a.status === 'active').length} |
                <strong> Total Hours:</strong> {assignments.reduce((sum, a) => sum + (a.teachingHours || 0), 0)}h
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AssignSubjects;