import React, { useState, useRef, useCallback, useEffect } from 'react';
import * as faceapi from 'face-api.js';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import authService from '../services/auth';
import './Register.css';

// Steps: students get 2 steps, faculty/admin get 1 step
const Register = () => {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const detectionIntervalRef = useRef(null);

  const [activeStep, setActiveStep] = useState(0); // 0 = details, 1 = face
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [capturedImage, setCapturedImage] = useState(null);
  const [faceDescriptor, setFaceDescriptor] = useState(null);
  const [capturing, setCapturing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);

  const [formData, setFormData] = useState({
    email: '', password: '', confirmPassword: '',
    role: 'student', name: '',
    // student fields
    rollNumber: '', branch: '', semester: '',
    // faculty fields
    employeeId: '', department: '', designation: ''
  });

  // ── Password strength ─────────────────────────────────────────
  const getStrength = (pwd) => {
    let s = 0;
    if (pwd.length >= 8) s++;
    if (/[A-Z]/.test(pwd)) s++;
    if (/[0-9]/.test(pwd)) s++;
    if (/[^A-Za-z0-9]/.test(pwd)) s++;
    if (pwd.length >= 12) s++;
    return s;
  };
  const strengthLabel = ['', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
  const strengthColor = ['', '#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981'];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (name === 'password') setPasswordStrength(getStrength(value));
    setError('');
  };

  // ── Camera helpers ────────────────────────────────────────────
  const stopCamera = useCallback(() => {
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  }, []);

  const loadModels = async () => {
    if (modelsLoaded) return true;
    setModelsLoading(true);
    try {
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
        faceapi.nets.faceLandmark68Net.loadFromUri('/models'),
        faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
      ]);
      setModelsLoaded(true);
      return true;
    } catch {
      setError('Failed to load face recognition models. Please refresh.');
      return false;
    } finally {
      setModelsLoading(false);
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      startDetectionLoop();
    } catch {
      setError('Camera access denied. Please allow camera permissions and try again.');
    }
  };

  const startDetectionLoop = () => {
    if (detectionIntervalRef.current) clearInterval(detectionIntervalRef.current);
    detectionIntervalRef.current = setInterval(async () => {
      if (!videoRef.current || !canvasRef.current || !modelsLoaded) return;
      const video = videoRef.current;
      if (video.readyState !== 4) return;

      const detections = await faceapi
        .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ scoreThreshold: 0.5 }))
        .withFaceLandmarks();

      const canvas = canvasRef.current;
      const dims = faceapi.matchDimensions(canvas, video, true);
      const resized = faceapi.resizeResults(detections, dims);
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (resized.length > 0) {
        setFaceDetected(true);
        resized.forEach(d => {
          const box = d.detection.box;
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(box.x, box.y, box.width, box.height, 8);
          ctx.stroke();
        });
      } else {
        setFaceDetected(false);
      }
    }, 200);
  };

  const captureFace = useCallback(async () => {
    if (!faceDetected || !modelsLoaded) return;
    setCapturing(true);
    setError('');
    try {
      const video = videoRef.current;
      const detection = await faceapi
        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions({ scoreThreshold: 0.5 }))
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        setError('No face detected clearly. Please ensure good lighting and look directly at the camera.');
        return;
      }

      const descriptor = Array.from(detection.descriptor);
      setFaceDescriptor(descriptor);

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d').drawImage(video, 0, 0);
      setCapturedImage(canvas.toDataURL('image/jpeg', 0.8));

      stopCamera();
    } catch {
      setError('Face capture failed. Please try again.');
    } finally {
      setCapturing(false);
    }
  }, [faceDetected, modelsLoaded, stopCamera]);

  const retake = () => {
    setCapturedImage(null);
    setFaceDescriptor(null);
    setFaceDetected(false);
    startCamera();
  };

  // ── Step Navigation ───────────────────────────────────────────
  const validateStep0 = () => {
    if (!formData.email || !formData.password || !formData.name) {
      setError('Please fill in all required fields.');
      return false;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return false;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return false;
    }
    if (formData.role === 'student') {
      if (!formData.rollNumber || !formData.branch || !formData.semester) {
        setError('Please fill in Roll Number, Branch, and Semester.');
        return false;
      }
    }
    if (formData.role === 'faculty') {
      if (!formData.employeeId || !formData.department) {
        setError('Please fill in Employee ID and Department.');
        return false;
      }
    }
    return true;
  };

  const handleNext = async () => {
    setError('');
    if (activeStep === 0) {
      if (!validateStep0()) return;
      if (formData.role === 'student') {
        const ok = await loadModels();
        if (ok) {
          setActiveStep(1);
          setTimeout(() => startCamera(), 400);
        }
      } else {
        // Faculty / Admin skip face step — register directly
        await submitRegistration(null);
      }
    }
    if (activeStep === 1) {
      if (!faceDescriptor) {
        setError('Please capture your face before completing registration.');
        return;
      }
      await submitRegistration(faceDescriptor);
    }
  };

  const handleBack = () => {
    if (activeStep === 1) stopCamera();
    setActiveStep(0);
    setError('');
  };

  // ── Submit ────────────────────────────────────────────────────
  const submitRegistration = async (descriptor) => {
    setLoading(true);
    setError('');
    try {
      const payload = {
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        role: formData.role,
        name: formData.name.trim(),
        profile: {
          rollNumber: formData.rollNumber,
          branch: formData.branch,
          semester: formData.semester ? parseInt(formData.semester) : undefined,
          employeeId: formData.employeeId,
          department: formData.department,
          designation: formData.designation,
        },
        faceData: descriptor
      };

      const response = await axios.post('http://localhost:5001/api/auth/register', payload);

      if (response.data.success) {
        const { token, user } = response.data;

        // Store token via authService so the rest of the app finds it
        if (token) {
          authService.setTokens(token, null, null);
          authService.setUser(user);
        }

        stopCamera();

        // Redirect to the correct dashboard
        const role = user?.role || formData.role;
        if (role === 'admin') navigate('/admin');
        else if (role === 'faculty') navigate('/faculty');
        else navigate('/student');
      }
    } catch (err) {
      const msg = err.response?.data?.message;
      if (msg?.toLowerCase().includes('not whitelisted') || msg?.toLowerCase().includes('not found')) {
        setError('Your email is not registered in the system. Please contact your administrator to be added first.');
      } else if (msg?.toLowerCase().includes('already registered')) {
        setError('This email is already registered. Please login instead.');
      } else {
        setError(msg || 'Registration failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => () => stopCamera(), [stopCamera]);

  // Steps for students vs others
  const steps = formData.role === 'student'
    ? ['Account Details', 'Face Registration']
    : ['Account Details'];

  return (
    <div className="register-page">
      <div className="register-bg">
        <div className="register-blob blob-1" />
        <div className="register-blob blob-2" />
        <div className="register-blob blob-3" />
      </div>

      <div className="register-container">
        <div className="register-card">
          {/* Header */}
          <div className="register-header">
            <div className="register-logo">🎓</div>
            <h1>Create Account</h1>
            <p>Smart Attendance System</p>
          </div>

          {/* Step Indicator */}
          <div className="step-indicator">
            {steps.map((label, i) => (
              <React.Fragment key={i}>
                <div className={`step-item ${i === activeStep ? 'active' : i < activeStep ? 'done' : ''}`}>
                  <div className="step-circle">{i < activeStep ? '✓' : i + 1}</div>
                  <span className="step-label">{label}</span>
                </div>
                {i < steps.length - 1 && <div className={`step-line ${i < activeStep ? 'done' : ''}`} />}
              </React.Fragment>
            ))}
          </div>

          {/* Error Banner */}
          {error && (
            <div className="reg-alert reg-alert-error">
              <span>⚠️</span> {error}
            </div>
          )}

          {/* ── STEP 0: Account Details ── */}
          {activeStep === 0 && (
            <div className="step-content">
              {/* Whitelist info banner */}
              <div className="reg-info-banner">
                ℹ️ Your email must be pre-approved by an administrator before you can register.
              </div>

              <div className="form-group">
                <label>Role</label>
                <select name="role" value={formData.role} onChange={handleChange} className="reg-select">
                  <option value="student">Student</option>
                  <option value="faculty">Faculty</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Full Name *</label>
                  <input type="text" name="name" value={formData.name} onChange={handleChange}
                    placeholder="John Doe" className="reg-input" required />
                </div>
                <div className="form-group">
                  <label>Email Address *</label>
                  <input type="email" name="email" value={formData.email} onChange={handleChange}
                    placeholder="you@college.edu" className="reg-input" required />
                </div>
              </div>

              {/* Student-specific fields */}
              {formData.role === 'student' && (
                <div className="form-row">
                  <div className="form-group">
                    <label>Roll Number *</label>
                    <input type="text" name="rollNumber" value={formData.rollNumber} onChange={handleChange}
                      placeholder="CS2021001" className="reg-input" />
                  </div>
                  <div className="form-group">
                    <label>Branch *</label>
                    <select name="branch" value={formData.branch} onChange={handleChange} className="reg-select">
                      <option value="">Select Branch</option>
                      <option value="computer-science">Computer Science</option>
                      <option value="data-science">Data Science</option>
                      <option value="ai-ml">AI &amp; ML</option>
                      <option value="information-technology">Information Technology</option>
                      <option value="electronics">Electronics</option>
                      <option value="mechanical">Mechanical</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Semester *</label>
                    <select name="semester" value={formData.semester} onChange={handleChange} className="reg-select">
                      <option value="">Semester</option>
                      {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>Sem {s}</option>)}
                    </select>
                  </div>
                </div>
              )}

              {/* Faculty-specific fields */}
              {formData.role === 'faculty' && (
                <div className="form-row">
                  <div className="form-group">
                    <label>Employee ID *</label>
                    <input type="text" name="employeeId" value={formData.employeeId} onChange={handleChange}
                      placeholder="EMP001" className="reg-input" />
                  </div>
                  <div className="form-group">
                    <label>Department *</label>
                    <input type="text" name="department" value={formData.department} onChange={handleChange}
                      placeholder="Computer Science" className="reg-input" />
                  </div>
                  <div className="form-group">
                    <label>Designation</label>
                    <input type="text" name="designation" value={formData.designation} onChange={handleChange}
                      placeholder="Associate Professor" className="reg-input" />
                  </div>
                </div>
              )}

              <div className="form-row">
                <div className="form-group">
                  <label>Password *</label>
                  <div className="input-with-toggle">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password" value={formData.password} onChange={handleChange}
                      placeholder="Min. 6 characters" className="reg-input"
                    />
                    <button type="button" className="toggle-pwd" onClick={() => setShowPassword(!showPassword)}>
                      {showPassword ? '🙈' : '👁️'}
                    </button>
                  </div>
                  {formData.password && (
                    <div className="strength-bar">
                      <div className="strength-fill"
                        style={{ width: `${(passwordStrength / 5) * 100}%`, background: strengthColor[passwordStrength] }} />
                      <span style={{ color: strengthColor[passwordStrength], fontSize: '11px', fontWeight: 600 }}>
                        {strengthLabel[passwordStrength]}
                      </span>
                    </div>
                  )}
                </div>
                <div className="form-group">
                  <label>Confirm Password *</label>
                  <input
                    type="password" name="confirmPassword" value={formData.confirmPassword} onChange={handleChange}
                    placeholder="Repeat password"
                    className={`reg-input ${formData.confirmPassword && formData.password !== formData.confirmPassword ? 'input-error' : ''}`}
                  />
                  {formData.confirmPassword && formData.password !== formData.confirmPassword && (
                    <span className="field-error">Passwords don't match</span>
                  )}
                </div>
              </div>

              <button className="reg-btn-primary" onClick={handleNext} disabled={loading}>
                {loading
                  ? <span className="btn-spinner" />
                  : formData.role === 'student' ? 'Next: Face Registration →' : 'Create Account'}
              </button>

              <p className="reg-switch">
                Already have an account? <Link to="/login">Sign in</Link>
              </p>
            </div>
          )}

          {/* ── STEP 1: Face Registration (Students only) ── */}
          {activeStep === 1 && (
            <div className="step-content">
              <div className="face-step-header">
                <h2>📸 Face Registration</h2>
                <p>Your face is stored securely to prevent proxy attendance. Look directly at the camera in good lighting.</p>
              </div>

              {modelsLoading && (
                <div className="models-loading">
                  <div className="loading-spinner" />
                  <p>Loading face recognition models...</p>
                </div>
              )}

              {!capturedImage ? (
                <div className="camera-wrapper">
                  <div className="camera-frame">
                    <video ref={videoRef} autoPlay muted playsInline className="camera-feed" />
                    <canvas ref={canvasRef} className="detection-canvas" />
                    <div className={`face-status ${faceDetected ? 'detected' : 'searching'}`}>
                      {faceDetected ? '✅ Face Detected — Ready to Capture' : '🔍 Searching for face...'}
                    </div>
                  </div>
                  <div className="camera-actions">
                    <button className="reg-btn-secondary" onClick={handleBack}>← Back</button>
                    <button
                      className={`reg-btn-capture ${faceDetected ? 'ready' : ''}`}
                      onClick={captureFace}
                      disabled={!faceDetected || capturing || !modelsLoaded}
                    >
                      {capturing ? <span className="btn-spinner" /> : '📸 Capture Face'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="captured-preview">
                  <div className="captured-frame">
                    <img src={capturedImage} alt="Captured face" />
                    <div className="captured-badge">✅ Face Captured ({faceDescriptor?.length}D descriptor)</div>
                  </div>
                  <div className="capture-info">
                    <p>✅ Your face has been successfully captured and will be stored securely.</p>
                    <p>This face data will verify your identity every time you scan a QR code for attendance.</p>
                  </div>
                  <div className="camera-actions">
                    <button className="reg-btn-secondary" onClick={retake}>🔄 Retake</button>
                    <button className="reg-btn-primary" onClick={handleNext} disabled={loading}>
                      {loading ? <span className="btn-spinner" /> : '✅ Complete Registration'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Register;