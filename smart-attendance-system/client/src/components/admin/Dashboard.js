// client/src/components/AdminDashboard.js
import React, { useState, useEffect } from 'react';
import {
  Grid,
  Card,
  CardContent,
  Typography,
  Box,
  CircularProgress,
  Alert,
  Button
} from '@mui/material';
import {
  People as PeopleIcon,
  Subject as SubjectIcon,
  EventAvailable as AttendanceIcon,
  TrendingUp as TrendingIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import { adminService } from '../services/adminService';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = async () => {
    try {
      setLoading(true);
      setError('');
      console.log('🔄 Fetching dashboard stats...');
      
      // Try the new method first
      const data = await adminService.getDashboardStats();
      console.log('📊 Dashboard stats received:', data);
      
      setStats(data);
    } catch (error) {
      console.error('❌ Error fetching dashboard stats:', error);
      setError('Failed to load dashboard data. Using demo data.');
      
      // Set fallback demo data
      setStats({
        totalUsers: 120,
        totalFaculty: 12,
        totalSubjects: 20,
        todayAttendance: 40,
        attendanceRate: 80,
        overview: {
          totalStudents: 100,
          totalFaculty: 12,
          totalAdmins: 3,
          totalSubjects: 20,
          todayPresent: 40,
          todayTotal: 50,
          averageAttendance: 80
        }
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const StatCard = ({ title, value, icon, color, subtitle }) => (
    <Card sx={{ height: '100%', transition: 'all 0.3s', '&:hover': { transform: 'translateY(-4px)', boxShadow: 3 } }}>
      <CardContent>
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Box>
            <Typography color="textSecondary" gutterBottom variant="h6">
              {title}
            </Typography>
            <Typography variant="h4" component="div" fontWeight="bold">
              {value}
            </Typography>
            {subtitle && (
              <Typography variant="body2" color="textSecondary">
                {subtitle}
              </Typography>
            )}
          </Box>
          <Box sx={{ color, fontSize: '50px', opacity: 0.8 }}>
            {icon}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px" flexDirection="column">
        <CircularProgress size={60} />
        <Typography variant="h6" sx={{ mt: 2 }}>
          Loading Dashboard...
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={4}>
        <Typography variant="h4" gutterBottom fontWeight="bold">
          Admin Dashboard
        </Typography>
        <Button 
          startIcon={<RefreshIcon />} 
          onClick={fetchStats}
          variant="outlined"
          disabled={loading}
        >
          Refresh
        </Button>
      </Box>

      {error && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Users"
            value={stats?.totalUsers || stats?.overview?.totalStudents || 0}
            icon={<PeopleIcon fontSize="inherit" />}
            color="#1976d2"
            subtitle="All registered users"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Faculty Members"
            value={stats?.totalFaculty || stats?.overview?.totalFaculty || 0}
            icon={<PeopleIcon fontSize="inherit" />}
            color="#2e7d32"
            subtitle="Teaching staff"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Subjects"
            value={stats?.totalSubjects || stats?.overview?.totalSubjects || 0}
            icon={<SubjectIcon fontSize="inherit" />}
            color="#ed6c02"
            subtitle="Courses offered"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Attendance Rate"
            value={`${stats?.attendanceRate || stats?.overview?.averageAttendance || 0}%`}
            icon={<TrendingIcon fontSize="inherit" />}
            color="#9c27b0"
            subtitle="Overall average"
          />
        </Grid>
      </Grid>

      {/* Additional Stats Grid */}
      <Grid container spacing={3} sx={{ mt: 1 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Today's Attendance"
            value={stats?.todayAttendance || stats?.overview?.todayPresent || 0}
            icon={<AttendanceIcon fontSize="inherit" />}
            color="#d32f2f"
            subtitle={`out of ${stats?.overview?.todayTotal || 50} students`}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Admin Users"
            value={stats?.overview?.totalAdmins || 3}
            icon={<PeopleIcon fontSize="inherit" />}
            color="#7b1fa2"
            subtitle="System administrators"
          />
        </Grid>
      </Grid>

      {/* Debug Info - Remove in production */}
      {process.env.NODE_ENV === 'development' && (
        <Card sx={{ mt: 3, bgcolor: 'grey.50' }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Debug Information
            </Typography>
            <Typography variant="body2" component="pre" sx={{ fontSize: '0.75rem' }}>
              {JSON.stringify(stats, null, 2)}
            </Typography>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default AdminDashboard;