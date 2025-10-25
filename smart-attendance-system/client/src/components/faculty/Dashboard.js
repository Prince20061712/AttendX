import React, { useState, useEffect } from 'react';
import { Grid, Paper, Typography, Box } from '@mui/material';
import facultyService from '../../services/facultyService';

const FacultyDashboard = () => {
  const [stats, setStats] = useState({
    totalLectures: 0,
    todayLectures: 0,
    averageAttendance: 0
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
  const data = await facultyService.getDashboardStats();
  setStats(data);
      } catch (error) {
        console.error('Failed to fetch faculty dashboard:', error);
      }
    };
    
    fetchStats();
  }, []);

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Faculty Dashboard
      </Typography>
      <Grid container spacing={3}>
        <Grid item xs={12} sm={4}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h6">Total Lectures</Typography>
            <Typography variant="h4">{stats.totalLectures}</Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h6">Today's Lectures</Typography>
            <Typography variant="h4">{stats.todayLectures}</Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Paper sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h6">Avg. Attendance</Typography>
            <Typography variant="h4">{stats.averageAttendance}%</Typography>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default FacultyDashboard;