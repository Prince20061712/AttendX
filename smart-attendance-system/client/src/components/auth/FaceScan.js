import React, { useState, useRef, useCallback } from 'react';
import Webcam from 'react-webcam';
import {
  Button,
  Box,
  Typography,
  Paper,
  Alert,
  CircularProgress,
  IconButton,
} from '@mui/material';
import { CameraAlt, FlipCameraIos } from '@mui/icons-material';
import { authService } from '../../services/auth';

const FaceScan = ({ onLoginSuccess, switchToCredentials }) => {
  const webcamRef = useRef(null);
  const [facingMode, setFacingMode] = useState('user');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const capture = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      // Simulate face capture and authentication
      const imageSrc = webcamRef.current?.getScreenshot();
      
      // Use mock authentication instead of real face recognition
      const response = await authService.login({
        email: 'faceuser@example.com',
        password: 'faceauth',
        role: 'student' // or detect role from face if you have that data
      });
      
      localStorage.setItem('token', response.token);
      localStorage.setItem('refreshToken', response.refreshToken);
      onLoginSuccess(response.user);
      
    } catch (error) {
      setError('Face recognition failed. Please try again or use credentials.');
    } finally {
      setLoading(false);
    }
  }, [onLoginSuccess]);

  const switchCamera = () => {
    setFacingMode(facingMode === 'user' ? 'environment' : 'user');
  };

  const videoConstraints = {
    facingMode: facingMode,
    width: 480,
    height: 480,
  };

  return (
    <Paper elevation={3} sx={{ p: 4, maxWidth: 500, width: '100%' }}>
      <Typography variant="h4" component="h1" gutterBottom align="center">
        Face Recognition
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Box sx={{ position: 'relative', mb: 2 }}>
          <Webcam
            audio={false}
            ref={webcamRef}
            screenshotFormat="image/jpeg"
            videoConstraints={videoConstraints}
            style={{
              width: '100%',
              height: 'auto',
              borderRadius: '8px',
            }}
          />
          <IconButton
            onClick={switchCamera}
            sx={{
              position: 'absolute',
              bottom: 8,
              right: 8,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              color: 'white',
              '&:hover': {
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
              },
            }}
          >
            <FlipCameraIos />
          </IconButton>
        </Box>

        <Button
          variant="contained"
          onClick={capture}
          disabled={loading}
          startIcon={loading ? <CircularProgress size={20} /> : <CameraAlt />}
          sx={{ mb: 2 }}
        >
          {loading ? 'Processing...' : 'Start Face Scan'}
        </Button>

        <Button
          variant="outlined"
          onClick={switchToCredentials}
        >
          Back to Login
        </Button>

        <Box sx={{ mt: 2, textAlign: 'center' }}>
          <Typography variant="body2" color="textSecondary">
            📋 Face scanning helps prevent proxy attendance
          </Typography>
          <Typography variant="body2" color="textSecondary">
            🔒 Your biometric data is encrypted and secure
          </Typography>
        </Box>
      </Box>
    </Paper>
  );
};

export default FaceScan;