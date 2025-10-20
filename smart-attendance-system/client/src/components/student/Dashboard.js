import React, { useState, useEffect } from 'react';
import {
  Grid,
  Paper,
  Typography,
  Box,
  LinearProgress,
  Card,
  CardContent,
  Chip,
  Avatar,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  Schedule,
  Today,
  Assignment
} from '@mui/icons-material';
import { getStudentDashboard } from '../../services/api';
   import LoadingSpinner from '../common/LoadingSpinner';

const StudentDashboard = () => {
  const [dashboardData, setDashboardData] = useState({
    overall: 0,
    bySubject: [],
    recentAttendance: [],
    todayClasses: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const data = await getStudentDashboard();
        setDashboardData(data);
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const getColor = (percentage) => {
    if (percentage >= 75) return 'success';
    if (percentage >= 60) return 'warning';
    return 'error';
  };

  const getTrendIcon = (percentage) => {
    return percentage >= 75 ? <TrendingUp /> : <TrendingDown />;
  };

  const getStatusChip = (status) => {
    const color = status === 'present' ? 'success' : status === 'absent' ? 'error' : 'warning';
    const label = status.charAt(0).toUpperCase() + status.slice(1);
    return <Chip label={label} color={color} size="small" />;
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom sx={{ mb: 3 }}>
        Student Dashboard
      </Typography>

      {/* Overall Statisticssssss */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} md={6} lg={3}>
          <Paper sx={{ p: 3, textAlign: 'center' }}>
            <Avatar sx={{ bgcolor: 'primary.main', mx: 'auto', mb: 2 }}>
              <Today />
            </Avatar>
            <Typography variant="h6" gutterBottom>
              Overall Attendance
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Box sx={{ width: '80%', mr: 1 }}>
                <LinearProgress
                  variant="determinate"
                  value={dashboardData.overall}
                  color={getColor(dashboardData.overall)}
                  sx={{ height: 10, borderRadius: 5 }}
                />
              </Box>
              <Typography variant="h6" color="primary">
                {`${Math.round(dashboardData.overall)}%`}
              </Typography>
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Current attendance rate
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6} lg={3}>
          <Paper sx={{ p: 3, textAlign: 'center' }}>
            <Avatar sx={{ bgcolor: 'secondary.main', mx: 'auto', mb: 2 }}>
              <Schedule />
            </Avatar>
            <Typography variant="h4" color="primary" gutterBottom>
              {dashboardData.todayClasses.length}
            </Typography>
            <Typography variant="h6" gutterBottom>
              Today's Classes
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Scheduled lectures
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6} lg={3}>
          <Paper sx={{ p: 3, textAlign: 'center' }}>
            <Avatar sx={{ bgcolor: 'success.main', mx: 'auto', mb: 2 }}>
              {getTrendIcon(dashboardData.overall)}
            </Avatar>
            <Typography variant="h6" gutterBottom>
              Performance
            </Typography>
            <Chip
              label={dashboardData.overall >= 75 ? 'Good' : 'Needs Improvement'}
              color={dashboardData.overall >= 75 ? 'success' : 'warning'}
              sx={{ mb: 1 }}
            />
            <Typography variant="body2" color="text.secondary">
              {dashboardData.overall >= 75 ? 'Keep it up!' : 'Attend more classes'}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6} lg={3}>
          <Paper sx={{ p: 3, textAlign: 'center' }}>
            <Avatar sx={{ bgcolor: 'info.main', mx: 'auto', mb: 2 }}>
              <Assignment />
            </Avatar>
            <Typography variant="h4" color="primary" gutterBottom>
              {dashboardData.bySubject.length}
            </Typography>
            <Typography variant="h6" gutterBottom>
              Total Subjects
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Enrolled this semester
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* Subject-wise Attendance */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Typography variant="h5" gutterBottom>
                Subject-wise Attendance
              </Typography>
              <Grid container spacing={2}>
                {dashboardData.bySubject.map((subject) => (
                  <Grid item xs={12} sm={6} key={subject._id}>
                    <Paper sx={{ p: 2 }}>
                      <Typography variant="h6" gutterBottom noWrap>
                        {subject.name}
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                        <Box sx={{ width: '100%', mr: 1 }}>
                          <LinearProgress
                            variant="determinate"
                            value={subject.percentage}
                            color={getColor(subject.percentage)}
                            sx={{ height: 8, borderRadius: 5 }}
                          />
                        </Box>
                        <Typography variant="body2">
                          {`${Math.round(subject.percentage)}%`}
                        </Typography>
                      </Box>
                      <Typography variant="body2" color="text.secondary">
                        {subject.present} / {subject.total} classes
                      </Typography>
                      {subject.total > 0 && (
                        <Chip
                          label={`${Math.round((subject.present / subject.total) * 100)}%`}
                          color={getColor(subject.percentage)}
                          size="small"
                          sx={{ mt: 1 }}
                        />
                      )}
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Recent Attendance */}
        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Typography variant="h5" gutterBottom>
                Recent Attendance
              </Typography>
              <List>
                {dashboardData.recentAttendance.slice(0, 5).map((record, index) => (
                  <React.Fragment key={record._id}>
                    <ListItem>
                      <ListItemIcon>
                        {getStatusChip(record.status)}
                      </ListItemIcon>
                      <ListItemText
                        primary={record.subjectName}
                        secondary={
                          <>
                            <Typography variant="body2" component="span">
                              {new Date(record.date).toLocaleDateString()}
                            </Typography>
                            {` • ${record.time}`}
                          </>
                        }
                      />
                    </ListItem>
                    {index < dashboardData.recentAttendance.length - 1 && <Divider />}
                  </React.Fragment>
                ))}
                {dashboardData.recentAttendance.length === 0 && (
                  <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
                    No recent attendance records
                  </Typography>
                )}
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Today's Classes */}
      {dashboardData.todayClasses.length > 0 && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h5" gutterBottom>
              Today's Schedule
            </Typography>
            <Grid container spacing={2}>
              {dashboardData.todayClasses.map((classItem) => (
                <Grid item xs={12} sm={6} md={4} key={classItem._id}>
                  <Paper sx={{ p: 2, bgcolor: 'grey.50' }}>
                    <Typography variant="h6" gutterBottom>
                      {classItem.subject}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Time: {classItem.time}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Faculty: {classItem.faculty}
                    </Typography>
                    <Chip
                      label={classItem.attendanceTaken ? 'Attendance Taken' : 'Pending'}
                      color={classItem.attendanceTaken ? 'success' : 'default'}
                      size="small"
                      sx={{ mt: 1 }}
                    />
                  </Paper>
                </Grid>
              ))}
            </Grid>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <Card>
        <CardContent>
          <Typography variant="h5" gutterBottom>
            Quick Actions
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>
              <Paper sx={{ p: 2, textAlign: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'primary.light' } }}>
                <Typography variant="h6">Scan QR</Typography>
                <Typography variant="body2" color="text.secondary">
                  Mark attendance
                </Typography>
              </Paper>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Paper sx={{ p: 2, textAlign: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'secondary.light' } }}>
                <Typography variant="h6">View Attendance</Typography>
                <Typography variant="body2" color="text.secondary">
                  Check records
                </Typography>
              </Paper>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Paper sx={{ p: 2, textAlign: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'success.light' } }}>
                <Typography variant="h6">Update Profile</Typography>
                <Typography variant="body2" color="text.secondary">
                  Personal details
                </Typography>
              </Paper>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Paper sx={{ p: 2, textAlign: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'warning.light' } }}>
                <Typography variant="h6">Help</Typography>
                <Typography variant="body2" color="text.secondary">
                  Get support
                </Typography>
              </Paper>
            </Grid>
          </Grid>
        </CardContent>
      </Card>
    </Box>
  );
};

export default StudentDashboard;