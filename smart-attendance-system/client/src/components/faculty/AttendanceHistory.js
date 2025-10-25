// client/src/components/faculty/AttendanceHistory.js - MISSING
import React, { useState, useEffect } from 'react';
import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Box,
  CircularProgress,
  Alert,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField
} from '@mui/material';
import facultyService from '../../services/facultyService';

const AttendanceHistory = () => {
  const [attendanceData, setAttendanceData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({
    subject: '',
    startDate: '',
    endDate: ''
  });

  useEffect(() => {
    fetchAttendanceHistory();
  }, []);

  const fetchAttendanceHistory = async () => {
    try {
      setLoading(true);
      const response = await facultyService.getAttendanceHistory();
      
      if (response.success) {
        setAttendanceData(response.data?.attendance || []);
      } else {
        throw new Error(response.message || 'Failed to fetch attendance history');
      }
    } catch (error) {
      console.error('❌ Failed to fetch attendance history:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <CircularProgress />
        <Typography variant="h6" sx={{ ml: 2 }}>Loading attendance history...</Typography>
      </Box>
    );
  }

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>
        Attendance History
      </Typography>
      
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Filters */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <FormControl sx={{ minWidth: 200 }} size="small">
          <InputLabel>Subject</InputLabel>
          <Select
            value={filters.subject}
            label="Subject"
            onChange={(e) => setFilters({...filters, subject: e.target.value})}
          >
            <MenuItem value="">All Subjects</MenuItem>
            {/* Add subjects dynamically */}
          </Select>
        </FormControl>
        
        <TextField
          label="Start Date"
          type="date"
          size="small"
          value={filters.startDate}
          onChange={(e) => setFilters({...filters, startDate: e.target.value})}
          InputLabelProps={{ shrink: true }}
        />
        
        <TextField
          label="End Date"
          type="date"
          size="small"
          value={filters.endDate}
          onChange={(e) => setFilters({...filters, endDate: e.target.value})}
          InputLabelProps={{ shrink: true }}
        />
      </Box>

      {/* Attendance Table */}
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Subject</TableCell>
              <TableCell>Student</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Method</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {attendanceData.map((record, index) => (
              <TableRow key={index}>
                <TableCell>{new Date(record.date).toLocaleDateString()}</TableCell>
                <TableCell>{record.subject?.name || 'N/A'}</TableCell>
                <TableCell>{record.student?.profile?.fullName || 'Unknown Student'}</TableCell>
                <TableCell>
                  <Box
                    sx={{
                      color: record.status === 'present' ? 'green' : 'red',
                      fontWeight: 'bold'
                    }}
                  >
                    {record.status?.toUpperCase()}
                  </Box>
                </TableCell>
                <TableCell>{record.method || 'N/A'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {attendanceData.length === 0 && !loading && (
        <Typography variant="body1" sx={{ textAlign: 'center', py: 4 }}>
          No attendance records found.
        </Typography>
      )}
    </Paper>
  );
};

export default AttendanceHistory;