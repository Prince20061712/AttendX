import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Webcam from 'react-webcam';
import authService from '../../services/auth';
import './Login.css';

const Login = ({ onLogin, loading, error }) => {
  const navigate = useNavigate();
  const webcamRef = useRef(null);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    role: 'student'
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showFaceScan, setShowFaceScan] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [faceScanError, setFaceScanError] = useState('');
  const [webcamLoading, setWebcamLoading] = useState(false);

  useEffect(() => {
    if (authService.isAuthenticated()) {
      const user = authService.getCurrentUser();
      redirectBasedOnRole(user.role);
    }
  }, []);

  const redirectBasedOnRole = (role) => {
    navigate(`/${role}`);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Show/hide face scan interface when role changes
    if (name === 'role') {
      const isStudent = value === 'student';
      setShowFaceScan(isStudent);
      setFaceScanError('');
      if (isStudent) {
        setWebcamLoading(true);
      } else {
        setIsCameraReady(false);
      }
    }
  };

  const handleUserMedia = () => {
    setIsCameraReady(true);
    setWebcamLoading(false);
  };

  const handleWebcamError = (error) => {
    console.error('Webcam error:', error);
    setFaceScanError('Camera access denied or not available');
    setWebcamLoading(false);
  };

  const captureFace = async () => {
    if (!webcamRef.current) {
      setFaceScanError('Camera not available');
      return null;
    }

    try {
      const screenshot = webcamRef.current.getScreenshot();
      if (!screenshot) {
        setFaceScanError('Failed to capture face image');
        return null;
      }

      // Convert screenshot to face descriptor (mock for development)
      const mockFaceDescriptor = Array(128).fill(0).map(() => Math.random());
      return mockFaceDescriptor;
    } catch (error) {
      console.error('Face capture error:', error);
      setFaceScanError('Error capturing face image');
      return null;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFaceScanError('');
    
    let loginData = {
      email: formData.email.trim(),
      password: formData.password,
      role: formData.role
    };

    if (formData.role === 'student') {
      const faceData = await captureFace();
      if (!faceData) {
        return; // Face capture failed
      }
      loginData.faceData = faceData;
    }

    onLogin(loginData);
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  return (
    <div className="login-container">
      {/* Floating background elements */}
      <div className="floating-elements">
        <div className="floating-element"></div>
        <div className="floating-element"></div>
        <div className="floating-element"></div>
      </div>

      <div className="login-card">
        <div className="login-header">
          <h2>Smart Attendance System</h2>
          <p className="login-subtitle">Sign in to your account</p>
        </div>
        
        {error && (
          <div className="alert alert-error" role="alert">
            <strong>Error:</strong> {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              placeholder="Enter your registered email"
              disabled={loading}
              autoComplete="email"
            />
          </div>

          <div className="form-group">
            <label htmlFor="role">I am a</label>
            <select
              id="role"
              name="role"
              value={formData.role}
              onChange={handleChange}
              required
              disabled={loading}
            >
              <option value="student">Student</option>
              <option value="faculty">Faculty</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          {showFaceScan && (
            <div className="face-scan-container">
              <h3>Face Authentication Required</h3>
              {faceScanError && (
                <div className="alert alert-error">
                  <strong>Face Scan Error:</strong> {faceScanError}
                </div>
              )}
              {webcamLoading && (
                <div className="webcam-loading">
                  <div className="loading-spinner"></div>
                  <p>Initializing camera...</p>
                </div>
              )}
              <Webcam
                ref={webcamRef}
                audio={false}
                screenshotFormat="image/jpeg"
                videoConstraints={{
                  width: 480,
                  height: 480,
                  facingMode: "user"
                }}
                className={`webcam-preview ${!isCameraReady ? 'webcam-loading' : ''}`}
                onUserMedia={handleUserMedia}
                onUserMediaError={handleWebcamError}
              />
              {isCameraReady && (
                <p className="scan-instruction">
                  Please look directly at the camera and ensure your face is well-lit
                </p>
              )}
            </div>
          )}

          <div className="form-group password-group">
            <label htmlFor="password">Password</label>
            <div className="password-input-container">
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
                placeholder="Enter your password"
                disabled={loading}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="password-toggle"
                onClick={togglePasswordVisibility}
                disabled={loading}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                    <line x1="1" y1="1" x2="23" y2="23"></line>
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button 
            type="submit" 
            className="btn btn-primary login-btn"
            disabled={loading}
            aria-label={loading ? 'Signing in...' : 'Sign in'}
          >
            {loading ? (
              <>
                <span className="btn-loading">Signing In...</span>
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <div className="login-info">
          <p>Contact administrator if you don't have an account</p>
        </div>
      </div>
    </div>
  );
};

export default Login;