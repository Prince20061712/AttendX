// client/src/components/admin/Dashboard.js
import React, { useState, useEffect } from 'react';
import {
  Grid,
  Card,
  CardContent,
  Typography,
  Box,
  CircularProgress,
  Alert
} from '@mui/material';
import {
  People as PeopleIcon,
  Subject as SubjectIcon,
  EventAvailable as AttendanceIcon,
  TrendingUp as TrendingIcon,
} from '@mui/icons-material';
import { getDashboardData } from '../../services/adminService';

const REFRESH_INTERVAL = 300000; // 5 minutes

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    const fetchStats = async () => {
      try {
        setLoading(true);
        const res = await getDashboardData();
        if (!mounted) return;
        setStats(res.data || res);
      } catch (err) {
        console.error('Failed to fetch dashboard data', err);
        if (mounted) {
          setError('Failed to load dashboard data');
          // fallback demo data when nothing available
          if (!stats) {
            setStats({
              totalStudents: 120,
              totalFaculty: 15,
              totalSubjects: 25,
              todayAttendance: 45,
              attendanceRate: 85,
              overview: {
                totalStudents: 120,
                totalFaculty: 15,
                totalAdmins: 3,
                totalSubjects: 25,
                todayPresent: 45,
                todayTotal: 50,
                averageAttendance: 85
              },
              branchStats: [
                { branch: 'Computer Science', studentCount: 50 },
                { branch: 'Data Science', studentCount: 35 }
              ],
              weeklyTrend: [
                { day: 'Mon', attendance: 80 },
                { day: 'Tue', attendance: 85 },
                { day: 'Wed', attendance: 82 },
                { day: 'Thu', attendance: 88 },
                { day: 'Fri', attendance: 75 }
              ],
              recentActivities: [
                { time: '2 hours ago', message: 'New student registered: John Doe' },
                { time: '4 hours ago', message: 'QR code generated for Data Structures class' },
                { time: '1 day ago', message: 'Monthly attendance report generated' }
              ]
            });
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, REFRESH_INTERVAL);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const StatCard = ({ title, value, icon, color, subtitle }) => (
    <Card sx={{ 
      height: '100%', 
      transition: 'all 0.3s', 
      '&:hover': { 
        transform: 'translateY(-4px)', 
        boxShadow: 3 
      } 
    }}>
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

  const dashboardStats = stats?.data || stats;
  const overview = dashboardStats?.overview || dashboardStats;

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom fontWeight="bold">
        Admin Dashboard
      </Typography>

      {error && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Students"
            value={overview?.totalStudents || dashboardStats?.totalStudents || 0}
            icon={<PeopleIcon fontSize="inherit" />}
            color="#1976d2"
            subtitle="Registered students"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Faculty Members"
            value={overview?.totalFaculty || dashboardStats?.totalFaculty || 0}
            icon={<PeopleIcon fontSize="inherit" />}
            color="#2e7d32"
            subtitle="Teaching staff"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Subjects"
            value={overview?.totalSubjects || dashboardStats?.totalSubjects || 0}
            icon={<SubjectIcon fontSize="inherit" />}
            color="#ed6c02"
            subtitle="Courses offered"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Attendance Rate"
            value={`${overview?.averageAttendance || dashboardStats?.attendanceRate || 0}%`}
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
            value={overview?.todayPresent || dashboardStats?.todayAttendance || 0}
            icon={<AttendanceIcon fontSize="inherit" />}
            color="#d32f2f"
            subtitle={`out of ${overview?.todayTotal || 50} students`}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Admin Users"
            value={overview?.totalAdmins || 3}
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