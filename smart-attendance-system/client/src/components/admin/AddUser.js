import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Button,
  Typography,
  MenuItem,
  Alert,
  Grid,
  FormControl,
  InputLabel,
  Select,
  CircularProgress,
  Paper,
  Stepper,
  Step,
  StepLabel,
  Chip,
  IconButton,
  InputAdornment,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  Visibility,
  VisibilityOff,
  PersonAdd,
  Refresh,
  CheckCircle,
  Error as ErrorIcon,
  ContentCopy,
} from '@mui/icons-material';
import { useTheme } from '@mui/material/styles';
import adminService from '../../services/adminService';

const AddUser = () => {
  const theme = useTheme();
  const [activeStep, setActiveStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [branches, setBranches] = useState([]);
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [validationErrors, setValidationErrors] = useState({});
  const [successDialog, setSuccessDialog] = useState(false);
  const [createdUser, setCreatedUser] = useState(null);

  const [formData, setFormData] = useState({
    // Basic Information
    name: '',
    email: '',
    password: '',
    role: 'student',
    department: '',
    
    // Student Specific
    rollNumber: '',
    branch: '',
    semester: '',
    year: '1',
    
    // Faculty Specific
    employeeId: '',
    designation: 'Professor',
    
    // Additional Profile
    phone: '',
    address: '',
  });

  const steps = ['Basic Information', 'Role Details', 'Review & Create'];

  // Load initial data
  useEffect(() => {
    loadInitialData();
    generatePassword();
  }, []);

  // Update password field when role changes
  useEffect(() => {
    if (formData.role === 'student') {
      setFormData(prev => ({ ...prev, password: '' }));
    } else if (!formData.password) {
      generatePassword();
    }
  }, [formData.role]);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      const branchesData = await adminService.getBranches();
      setBranches(branchesData || []);
      
      // Extract departments from branches or use default
      const deptSet = new Set(branchesData.map(branch => branch.department) || []);
      if (deptSet.size === 0) {
        deptSet.add('Computer Science');
        deptSet.add('Information Technology');
        deptSet.add('Data Science');
        deptSet.add('Electronics & Communication');
        deptSet.add('Mechanical Engineering');
        deptSet.add('Civil Engineering');
      }
      setDepartments(Array.from(deptSet));
    } catch (error) {
      console.error('Failed to load initial data:', error);
      setError('Failed to load departments and branches. Using default values.');
    } finally {
      setLoading(false);
    }
  };

  const generatePassword = () => {
    const newPassword = adminService.generateTempPassword();
    setGeneratedPassword(newPassword);
    if (formData.role !== 'student') {
      setFormData(prev => ({ ...prev, password: newPassword }));
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Clear validation error when user starts typing
    if (validationErrors[name]) {
      setValidationErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }

    // Auto-generate employee ID for faculty
    if (name === 'role' && value === 'faculty' && !formData.employeeId) {
      setFormData(prev => ({
        ...prev,
        employeeId: `EMP${Date.now().toString().slice(-6)}`
      }));
    }

    // Auto-generate roll number for students
    if (name === 'role' && value === 'student' && !formData.rollNumber) {
      const deptCode = formData.department ? formData.department.substring(0, 2).toUpperCase() : 'ST';
      setFormData(prev => ({
        ...prev,
        rollNumber: `${deptCode}${Date.now().toString().slice(-6)}`
      }));
    }

    // Update roll number when department changes for students
    if (name === 'department' && formData.role === 'student' && !formData.rollNumber) {
      const deptCode = value ? value.substring(0, 2).toUpperCase() : 'ST';
      setFormData(prev => ({
        ...prev,
        rollNumber: `${deptCode}${Date.now().toString().slice(-6)}`
      }));
    }
  };

  const validateStep = (step) => {
    const errors = {};

    if (step === 0) {
      if (!formData.name.trim()) errors.name = 'Name is required';
      if (!formData.email.trim()) {
        errors.email = 'Email is required';
      } else if (!adminService.isValidEmail(formData.email)) {
        errors.email = 'Please enter a valid email address';
      }
      if (formData.role !== 'student' && !formData.password) {
        errors.password = 'Password is required for faculty and admin';
      }
      if (!formData.role) errors.role = 'Role is required';
      if (!formData.department) errors.department = 'Department is required';
    }

    if (step === 1) {
      if (formData.role === 'student') {
        if (!formData.rollNumber) errors.rollNumber = 'Roll number is required';
        if (!formData.branch) errors.branch = 'Branch is required';
        if (!formData.semester) errors.semester = 'Semester is required';
      } else if (formData.role === 'faculty') {
        if (!formData.designation) errors.designation = 'Designation is required';
        if (!formData.employeeId) errors.employeeId = 'Employee ID is required';
      }
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(activeStep)) {
      setActiveStep((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    setActiveStep((prev) => prev - 1);
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    setMessage('');

    try {
      // Prepare user data according to the service requirements
      const userData = {
        email: formData.email.trim(),
        name: formData.name.trim(),
        role: formData.role,
        department: formData.department,
        profile: {
          fullName: formData.name.trim(),
          department: formData.department,
          phone: formData.phone,
          address: formData.address,
        }
      };

      // Add password only for non-student roles
      if (formData.role !== 'student' && formData.password) {
        userData.password = formData.password;
      }

      // Add role-specific data
      if (formData.role === 'student') {
        userData.rollNumber = formData.rollNumber;
        userData.profile.rollNumber = formData.rollNumber;
        userData.profile.branch = formData.branch;
        userData.profile.semester = parseInt(formData.semester);
        userData.profile.year = parseInt(formData.year);
      } else if (formData.role === 'faculty') {
        userData.employeeId = formData.employeeId;
        userData.profile.employeeId = formData.employeeId;
        userData.profile.designation = formData.designation;
      }

      const options = {
        sendWelcomeEmail: formData.role !== 'student', // Don't send email for students (face login)
        autoApprove: true
      };

      const result = await adminService.addUser(userData, options);
      
      setCreatedUser({
        ...result,
        name: formData.name,
        email: formData.email,
        role: formData.role
      });
      setSuccessDialog(true);
      
      setMessage(`${formData.name} was successfully added as ${formData.role}`);

    } catch (err) {
      console.error('Add user error:', err);
      setError(err.message || 'Failed to create user. Please try again.');
      setActiveStep(0); // Go back to first step on error
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      password: '',
      role: 'student',
      department: '',
      rollNumber: '',
      branch: '',
      semester: '',
      year: '1',
      employeeId: '',
      designation: 'Professor',
      phone: '',
      address: '',
    });
    setActiveStep(0);
    generatePassword();
    setValidationErrors({});
    setMessage('');
    setError('');
    setSuccessDialog(false);
    setCreatedUser(null);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    // You could add a snackbar notification here
  };

  const getStepContent = (step) => {
    switch (step) {
      case 0:
        return (
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Full Name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                error={!!validationErrors.name}
                helperText={validationErrors.name}
                required
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                error={!!validationErrors.email}
                helperText={validationErrors.email}
                required
              />
            </Grid>
            
            {/* Updated Password Field */}
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={formData.password}
                onChange={handleChange}
                error={!!validationErrors.password}
                helperText={
                  validationErrors.password || 
                  (formData.role === 'student' ? 
                    'Students use face login only - password not required' : 
                    'Required for faculty and admin'
                  )
                }
                required={formData.role !== 'student'}
                disabled={formData.role === 'student'}
                InputProps={{
                  endAdornment: formData.role !== 'student' && (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword(!showPassword)}
                        edge="end"
                      >
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                      <Tooltip title="Generate new password">
                        <IconButton onClick={generatePassword} edge="end">
                          <Refresh />
                        </IconButton>
                      </Tooltip>
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <FormControl fullWidth error={!!validationErrors.role} required>
                <InputLabel>Role</InputLabel>
                <Select
                  name="role"
                  value={formData.role}
                  onChange={handleChange}
                  label="Role"
                >
                  <MenuItem value="student">Student</MenuItem>
                  <MenuItem value="faculty">Faculty</MenuItem>
                  <MenuItem value="admin">Admin</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth error={!!validationErrors.department} required>
                <InputLabel>Department</InputLabel>
                <Select
                  name="department"
                  value={formData.department}
                  onChange={handleChange}
                  label="Department"
                >
                  {departments.map((dept) => (
                    <MenuItem key={dept} value={dept}>
                      {dept}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Phone Number"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="+1 (555) 123-4567"
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Address"
                name="address"
                value={formData.address}
                onChange={handleChange}
                multiline
                rows={2}
                placeholder="Enter complete address"
              />
            </Grid>
          </Grid>
        );

      case 1:
        return (
          <Grid container spacing={3}>
            {formData.role === 'student' && (
              <>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Roll Number"
                    name="rollNumber"
                    value={formData.rollNumber}
                    onChange={handleChange}
                    error={!!validationErrors.rollNumber}
                    helperText={validationErrors.rollNumber || "Auto-generated if not provided"}
                    required
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth error={!!validationErrors.branch} required>
                    <InputLabel>Branch</InputLabel>
                    <Select
                      name="branch"
                      value={formData.branch}
                      onChange={handleChange}
                      label="Branch"
                    >
                      {branches.map((branch) => (
                        <MenuItem key={branch._id || branch.name} value={branch.name}>
                          {branch.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth error={!!validationErrors.semester} required>
                    <InputLabel>Semester</InputLabel>
                    <Select
                      name="semester"
                      value={formData.semester}
                      onChange={handleChange}
                      label="Semester"
                    >
                      {Array.from({ length: 8 }, (_, i) => (
                        <MenuItem key={i + 1} value={i + 1}>
                          Semester {i + 1}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>Year</InputLabel>
                    <Select
                      name="year"
                      value={formData.year}
                      onChange={handleChange}
                      label="Year"
                    >
                      {Array.from({ length: 4 }, (_, i) => (
                        <MenuItem key={i + 1} value={i + 1}>
                          Year {i + 1}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              </>
            )}

            {formData.role === 'faculty' && (
              <>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Employee ID"
                    name="employeeId"
                    value={formData.employeeId}
                    onChange={handleChange}
                    error={!!validationErrors.employeeId}
                    helperText={validationErrors.employeeId || "Auto-generated if not provided"}
                    required
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth error={!!validationErrors.designation} required>
                    <InputLabel>Designation</InputLabel>
                    <Select
                      name="designation"
                      value={formData.designation}
                      onChange={handleChange}
                      label="Designation"
                    >
                      <MenuItem value="Professor">Professor</MenuItem>
                      <MenuItem value="Associate Professor">Associate Professor</MenuItem>
                      <MenuItem value="Assistant Professor">Assistant Professor</MenuItem>
                      <MenuItem value="Lecturer">Lecturer</MenuItem>
                      <MenuItem value="Visiting Faculty">Visiting Faculty</MenuItem>
                      <MenuItem value="Adjunct Professor">Adjunct Professor</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              </>
            )}

            {formData.role === 'admin' && (
              <Grid item xs={12}>
                <Alert severity="info">
                  Admin users have full system access. Please ensure proper authorization 
                  before creating admin accounts.
                </Alert>
              </Grid>
            )}
          </Grid>
        );

      case 2:
        return (
          <Box>
            <Typography variant="h6" gutterBottom>
              Review User Information
            </Typography>
            <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2" color="textSecondary">
                    Full Name
                  </Typography>
                  <Typography variant="body1">{formData.name}</Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2" color="textSecondary">
                    Email
                  </Typography>
                  <Typography variant="body1">{formData.email}</Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2" color="textSecondary">
                    Role
                  </Typography>
                  <Chip 
                    label={formData.role} 
                    color={
                      formData.role === 'admin' ? 'error' : 
                      formData.role === 'faculty' ? 'primary' : 'secondary'
                    }
                    size="small"
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2" color="textSecondary">
                    Department
                  </Typography>
                  <Typography variant="body1">{formData.department}</Typography>
                </Grid>
                
                {formData.role === 'student' && (
                  <>
                    <Grid item xs={12} sm={4}>
                      <Typography variant="subtitle2" color="textSecondary">
                        Roll Number
                      </Typography>
                      <Typography variant="body1">{formData.rollNumber}</Typography>
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <Typography variant="subtitle2" color="textSecondary">
                        Branch
                      </Typography>
                      <Typography variant="body1">{formData.branch}</Typography>
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <Typography variant="subtitle2" color="textSecondary">
                        Semester
                      </Typography>
                      <Typography variant="body1">Semester {formData.semester}</Typography>
                    </Grid>
                  </>
                )}

                {formData.role === 'faculty' && (
                  <>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="subtitle2" color="textSecondary">
                        Employee ID
                      </Typography>
                      <Typography variant="body1">{formData.employeeId}</Typography>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="subtitle2" color="textSecondary">
                        Designation
                      </Typography>
                      <Typography variant="body1">{formData.designation}</Typography>
                    </Grid>
                  </>
                )}

                {formData.phone && (
                  <Grid item xs={12} sm={6}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Phone
                    </Typography>
                    <Typography variant="body1">{formData.phone}</Typography>
                  </Grid>
                )}

                {formData.address && (
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Address
                    </Typography>
                    <Typography variant="body1">{formData.address}</Typography>
                  </Grid>
                )}

                {formData.role !== 'student' && formData.password && (
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" color="textSecondary">
                      Temporary Password
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="body1" fontFamily="monospace">
                        {formData.password}
                      </Typography>
                      <Tooltip title="Copy password">
                        <IconButton 
                          size="small" 
                          onClick={() => copyToClipboard(formData.password)}
                        >
                          <ContentCopy fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </Grid>
                )}
              </Grid>
            </Paper>

            <Alert severity="warning" sx={{ mb: 2 }}>
              <Typography variant="body2">
                <strong>Important:</strong> The user will be created immediately and will 
                receive {formData.role !== 'student' ? 'login credentials' : 'face registration instructions'}.
                Please verify all information before proceeding.
              </Typography>
            </Alert>
          </Box>
        );

      default:
        return 'Unknown step';
    }
  };

  return (
    <Box sx={{ maxWidth: 800, margin: '0 auto' }}>
      <Typography variant="h4" gutterBottom sx={{ 
        display: 'flex', 
        alignItems: 'center',
        gap: 1,
        mb: 4 
      }}>
        <PersonAdd color="primary" />
        Add New User
      </Typography>

      <Card>
        <CardContent>
          {message && (
            <Alert 
              severity="success" 
              sx={{ mb: 2 }}
              icon={<CheckCircle />}
            >
              {message}
            </Alert>
          )}
          {error && (
            <Alert 
              severity="error" 
              sx={{ mb: 2 }}
              icon={<ErrorIcon />}
            >
              {error}
            </Alert>
          )}

          <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
            {steps.map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>

          <Box component="form" onSubmit={(e) => e.preventDefault()}>
            {getStepContent(activeStep)}

            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 4 }}>
              <Button
                disabled={activeStep === 0 || loading}
                onClick={handleBack}
                variant="outlined"
              >
                Back
              </Button>

              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button
                  onClick={resetForm}
                  variant="outlined"
                  color="secondary"
                  disabled={loading}
                >
                  Reset
                </Button>

                {activeStep === steps.length - 1 ? (
                  <Button
                    variant="contained"
                    onClick={handleSubmit}
                    disabled={loading}
                    startIcon={loading ? <CircularProgress size={20} /> : <PersonAdd />}
                  >
                    {loading ? 'Creating User...' : 'Create User'}
                  </Button>
                ) : (
                  <Button variant="contained" onClick={handleNext}>
                    Next
                  </Button>
                )}
              </Box>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Success Dialog */}
      <Dialog open={successDialog} onClose={resetForm} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CheckCircle color="success" />
            User Created Successfully
          </Box>
        </DialogTitle>
        <DialogContent>
          <Typography variant="body1" gutterBottom>
            <strong>{createdUser?.name}</strong> has been successfully added as a {createdUser?.role}.
          </Typography>
          
          {createdUser?.role !== 'student' && createdUser?.temporaryPassword && (
            <Alert severity="info" sx={{ mt: 2 }}>
              <Typography variant="body2">
                <strong>Temporary Password:</strong>
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                <Typography variant="body2" fontFamily="monospace">
                  {createdUser.temporaryPassword}
                </Typography>
                <Tooltip title="Copy password">
                  <IconButton 
                    size="small" 
                    onClick={() => copyToClipboard(createdUser.temporaryPassword)}
                  >
                    <ContentCopy fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
              <Typography variant="body2" sx={{ mt: 1 }}>
                Please provide this password to the user. They will be required to change it on first login.
              </Typography>
            </Alert>
          )}

          {createdUser?.role === 'student' && (
            <Alert severity="info" sx={{ mt: 2 }}>
              <Typography variant="body2">
                The student has been registered for face recognition login. 
                They should complete their face registration at the next login.
              </Typography>
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={resetForm} variant="contained">
            Add Another User
          </Button>
        </DialogActions>
      </Dialog>

      {/* Quick Stats */}
      <Box sx={{ mt: 3 }}>
        <Typography variant="h6" gutterBottom>
          Quick Actions
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={4}>
            <Button 
              variant="outlined" 
              fullWidth
              onClick={() => {
                setFormData(prev => ({ ...prev, role: 'student' }));
                setActiveStep(0);
              }}
            >
              Add Student
            </Button>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Button 
              variant="outlined" 
              fullWidth
              onClick={() => {
                setFormData(prev => ({ ...prev, role: 'faculty' }));
                setActiveStep(0);
              }}
            >
              Add Faculty
            </Button>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Button 
              variant="outlined" 
              fullWidth
              onClick={() => {
                setFormData(prev => ({ ...prev, role: 'admin' }));
                setActiveStep(0);
              }}
            >
              Add Admin
            </Button>
          </Grid>
        </Grid>
      </Box>
    </Box>
  );
};

export default AddUser;