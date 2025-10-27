import React, { useState, useEffect } from 'react';
import { Grid, Paper, Typography, Box, CircularProgress } from '@mui/material';
import facultyService from '../../services/facultyService';

const Dashboard = ({ data, loading }) => {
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
    
    if (!data) {
      fetchStats();
    } else {
      setStats(data);
    }
  }, [data]);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <CircularProgress />
        <Typography variant="h6" sx={{ ml: 2 }}>Loading dashboard...</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Faculty Dashboard
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        Welcome to your attendance management system
      </Typography>
      
      <Grid container spacing={3}>
        <Grid item xs={12} sm={4}>
          <Paper sx={{ p: 3, textAlign: 'center', backgroundColor: '#f0f9ff' }}>
            <Typography variant="h6" color="primary.main" gutterBottom>
              Total Lectures
            </Typography>
            <Typography variant="h3" color="primary.main" fontWeight="bold">
              {stats.totalLectures}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              All time lectures conducted
            </Typography>
          </Paper>
        </Grid>
        
        <Grid item xs={12} sm={4}>
          <Paper sx={{ p: 3, textAlign: 'center', backgroundColor: '#f0fdf4' }}>
            <Typography variant="h6" color="success.main" gutterBottom>
              Today's Lectures
            </Typography>
            <Typography variant="h3" color="success.main" fontWeight="bold">
              {stats.todayLectures}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Lectures scheduled for today
            </Typography>
          </Paper>
        </Grid>
        
        <Grid item xs={12} sm={4}>
          <Paper sx={{ p: 3, textAlign: 'center', backgroundColor: '#fff7ed' }}>
            <Typography variant="h6" color="warning.main" gutterBottom>
              Avg. Attendance
            </Typography>
            <Typography variant="h3" color="warning.main" fontWeight="bold">
              {stats.averageAttendance}%
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Overall attendance rate
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* Quick Actions */}
      <Grid container spacing={2} sx={{ mt: 4 }}>
        <Grid item xs={12}>
          <Typography variant="h5" gutterBottom>
            Quick Actions
          </Typography>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2, textAlign: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
            <Typography variant="h6">Generate QR</Typography>
            <Typography variant="body2" color="text.secondary">
              Create attendance QR code
            </Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2, textAlign: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
            <Typography variant="h6">View History</Typography>
            <Typography variant="body2" color="text.secondary">
              Check attendance records
            </Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2, textAlign: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
            <Typography variant="h6">Add Student</Typography>
            <Typography variant="body2" color="text.secondary">
              Manual student addition
            </Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2, textAlign: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
            <Typography variant="h6">Profile</Typography>
            <Typography variant="body2" color="text.secondary">
              Update your information
            </Typography>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Dashboard;