import React, { useState, useRef, useCallback } from 'react';
import {
  Container,
  Paper,
  Typography,
  TextField,
  Button,
  Box,
  Alert,
  Stepper,
  Step,
  StepLabel,
  Grid,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem
} from '@mui/material';
import Webcam from 'react-webcam';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';

const steps = ['Account Details', 'Face Registration', 'Complete'];

const Register = () => {
  const navigate = useNavigate();
  const webcamRef = useRef(null);

  const [activeStep, setActiveStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Registration Data
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    role: 'student',
    name: '',
    rollNumber: '',
    branch: ''
  });

  const [faceData, setFaceData] = useState(null);
  const [capturedImage, setCapturedImage] = useState(null);

  // Handle Input Change
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // Step 1: Account Details Validation
  const handleNext = async () => {
    setError('');

    if (activeStep === 0) {
      if (!formData.email || !formData.password || !formData.name) {
        setError('Please fill in all required fields');
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        setError('Passwords do not match');
        return;
      }
      if (formData.role === 'student' && (!formData.rollNumber || !formData.branch)) {
        setError('Student details required');
        return;
      }

      // Optional: Check if email is whitelisted before moving to next step?
      // For now, we assume the backend register call is the final check.
      // But if we want to save user frustration, we could do a pre-check.
      // Skipping pre-check to keep frontend simple, will handle error at submit.

      if (formData.role !== 'student') {
        // Skip face registration for non-students
        handleSubmit();
        return;
      }
    }

    setActiveStep((prev) => prev + 1);
  };

  const handleBack = () => {
    setActiveStep((prev) => prev - 1);
  };

  // Step 2: Face Capture
  const capture = useCallback(() => {
    const imageSrc = webcamRef.current.getScreenshot();
    setCapturedImage(imageSrc);
    // In a real app with face-api.js, we would extract descriptors here.
    // For this prototype, we send the base64 image or a mock descriptor.
    // The backend expects `faceData`.
    // Let's assume we send a mock descriptor for now since we don't have face-api.js loaded in frontend yet.
    // Or we can send the image if backend supported image processing (it currently expects descriptor array).
    // Updating backend `authController` showed it expects generic `faceData`.
    // Let's send a Mock Descriptor for the prototype flow.

    // MOCK DESCRIPTOR GENERATION
    const mockDescriptor = Array(128).fill(0).map(() => Math.random());
    setFaceData(mockDescriptor);

  }, [webcamRef]);

  const retake = () => {
    setCapturedImage(null);
    setFaceData(null);
  };

  // Final Submit
  const handleSubmit = async () => {
    setLoading(true);
    setError('');

    try {
      const payload = {
        email: formData.email,
        password: formData.password,
        role: formData.role,
        name: formData.name,
        profile: {
          rollNumber: formData.rollNumber,
          branch: formData.branch
        },
        faceData: faceData // Include face data
      };

      const response = await axios.post('http://localhost:5001/api/auth/register', payload);

      if (response.data.success) {
        navigate('/login', { state: { message: 'Registration successful! Please login.' } });
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Registration failed');
      // If error, stay on current step or go back?
      // If it's a whitelist error, it likely happened at the end.
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container component="main" maxWidth="sm" sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Paper elevation={3} sx={{ p: 4, width: '100%', borderRadius: 3 }}>
        <Typography component="h1" variant="h4" align="center" gutterBottom sx={{ fontWeight: 'bold' }}>
          Registration
        </Typography>

        <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
          {steps.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>

        {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

        {/* Step 0: Account Details */}
        {activeStep === 0 && (
          <Box component="form">
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel>Role</InputLabel>
                  <Select
                    name="role"
                    value={formData.role}
                    label="Role"
                    onChange={handleChange}
                  >
                    <MenuItem value="student">Student</MenuItem>
                    <MenuItem value="faculty">Faculty</MenuItem>
                    <MenuItem value="admin">Admin</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Email Address"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Full Name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </Grid>

              {formData.role === 'student' && (
                <>
                  <Grid item xs={6}>
                    <TextField
                      fullWidth
                      label="Roll Number"
                      name="rollNumber"
                      value={formData.rollNumber}
                      onChange={handleChange}
                      required
                    />
                  </Grid>
                  <Grid item xs={6}>
                    <TextField
                      fullWidth
                      label="Branch"
                      name="branch"
                      value={formData.branch}
                      onChange={handleChange}
                      required
                    />
                  </Grid>
                </>
              )}

              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Password"
                  name="password"
                  type="password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Confirm Password"
                  name="confirmPassword"
                  type="password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  required
                />
              </Grid>
            </Grid>

            <Button
              fullWidth
              variant="contained"
              onClick={handleNext}
              sx={{ mt: 3, mb: 2, height: 48 }}
            >
              Next
            </Button>

            <Box textAlign="center">
              <Link to="/login" style={{ textDecoration: 'none', color: '#1976d2' }}>
                Already have an account? Sign in
              </Link>
            </Box>
          </Box>
        )}

        {/* Step 1: Face Registration (Students Only) */}
        {activeStep === 1 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Typography variant="body1" gutterBottom sx={{ mb: 2 }}>
              Please align your face within the frame
            </Typography>

            {capturedImage ? (
              <Box sx={{ mb: 2, borderRadius: 2, overflow: 'hidden' }}>
                <img src={capturedImage} alt="Captured face" style={{ width: '100%', maxWidth: 400 }} />
              </Box>
            ) : (
              <Box sx={{ mb: 2, borderRadius: 2, overflow: 'hidden', border: '2px solid #ddd' }}>
                <Webcam
                  audio={false}
                  ref={webcamRef}
                  screenshotFormat="image/jpeg"
                  width={400}
                  height={300}
                />
              </Box>
            )}

            <Box sx={{ display: 'flex', gap: 2, width: '100%', mt: 2 }}>
              <Button
                variant="outlined"
                fullWidth
                onClick={handleBack}
              >
                Back
              </Button>

              {!capturedImage ? (
                <Button
                  variant="contained"
                  fullWidth
                  onClick={capture}
                >
                  Capture
                </Button>
              ) : (
                <Box sx={{ display: 'flex', gap: 2, width: '100%' }}>
                  <Button variant="outlined" color="warning" fullWidth onClick={retake}>
                    Retake
                  </Button>
                  <Button
                    variant="contained"
                    fullWidth
                    onClick={handleSubmit}
                    disabled={loading}
                  >
                    {loading ? <CircularProgress size={24} /> : 'Complete Registration'}
                  </Button>
                </Box>
              )}
            </Box>
          </Box>
        )}
      </Paper>
    </Container>
  );
};

export default Register;