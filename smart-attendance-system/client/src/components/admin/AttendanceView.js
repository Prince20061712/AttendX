import React, { useState } from 'react';
import { Paper, Typography, Box, FormControl, InputLabel, Select, MenuItem, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { getAttendanceRecords } from '../../services/api';

const AttendanceView = () => {
  const [filters, setFilters] = useState({
    year: '',
    semester: '',
    branch: '',
    subject: ''
  });
  const [records, setRecords] = useState([]);

  const handleFilterChange = (e) => {
    setFilters({...filters, [e.target.name]: e.target.value});
  };

  const fetchRecords = async () => {
    try {
      const data = await getAttendanceRecords(filters);
      setRecords(data);
    } catch (error) {
      console.error('Failed to fetch attendance records:', error);
    }
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>
        View Attendance
      </Typography>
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
        <Button variant="contained" onClick={fetchRecords}>
          Apply Filters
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
            {records.map((record) => (
              <TableRow key={record._id}>
                <TableCell>{record.studentName}</TableCell>
                <TableCell>{record.subjectName}</TableCell>
                <TableCell>{new Date(record.date).toLocaleDateString()}</TableCell>
                <TableCell>{record.status}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
};

export default AttendanceView;