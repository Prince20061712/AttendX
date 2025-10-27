import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Button,
  Typography,
  MenuItem,
  Alert,
} from '@mui/material';
import { addUser } from '../../services/adminService';

const AddUser = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    studentId: '',
    department: '',
    branch: '',
    semester: '',
    rollNumber: '',
    profile: {
      fullName: '',
      employeeId: '',
      designation: '',
    }
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    if (name.startsWith('profile.')) {
      const profileField = name.split('.')[1];
      setFormData(prev => ({
        ...prev,
        profile: {
          ...prev.profile,
          [profileField]: value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
    
    // Update full name in profile when name changes
    if (name === 'name') {
      setFormData(prev => ({
        ...prev,
        profile: {
          ...prev.profile,
          fullName: value
        }
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');

    try {
      // Validate required fields
      if (!formData.name || !formData.email || !formData.password || !formData.department) {
        throw new Error('Please fill in all required fields');
      }

      if (formData.role === 'student' && (!formData.rollNumber || !formData.branch || !formData.semester)) {
        throw new Error('Please fill in all student-specific fields');
      }

      if (formData.role === 'faculty' && !formData.profile.designation) {
        throw new Error('Please fill in faculty designation');
      }

      // Prepare user data with required fields
      const userData = {
        email: formData.email.trim(),
        name: formData.name.trim(),
        password: formData.password,
        role: formData.role,
        profile: {
          fullName: formData.name.trim(),
          department: formData.department
        }
      };

      // Add role-specific data
      if (formData.role === 'faculty') {
        userData.profile = {
          ...userData.profile,
          employeeId: formData.profile.employeeId || `EMP${Date.now().toString().slice(-6)}`,
          designation: formData.profile.designation || 'Professor',
          department: formData.department
        };
      } else if (formData.role === 'student') {
        userData.profile = {
          ...userData.profile,
          rollNumber: formData.rollNumber,
          branch: formData.branch,
          semester: parseInt(formData.semester)
        };
      }

      const result = await addUser(userData);
      setMessage(`${userData.name} was successfully added as ${userData.role}`);
      
      // Reset form
      setFormData({
        name: '',
        email: '',
        password: '',
        role: 'student',
        department: '',
        branch: '',
        semester: '',
        rollNumber: '',
        profile: {
          fullName: '',
          employeeId: '',
          designation: '',
        }
      });
    } catch (err) {
      console.error('Add user error:', err);
      setError(err.response?.data?.message || 'Failed to create user. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Add User
      </Typography>
      <Card>
        <CardContent>
          {message && (
            <Alert severity="success" sx={{ mb: 2 }}>
              {message}
            </Alert>
          )}
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <form onSubmit={handleSubmit}>
            <TextField
              fullWidth
              label="Name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              margin="normal"
              required
            />
            <TextField
              fullWidth
              label="Email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              margin="normal"
              required
            />
            <TextField
              fullWidth
              label="Password"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              margin="normal"
              required
            />
            <TextField
              fullWidth
              select
              label="Role"
              name="role"
              value={formData.role}
              onChange={handleChange}
              margin="normal"
              required
            >
              <MenuItem value="student">Student</MenuItem>
              <MenuItem value="faculty">Faculty</MenuItem>
              <MenuItem value="admin">Admin</MenuItem>
            </TextField>

            <TextField
              fullWidth
              select
              label="Department"
              name="department"
              value={formData.department}
              onChange={handleChange}
              margin="normal"
              required
            >
              <MenuItem value="Computer Science">Computer Science</MenuItem>
              <MenuItem value="Information Technology">Information Technology</MenuItem>
              <MenuItem value="Data Science">Data Science</MenuItem>
              <MenuItem value="Electronics & Communication">Electronics & Communication</MenuItem>
              <MenuItem value="Mechanical Engineering">Mechanical Engineering</MenuItem>
              <MenuItem value="Civil Engineering">Civil Engineering</MenuItem>
            </TextField>

            {formData.role === 'student' && (
              <>
                <TextField
                  fullWidth
                  label="Roll Number"
                  name="rollNumber"
                  value={formData.rollNumber}
                  onChange={handleChange}
                  margin="normal"
                  required
                />
                <TextField
                  fullWidth
                  select
                  label="Branch"
                  name="branch"
                  value={formData.branch}
                  onChange={handleChange}
                  margin="normal"
                  required
                >
                  <MenuItem value="Computer Science">Computer Science</MenuItem>
                  <MenuItem value="Information Technology">Information Technology</MenuItem>
                  <MenuItem value="Data Science">Data Science</MenuItem>
                  <MenuItem value="Electronics & Communication">Electronics & Communication</MenuItem>
                  <MenuItem value="Mechanical Engineering">Mechanical Engineering</MenuItem>
                  <MenuItem value="Civil Engineering">Civil Engineering</MenuItem>
                </TextField>
                <TextField
                  fullWidth
                  select
                  label="Semester"
                  name="semester"
                  value={formData.semester}
                  onChange={handleChange}
                  margin="normal"
                  required
                >
                  {Array.from({ length: 8 }, (_, i) => (
                    <MenuItem key={i + 1} value={i + 1}>Semester {i + 1}</MenuItem>
                  ))}
                </TextField>
              </>
            )}

            {formData.role === 'faculty' && (
              <>
                <TextField
                  fullWidth
                  label="Employee ID"
                  name="profile.employeeId"
                  value={formData.profile.employeeId}
                  onChange={handleChange}
                  margin="normal"
                  helperText="Leave empty for auto-generation"
                />
                <TextField
                  fullWidth
                  label="Designation"
                  name="profile.designation"
                  value={formData.profile.designation}
                  onChange={handleChange}
                  margin="normal"
                  required
                />
              </>
            )}

            <Button
              type="submit"
              variant="contained"
              disabled={loading}
              sx={{ mt: 2 }}
            >
              {loading ? 'Creating...' : 'Create User'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
};

export default AddUser;