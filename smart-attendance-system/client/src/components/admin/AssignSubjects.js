import React, { useState, useEffect } from 'react';
import adminService from '../../services/adminService'; // ✅ FIXED: Remove the curly braces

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
      setFaculty(response.data || []);
    } catch (error) {
      console.error('Failed to load faculty:', error);
      setMessage('Failed to load faculty list');
    }
  };

  const loadAvailableSubjects = async () => {
    if (!selectedFaculty || !selectedBranch || !selectedYear || !selectedSemester) return;
    
    try {
      const filters = {};
      if (selectedBranch) filters.branch = selectedBranch;
      if (selectedYear) filters.year = selectedYear;
      if (selectedSemester) filters.semester = selectedSemester;

      const response = await adminService.getAvailableSubjectsForFaculty(selectedFaculty, filters);
      setAvailableSubjects(response.data || []);
    } catch (error) {
      console.error('Failed to load available subjects:', error);
    }
  };

  const loadAssignments = async () => {
    try {
      const response = await adminService.getFacultyAssignments();
      setAssignments(response.data?.assignments || []);
    } catch (error) {
      console.error('Failed to load assignments:', error);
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
        teachingHours: parseInt(teachingHours)
      };

      await adminService.assignSubjectToFaculty(assignment);
      
      setMessage('Subject assigned successfully!');
      
      // Reset form
      setSelectedSubject('');
      setTeachingHours(0);
      
      // Reload assignments to show updated data
      loadAvailableSubjects();
      loadAssignments();
    } catch (error) {
      setMessage(`Failed to assign subject: ${error.response?.data?.message || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveAssignment = async (assignmentId) => {
    if (!window.confirm('Are you sure you want to remove this assignment?')) return;

    try {
      await adminService.removeFacultyAssignment(assignmentId);
      setMessage('Assignment removed successfully!');
      loadAssignments();
    } catch (error) {
      setMessage(`Failed to remove assignment: ${error.response?.data?.message || error.message}`);
    }
  };

  const selectedFacultyData = faculty.find(f => f._id === selectedFaculty);

  return (
    <div className="assign-subjects">
      <div className="section-header">
        <h2>Assign Subjects to Faculty</h2>
        <p>Manage faculty subject assignments</p>
      </div>

      {message && (
        <div className={`message ${message.includes('successfully') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}

      {/* Assignment Form */}
      <div className="assignment-form card">
        <h3>Assign New Subject</h3>
        <form onSubmit={handleAssignSubject}>
          <div className="form-row">
            <div className="form-group">
              <label>Select Faculty *</label>
              <select
                value={selectedFaculty}
                onChange={(e) => setSelectedFaculty(e.target.value)}
                className="form-control"
                required
              >
                <option value="">Select Faculty</option>
                {faculty.map(fac => (
                  <option key={fac._id} value={fac._id}>
                    {fac.profile?.fullName} - {fac.email} ({fac.profile?.department})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Academic Year *</label>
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
              <div className="form-row">
                <div className="form-group">
                  <label>Branch</label>
                  <input
                    type="text"
                    value={selectedBranch}
                    onChange={(e) => setSelectedBranch(e.target.value)}
                    placeholder="e.g., Computer Science"
                    className="form-control"
                  />
                </div>

                <div className="form-group">
                  <label>Year</label>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="form-control"
                  >
                    <option value="">Any Year</option>
                    {[1, 2, 3, 4].map(year => (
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
                  >
                    <option value="">Any Semester</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map(sem => (
                      <option key={sem} value={sem}>Semester {sem}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Select Subject *</label>
                  <select
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="form-control"
                    required
                    disabled={availableSubjects.length === 0}
                  >
                    <option value="">
                      {availableSubjects.length === 0 ? 'No available subjects' : 'Select Subject'}
                    </option>
                    {availableSubjects.map(subject => (
                      <option key={subject._id} value={subject._id}>
                        {subject.name} ({subject.code}) - Year {subject.year}, Sem {subject.semester}
                      </option>
                    ))}
                  </select>
                  {availableSubjects.length === 0 && selectedFaculty && (
                    <small className="text-muted">
                      No available subjects found for the selected filters. Try different filters.
                    </small>
                  )}
                </div>

                <div className="form-group">
                  <label>Teaching Hours (Optional)</label>
                  <input
                    type="number"
                    value={teachingHours}
                    onChange={(e) => setTeachingHours(parseInt(e.target.value) || 0)}
                    min="0"
                    max="40"
                    className="form-control"
                  />
                </div>
              </div>

              <button 
                type="submit" 
                disabled={loading || !selectedSubject}
                className="btn btn-primary"
              >
                {loading ? 'Assigning...' : 'Assign Subject'}
              </button>
            </>
          )}
        </form>
      </div>

      {/* Current Assignments */}
      <div className="current-assignments card">
        <h3>Current Assignments</h3>
        
        {assignments.length === 0 ? (
          <p className="text-muted">No assignments found</p>
        ) : (
          <div className="assignments-table">
            <table>
              <thead>
                <tr>
                  <th>Faculty</th>
                  <th>Subject</th>
                  <th>Branch</th>
                  <th>Year/Sem</th>
                  <th>Academic Year</th>
                  <th>Teaching Hours</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map(assignment => (
                  <tr key={assignment._id}>
                    <td>
                      <strong>{assignment.faculty?.profile?.fullName}</strong>
                      <br />
                      <small>{assignment.faculty?.email}</small>
                    </td>
                    <td>
                      {assignment.subject?.name}
                      <br />
                      <small>{assignment.subject?.code}</small>
                    </td>
                    <td>{assignment.branch?.name || assignment.branch}</td>
                    <td>Year {assignment.year} - Sem {assignment.semester}</td>
                    <td>{assignment.academicYear}</td>
                    <td>{assignment.teachingHours || 0} hrs</td>
                    <td>
                      <button
                        onClick={() => handleRemoveAssignment(assignment._id)}
                        className="btn btn-danger btn-sm"
                        title="Remove Assignment"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AssignSubjects;