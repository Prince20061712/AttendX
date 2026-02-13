import React, { useState, useEffect } from 'react';
import {
  Box,
  CssBaseline,
  Drawer,
  AppBar,
  Toolbar,
  List,
  Typography,
  Divider,
  IconButton,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Container,
  Grid,
  Paper,
  Button,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Alert,
  CircularProgress,
  Card,
  CardContent,
  Chip
} from '@mui/material';
import {
  Menu as MenuIcon,
  Dashboard as DashboardIcon,
  PersonAdd as PersonAddIcon,
  Logout as LogoutIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const drawerWidth = 240;

const AdminPage = () => {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form States
  const [newUser, setNewUser] = useState({
    email: '',
    name: '',
    role: 'student',
    password: 'Welcome@123',
    department: '',
    studentId: '', // Roll Number
    facultyId: '',
    year: ''
  });

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }
      const response = await axios.get('http://localhost:5001/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        setStats(response.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch stats', err);
      if (err.response?.status === 401) handleLogout();
    }
  };

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const token = localStorage.getItem('token');
      await axios.post('http://localhost:5001/api/admin/users', newUser, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSuccess(`Successfully added ${newUser.role}: ${newUser.email}`);
      setNewUser({
        email: '',
        name: '',
        role: 'student',
        password: 'Welcome@123',
        department: '',
        studentId: '',
        facultyId: '',
        year: ''
      });
      fetchDashboardData(); // Refresh stats
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add user');
    } finally {
      setLoading(false);
    }
  };

  const drawer = (
    <div>
      <Toolbar>
        <Typography variant="h6" noWrap component="div" sx={{ color: '#1976d2', fontWeight: 'bold' }}>
          Smart Attendance
        </Typography>
      </Toolbar>
      <Divider />
      <List>
        <ListItem disablePadding>
          <ListItemButton
            selected={activeTab === 'dashboard'}
            onClick={() => setActiveTab('dashboard')}
          >
            <ListItemIcon><DashboardIcon /></ListItemIcon>
            <ListItemText primary="Dashboard" />
          </ListItemButton>
        </ListItem>
        <ListItem disablePadding>
          <ListItemButton
            selected={activeTab === 'add-user'}
            onClick={() => setActiveTab('add-user')}
          >
            <ListItemIcon><PersonAddIcon /></ListItemIcon>
            <ListItemText primary="Whitelist User" />
          </ListItemButton>
        </ListItem>
      </List>
      <Divider />
      <List>
        <ListItem disablePadding>
          <ListItemButton onClick={handleLogout}>
            <ListItemIcon><LogoutIcon /></ListItemIcon>
            <ListItemText primary="Logout" />
          </ListItemButton>
        </ListItem>
      </List>
    </div>
  );

  return (
    <Box sx={{ display: 'flex' }}>
      <CssBaseline />
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { sm: `calc(100% - ${drawerWidth}px)` },
          ml: { sm: `${drawerWidth}px` },
          bgcolor: 'white',
          color: 'text.primary',
          borderBottom: '1px solid #e0e0e0'
        }}
      >
        <Toolbar>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { sm: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
            {activeTab === 'dashboard' ? 'Overview' : 'User Management'}
          </Typography>
          <IconButton onClick={fetchDashboardData} color="primary">
            <RefreshIcon />
          </IconButton>
        </Toolbar>
      </AppBar>
      <Box
        component="nav"
        sx={{ width: { sm: drawerWidth }, flexShrink: { sm: 0 } }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', sm: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>
      <Box
        component="main"
        sx={{ flexGrow: 1, p: 3, width: { sm: `calc(100% - ${drawerWidth}px)` }, bgcolor: '#f5f7fa', minHeight: '100vh' }}
      >
        <Toolbar />

        {activeTab === 'dashboard' && (
          <Container maxWidth="lg">
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6} md={3}>
                <Card sx={{ height: '100%', boxShadow: 2 }}>
                  <CardContent>
                    <Typography color="textSecondary" gutterBottom variant="overline">Total Students</Typography>
                    <Typography variant="h3" color="primary.main">{stats?.totalStudents || 0}</Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Card sx={{ height: '100%', boxShadow: 2 }}>
                  <CardContent>
                    <Typography color="textSecondary" gutterBottom variant="overline">Total Faculty</Typography>
                    <Typography variant="h3" color="secondary.main">{stats?.totalFaculty || 0}</Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Card sx={{ height: '100%', boxShadow: 2 }}>
                  <CardContent>
                    <Typography color="textSecondary" gutterBottom variant="overline">Total Subjects</Typography>
                    <Typography variant="h3">{stats?.totalSubjects || 0}</Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Card sx={{ height: '100%', boxShadow: 2 }}>
                  <CardContent>
                    <Typography color="textSecondary" gutterBottom variant="overline">Today's Attendance</Typography>
                    <Typography variant="h3" sx={{ color: '#4caf50' }}>{stats?.attendanceRate || 0}%</Typography>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          </Container>
        )}

        {activeTab === 'add-user' && (
          <Container maxWidth="md">
            <Paper sx={{ p: 4, borderRadius: 2, boxShadow: 3 }}>
              <Typography variant="h5" gutterBottom sx={{ mb: 3, fontWeight: 500 }}>
                Whitelist New User
              </Typography>
              <Alert severity="info" sx={{ mb: 3 }}>
                Administrator adds the user email. The user will then register using this email and set their own password.
              </Alert>

              {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}
              {success && <Alert severity="success" sx={{ mb: 3 }}>{success}</Alert>}

              <form onSubmit={handleAddUser}>
                <Grid container spacing={3}>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth>
                      <InputLabel>Role</InputLabel>
                      <Select
                        value={newUser.role}
                        label="Role"
                        onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                      >
                        <MenuItem value="student">Student</MenuItem>
                        <MenuItem value="faculty">Faculty</MenuItem>
                        <MenuItem value="admin">Admin</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>

                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Email Address"
                      type="email"
                      value={newUser.email}
                      onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                      required
                    />
                  </Grid>

                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Full Name"
                      value={newUser.name}
                      onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                      required
                    />
                  </Grid>

                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Default Password"
                      value={newUser.password}
                      onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                      helperText="System default (can be changed by user)"
                    />
                  </Grid>

                  {newUser.role === 'student' && (
                    <>
                      <Grid item xs={12} sm={6}>
                        <TextField
                          fullWidth
                          label="Roll Number"
                          value={newUser.studentId}
                          onChange={(e) => setNewUser({ ...newUser, studentId: e.target.value })}
                        />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <TextField
                          fullWidth
                          label="Year"
                          type="number"
                          value={newUser.year}
                          onChange={(e) => setNewUser({ ...newUser, year: e.target.value })}
                        />
                      </Grid>
                    </>
                  )}

                  {(newUser.role === 'faculty' || newUser.role === 'admin') && (
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        label="Employee ID"
                        value={newUser.facultyId}
                        onChange={(e) => setNewUser({ ...newUser, facultyId: e.target.value })}
                      />
                    </Grid>
                  )}

                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      label="Department"
                      value={newUser.department}
                      onChange={(e) => setNewUser({ ...newUser, department: e.target.value })}
                    />
                  </Grid>

                  <Grid item xs={12}>
                    <Button
                      type="submit"
                      variant="contained"
                      size="large"
                      fullWidth
                      disabled={loading}
                      sx={{ mt: 2, height: 50 }}
                    >
                      {loading ? <CircularProgress size={24} /> : 'Add User to Whitelist'}
                    </Button>
                  </Grid>
                </Grid>
              </form>
            </Paper>
          </Container>
        )}
      </Box>
    </Box>
  );
};

export default AdminPage;