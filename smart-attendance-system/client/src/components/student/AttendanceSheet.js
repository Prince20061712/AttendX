import React, { useState, useEffect } from 'react';
import { Paper, Typography, Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip, FormControl, InputLabel, Select, MenuItem } from '@mui/material';
import { getStudentAttendance, getSubjects } from '../../services/api';

const AttendanceSheet = () => {
  const [attendance, setAttendance] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchSubjects = async () => {
      try {
        const data = await getSubjects();
        setSubjects(data);
      } catch (error) {
        console.error('Failed to fetch subjects:', error);
      }
    };
    
    fetchSubjects();
  }, []);

  useEffect(() => {
    const fetchAttendance = async () => {
      setLoading(true);
      try {
        const data = await getStudentAttendance(selectedSubject);
        setAttendance(data);
      } catch (error) {
        console.error('Failed to fetch attendance:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchAttendance();
  }, [selectedSubject]);

  const getStatusChip = (status) => {
    const color = status === 'present' ? 'success' : status === 'absent' ? 'error' : 'warning';
    return <Chip label={status.toUpperCase()} color={color} size="small" />;
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>
        Attendance Records
      </Typography>
      
      {/* Subject filter */}
      <FormControl fullWidth sx={{ mb: 3 }}>
        <InputLabel>Filter by Subject</InputLabel>
        <Select
          value={selectedSubject}
          label="Filter by Subject"
          onChange={(e) => setSelectedSubject(e.target.value)}
        >
          <MenuItem value="all">All Subjects</MenuItem>
          {subjects.map((subject) => (
            <MenuItem key={subject._id} value={subject._id}>
              {subject.name}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      
      {loading ? (
        <Typography variant="body1" sx={{ textAlign: 'center', mt: 3 }}>
          Loading attendance records...
        </Typography>
      ) : (
        <>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Subject</TableCell>
                  <TableCell>Faculty</TableCell>
                  <TableCell>Time</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {attendance.map((record) => (
                  <TableRow key={record._id}>
                    <TableCell>{new Date(record.date).toLocaleDateString()}</TableCell>
                    <TableCell>{record.subjectName}</TableCell>
                    <TableCell>{record.facultyName}</TableCell>
                    <TableCell>{record.time}</TableCell>
                    <TableCell>{getStatusChip(record.status)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          
          {attendance.length === 0 && (
            <Typography variant="body1" sx={{ textAlign: 'center', mt: 3 }}>
              No attendance records found
            </Typography>
          )}
        </>
      )}
    </Paper>
  );
};

export default AttendanceSheet;