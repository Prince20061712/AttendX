// client/src/components/admin/AttendanceView.js
import React, { useState, useEffect } from 'react';
import {
  Paper,
  Typography,
  Box,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
  CircularProgress
} from '@mui/material';
import { adminService } from '../../services/adminService'; // ✅ Correct import

const AttendanceView = () => {
  const [filters, setFilters] = useState({
    year: '',
    semester: '',
    branch: '',
    subject: '',
    email: ''
  });
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleFilterChange = (e) => {
    setFilters({...filters, [e.target.name]: e.target.value});
  };

  const fetchRecords = async () => {
    setLoading(true);
    setError('');
    
    try {
      let data;
      
      if (filters.email) {
        // ✅ Use adminService for student attendance
        data = await adminService.getStudentAttendance(filters.email, filters);
      } else {
        // ✅ Use adminService for general attendance
        data = await adminService.getGeneralAttendance(filters);
      }
      
      console.log('Attendance data:', data);
      
      // Handle different response structures
      if (data.data) {
        setRecords(data.data.records || data.data.students || data.data.subjects || []);
      } else {
        setRecords(data.records || data.students || data.subjects || []);
      }
    } catch (error) {
      console.error('Failed to fetch attendance records:', error);
      setError('Failed to fetch attendance records. Please try again.');
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  // Mock data for development
  const mockRecords = [
    {
      _id: '1',
      studentName: 'John Doe',
      subjectName: 'Data Structures',
      date: new Date('2024-01-15'),
      status: 'present'
    },
    {
      _id: '2', 
      studentName: 'Jane Smith',
      subjectName: 'Algorithms',
      date: new Date('2024-01-15'),
      status: 'absent'
    },
    {
      _id: '3',
      studentName: 'Bob Johnson',
      subjectName: 'Database Systems',
      date: new Date('2024-01-16'),
      status: 'present'
    }
  ];

  const useMockData = () => {
    setRecords(mockRecords);
    setError('');
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>
        View Attendance
      </Typography>
      
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <FormControl sx={{ minWidth: 120 }}>
          <InputLabel>Year</InputLabel>
          <Select name="year" value={filters.year} label="Year" onChange={handleFilterChange}>
            <MenuItem value="1">First Year</MenuItem>
            <MenuItem value="2">Second Year</MenuItem>
            <MenuItem value="3">Third Year</MenuItem>
            <MenuItem value="4">Fourth Year</MenuItem>
          </Select>
        </FormControl>
        
        <FormControl sx={{ minWidth: 120 }}>
          <InputLabel>Semester</InputLabel>
          <Select name="semester" value={filters.semester} label="Semester" onChange={handleFilterChange}>
            <MenuItem value="1">Semester 1</MenuItem>
            <MenuItem value="2">Semester 2</MenuItem>
            <MenuItem value="3">Semester 3</MenuItem>
            <MenuItem value="4">Semester 4</MenuItem>
            <MenuItem value="5">Semester 5</MenuItem>
            <MenuItem value="6">Semester 6</MenuItem>
            <MenuItem value="7">Semester 7</MenuItem>
            <MenuItem value="8">Semester 8</MenuItem>
          </Select>
        </FormControl>
        
        <FormControl sx={{ minWidth: 120 }}>
          <InputLabel>Branch</InputLabel>
          <Select name="branch" value={filters.branch} label="Branch" onChange={handleFilterChange}>
            <MenuItem value="cs">Computer Science</MenuItem>
            <MenuItem value="it">Information Technology</MenuItem>
            <MenuItem value="ai">Artificial Intelligence</MenuItem>
            <MenuItem value="ds">Data Science</MenuItem>
          </Select>
        </FormControl>

        <FormControl sx={{ minWidth: 200 }}>
          <InputLabel>Student Email</InputLabel>
          <Select 
            name="email" 
            value={filters.email} 
            label="Student Email" 
            onChange={handleFilterChange}
          >
            <MenuItem value="">All Students</MenuItem>
            <MenuItem value="student1@example.com">student1@example.com</MenuItem>
            <MenuItem value="student2@example.com">student2@example.com</MenuItem>
            <MenuItem value="student3@example.com">student3@example.com</MenuItem>
          </Select>
        </FormControl>

        <Button variant="contained" onClick={fetchRecords} disabled={loading}>
          {loading ? <CircularProgress size={24} /> : 'Apply Filters'}
        </Button>

        <Button variant="outlined" onClick={useMockData}>
          Use Demo Data
        </Button>
      </Box>
      
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Student Name</TableCell>
              <TableCell>Subject</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {records.length > 0 ? (
              records.map((record) => (
                <TableRow key={record._id}>
                  <TableCell>{record.studentName}</TableCell>
                  <TableCell>{record.subjectName}</TableCell>
                  <TableCell>
                    {record.date ? new Date(record.date).toLocaleDateString() : 'N/A'}
                  </TableCell>
                  <TableCell>
                    <span 
                      style={{
                        color: record.status === 'present' ? 'green' : 'red',
                        fontWeight: 'bold'
                      }}
                    >
                      {record.status?.toUpperCase()}
                    </span>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={4} align="center">
                  {loading ? 'Loading...' : 'No attendance records found'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
};

export default AttendanceView;