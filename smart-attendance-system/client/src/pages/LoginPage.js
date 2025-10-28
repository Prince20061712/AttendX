import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import authService from '../services/auth';
import { checkServerHealth } from '../services/api';
import faceRecognitionService from '../services/faceRecognition';
import LoadingSpinner from '../components/common/LoadingSpinner';
import FaceScanModal from '../components/face/FaceScanModal';
import './LoginPage.css';

const LoginPage = ({ onLogin }) => {
  const navigate = useNavigate();
  const location = useLocation();
  
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    role: 'student'
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [serverStatus, setServerStatus] = useState('checking');
  const [showFaceScan, setShowFaceScan] = useState(false);
  const [faceScanStatus, setFaceScanStatus] = useState('');
  const [faceServiceStatus, setFaceServiceStatus] = useState('loading');
  const [faceRegistrationStatus, setFaceRegistrationStatus] = useState('unknown');

  // Check server health and existing auth on component mount
  useEffect(() => {
    const initialize = async () => {
      try {
        // Check server health first
        const health = await checkServerHealth();
        setServerStatus('online');
        console.log('✅ Server is online:', health);

        // Initialize face recognition service
        try {
          await faceRecognitionService.loadModels();
          const status = await faceRecognitionService.getServiceStatus();
          setFaceServiceStatus(status.available ? 'ready' : 'fallback');
          console.log('✅ Face recognition service status:', status);
        } catch (faceError) {
          console.warn('⚠️ Face recognition service in fallback mode:', faceError);
          setFaceServiceStatus('fallback');
        }

      } catch (error) {
        setServerStatus('offline');
        console.error('❌ Server is offline:', error.message);
      }

      // Check if user is already logged in
      if (authService.isAuthenticated()) {
        try {
          console.log('🔐 Checking existing authentication...');
          const user = authService.getCurrentUser();
          if (user) {
            console.log('✅ User found in storage:', user.email);
            onLogin(user);
            const redirectPath = location.state?.from || `/${user.role}/dashboard`;
            console.log('🔄 Redirecting to:', redirectPath);
            navigate(redirectPath, { replace: true });
          }
        } catch (error) {
          console.log('❌ Token verification failed, clearing auth');
          authService.logout();
        }
      }
    };
    
    initialize();
  }, [navigate, onLogin, location]);

  // Check face registration status when student email is entered
  useEffect(() => {
    const checkFaceRegistration = async () => {
      if (formData.role === 'student' && formData.email && formData.email.includes('@')) {
        try {
          console.log('🔍 Checking face registration for:', formData.email);
          const response = await authService.checkFaceRegistration(formData.email);
          setFaceRegistrationStatus(response.hasFaceRegistered ? 'registered' : 'not_registered');
          console.log('📊 Face registration status:', response);
        } catch (error) {
          console.log('❌ Face registration check failed:', error);
          setFaceRegistrationStatus('unknown');
        }
      }
    };

    checkFaceRegistration();
  }, [formData.email, formData.role]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    console.log(`📝 Input change: ${name} =`, value, `(type: ${typeof value})`);
    
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear message when user starts typing
    if (message) setMessage('');
    
    // Reset face registration status when email changes
    if (name === 'email') {
      setFaceRegistrationStatus('unknown');
    }
  };

  // Pre-filled credentials for testing
  const testCredentials = {
    admin: { email: 'princegupta09372@gmail.com', password: 'Admin123@' },
    faculty: { email: 'faculty.cs@example.com', password: 'Faculty123@' },
    student: { email: 'student1.cs@example.com', password: '' }
  };

  const handleTestLogin = (role) => {
    const credentials = testCredentials[role];
    console.log(`🧪 Loading test credentials for ${role}:`, credentials);
    
    setFormData(prev => ({
      ...prev,
      email: credentials.email,
      password: credentials.password,
      role: role
    }));
    setMessage(`✅ ${role.charAt(0).toUpperCase() + role.slice(1)} credentials loaded`);
  };

  // Register face for student
  const handleFaceRegistration = async (videoElement) => {
    try {
      setFaceScanStatus('registering');
      
      // Detect face and get descriptor
      const faceDescriptor = await faceRecognitionService.detectFace(videoElement);
      
      if (!faceDescriptor) {
        throw new Error('No face detected. Please ensure your face is clearly visible.');
      }

      setFaceScanStatus('saving');
      
      console.log('📸 Face registration for:', formData.email);
      
      // Register face with server
      const result = await authService.registerFace({
        userId: formData.email,
        faceData: faceDescriptor
      });

      if (result.success) {
        setFaceScanStatus('registered');
        setFaceRegistrationStatus('registered');
        setMessage('✅ Face registered successfully! You can now login with face recognition.');
        
        // Close modal after success
        setTimeout(() => {
          setShowFaceScan(false);
          setFaceScanStatus('');
        }, 3000);
      } else {
        throw new Error(result.message || 'Face registration failed');
      }

    } catch (error) {
      console.error('❌ Face registration error:', error);
      setFaceScanStatus('error');
      setMessage(`❌ ${error.message || 'Face registration failed. Please try again.'}`);
      
      // Auto-clear error after 5 seconds
      setTimeout(() => {
        setFaceScanStatus('');
        setMessage('');
      }, 5000);
    }
  };

  // Handle face scan for student login
  const handleFaceScan = async (videoElement) => {
    try {
      setFaceScanStatus('scanning');
      
      // Detect face and get descriptor
      const faceDescriptor = await faceRecognitionService.detectFace(videoElement);
      
      if (!faceDescriptor) {
        throw new Error('No face detected. Please ensure your face is clearly visible.');
      }

      setFaceScanStatus('verifying');
      
      // Prepare login data with face descriptor
      const loginCredentials = {
        email: formData.email,
        role: formData.role,
        faceData: faceDescriptor
      };

      console.log('🎭 Sending face login with:', {
        email: formData.email,
        role: formData.role,
        faceDataLength: faceDescriptor.length
      });

      // Perform login with face data
      const result = await authService.login(loginCredentials);

      if (result.success) {
        setFaceScanStatus('success');
        setMessage('✅ Face verification successful! Logging in...');
        
        // Notify parent component
        onLogin(result.user);
        
        // Close modal and redirect
        setTimeout(() => {
          setShowFaceScan(false);
          console.log('🔄 Redirecting student to:', `/${result.user.role}/dashboard`);
          navigate(`/${result.user.role}/dashboard`, { replace: true });
        }, 1500);
      } else {
        throw new Error(result.message || 'Face verification failed');
      }

    } catch (error) {
      console.error('❌ Face scan error:', error);
      setFaceScanStatus('error');
      
      // Enhanced error handling for face login
      if (error.message?.includes('Face not registered')) {
        setMessage('❌ Face not registered. Please register your face first.');
        setFaceRegistrationStatus('not_registered');
      } else {
        setMessage(`❌ ${error.message || 'Face verification failed. Please try again.'}`);
      }
      
      // Auto-clear error after 5 seconds
      setTimeout(() => {
        setFaceScanStatus('');
        setMessage('');
      }, 5000);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setLoading(true);

    try {
      // Enhanced validation
      if (!formData.email || typeof formData.email !== 'string') {
        setMessage('❌ Please enter a valid email address');
        setLoading(false);
        return;
      }

      const cleanEmail = formData.email.trim().toLowerCase();
      
      // Basic email format validation
      if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
        setMessage('❌ Please enter a valid email address');
        setLoading(false);
        return;
      }

      if (formData.role !== 'student' && !formData.password) {
        setMessage('❌ Password is required for faculty/admin login');
        setLoading(false);
        return;
      }

      console.log('🚀 Sending login with:', {
        email: cleanEmail,
        role: formData.role,
        hasPassword: !!formData.password,
        faceRegistrationStatus: faceRegistrationStatus
      });

      // For student login, initiate face scan or registration
      if (formData.role === 'student') {
        setLoading(false);
        
        // Check if face service is ready
        if (faceServiceStatus === 'loading') {
          setMessage('🔄 Face recognition service is initializing...');
          return;
        }

        // Check if face is registered
        if (faceRegistrationStatus === 'not_registered') {
          setMessage('📸 Face not registered. Please register your face first.');
          setShowFaceScan(true);
          return;
        } else if (faceRegistrationStatus === 'unknown') {
          // Try to check registration status
          try {
            const response = await authService.checkFaceRegistration(cleanEmail);
            if (!response.hasFaceRegistered) {
              setMessage('📸 Face not registered. Please register your face first.');
              setFaceRegistrationStatus('not_registered');
              setShowFaceScan(true);
              return;
            }
          } catch (error) {
            console.log('⚠️ Could not check face registration, proceeding with login');
          }
        }
        
        setShowFaceScan(true);
        return;
      }

      // For faculty/admin, proceed with regular login
      const result = await authService.login({
        email: cleanEmail,
        password: formData.password,
        role: formData.role
      });

      console.log('🔐 Login API response:', result);

      if (result.success) {
        setMessage('✅ Login successful! Redirecting...');
        
        // Notify parent component
        onLogin(result.user);
        
        // Redirect based on role with enhanced logging
        const redirectPath = `/${result.user.role}/dashboard`;
        console.log('🔄 Preparing redirect to:', redirectPath);
        
        setTimeout(() => {
          console.log('🎯 Executing redirect to:', redirectPath);
          navigate(redirectPath, { replace: true });
        }, 1500);
      } else {
        setMessage(result.message || 'Login failed');
      }

    } catch (error) {
      console.error('❌ Login error:', error);
      
      // Enhanced error handling
      if (error.code === 'NETWORK_ERROR' || error.code === 'SERVER_OFFLINE') {
        setMessage('🌐 Cannot connect to server. Please make sure the backend is running on port 5001.');
      } else if (error.status === 401) {
        setMessage('❌ Invalid email or password');
      } else if (error.status === 403) {
        setMessage('🚫 Account deactivated. Please contact administrator.');
      } else if (error.status === 429) {
        setMessage('⏰ Too many login attempts. Please try again later.');
      } else if (error.message) {
        setMessage(`❌ ${error.message}`);
      } else {
        setMessage('❌ Login failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterRedirect = () => {
    navigate('/register');
  };

  const handleCloseFaceScan = () => {
    setShowFaceScan(false);
    setFaceScanStatus('');
  };

  // Determine modal mode based on face registration status
  const getFaceModalMode = () => {
    if (faceRegistrationStatus === 'not_registered') {
      return 'registration';
    }
    return 'login';
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-header">
          <div className="logo">
            <h1>🎓 Smart Attendance</h1>
          </div>
          <h2>Welcome Back</h2>
          <p>Sign in to your account</p>
        </div>

        {/* Server Status Alert */}
        {serverStatus === 'offline' && (
          <div className="server-error">
            <strong>⚠️ Server Connection Issue</strong>
            <p>Cannot connect to backend server. Please make sure:</p>
            <ul>
              <li>Backend server is running on port 5001</li>
              <li>Check terminal for server errors</li>
              <li>Refresh page after starting server</li>
            </ul>
          </div>
        )}

        {/* Face Service Status */}
        {faceServiceStatus === 'fallback' && (
          <div className="face-service-warning">
            <strong>⚠️ Face Recognition in Demo Mode</strong>
            <p>Using mock face recognition for demonstration purposes.</p>
          </div>
        )}

        {message && (
          <div className={`message ${message.includes('✅') ? 'success' : 'error'}`}>
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form">
          {/* Role Selection */}
          <div className="form-group">
            <label htmlFor="role">Login As *</label>
            <div className="role-selector">
              {[
                { value: 'student', label: '👨‍🎓 Student', icon: '🎓' },
                { value: 'faculty', label: '👨‍🏫 Faculty', icon: '📚' },
                { value: 'admin', label: '⚙️ Admin', icon: '⚙️' }
              ].map(role => (
                <div
                  key={role.value}
                  className={`role-option ${formData.role === role.value ? 'selected' : ''}`}
                  onClick={() => handleInputChange({ target: { name: 'role', value: role.value } })}
                >
                  <span className="role-icon">{role.icon}</span>
                  <span className="role-label">{role.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Email Input */}
          <div className="form-group">
            <label htmlFor="email">Email Address *</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              placeholder="Enter your registered email"
              required
              disabled={loading}
            />
          </div>

          {/* Password Input (for faculty/admin) */}
          {formData.role !== 'student' && (
            <div className="form-group">
              <label htmlFor="password">Password *</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder="Enter your password"
                required
                disabled={loading}
              />
            </div>
          )}

          {/* Student Login Notice */}
          {formData.role === 'student' && (
            <div className="student-notice">
              <p>📸 <strong>Face Recognition Login:</strong> Student login requires face verification for enhanced security.</p>
              <ul>
                <li>✅ Ensure good lighting</li>
                <li>✅ Face the camera directly</li>
                <li>✅ Remove sunglasses/hats</li>
                <li>
                  Face Status: 
                  <span className={`face-status ${faceRegistrationStatus}`}>
                    {faceRegistrationStatus === 'registered' ? ' ✅ Registered' : 
                     faceRegistrationStatus === 'not_registered' ? ' ❌ Not Registered' : 
                     ' 🔄 Checking...'}
                  </span>
                </li>
                <li>
                  Service: 
                  <span className={`face-status ${faceServiceStatus}`}>
                    {faceServiceStatus === 'ready' ? ' ✅ Ready' : 
                     faceServiceStatus === 'fallback' ? ' 🔄 Demo Mode' : 
                     ' ⏳ Loading...'}
                  </span>
                </li>
              </ul>
            </div>
          )}

          {/* Login Button */}
          <button
            type="submit"
            className="btn btn-primary btn-login"
            disabled={loading || serverStatus === 'offline' || (formData.role === 'student' && faceServiceStatus === 'loading')}
          >
            {loading ? (
              <>
                <LoadingSpinner size="small" />
                Signing In...
              </>
            ) : formData.role === 'student' ? (
              faceServiceStatus === 'loading' ? (
                '🔄 Initializing Face Recognition...'
              ) : faceRegistrationStatus === 'not_registered' ? (
                '📸 Register Face'
              ) : (
                '👤 Sign In with Face Recognition'
              )
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        {/* Quick Test Login Buttons */}
        <div className="test-logins">
          <h4>🚀 Quick Test Logins</h4>
          <div className="test-buttons">
            <button 
              type="button"
              className="test-btn admin"
              onClick={() => handleTestLogin('admin')}
              disabled={loading}
            >
              👑 Admin
            </button>
            <button 
              type="button"
              className="test-btn faculty"
              onClick={() => handleTestLogin('faculty')}
              disabled={loading}
            >
              👨‍🏫 Faculty
            </button>
            <button 
              type="button"
              className="test-btn student"
              onClick={() => handleTestLogin('student')}
              disabled={loading || faceServiceStatus === 'loading'}
            >
              🎓 Student
            </button>
          </div>
        </div>

        {/* Demo Credentials */}
        <div className="demo-credentials">
          <h4>🔐 Demo Credentials</h4>
          <div className="credentials-list">
            <div className="credential-item">
              <strong>Admin:</strong> princegupta09372@gmail.com / Admin123@
            </div>
            <div className="credential-item">
              <strong>Faculty:</strong> faculty.cs@example.com / Faculty123@
            </div>
            <div className="credential-item">
              <strong>Student:</strong> student1.cs@example.com (Face recognition required)
            </div>
          </div>
        </div>

        {/* Registration Prompt */}
        <div className="register-prompt">
          <p>Don't have an account? Contact administrator to get whitelisted.</p>
          <button
            type="button"
            onClick={handleRegisterRedirect}
            className="btn btn-link"
            disabled={loading}
          >
            Registration Info
          </button>
        </div>

        {/* Security Features Info */}
        <div className="security-features">
          <h4>🔒 Security Features</h4>
          <ul>
            <li>✅ Face recognition for students</li>
            <li>✅ Email whitelisting</li>
            <li>✅ JWT token authentication</li>
            <li>✅ Rate limiting protection</li>
            <li>✅ Secure password hashing</li>
          </ul>
        </div>

        {/* Server Status */}
        <div className="server-status">
          <p>
            <strong>Server Status:</strong> 
            <span className={serverStatus === 'online' ? 'status-online' : 'status-offline'}>
              {serverStatus === 'online' ? ' ✅ Online' : ' ❌ Offline'}
            </span>
          </p>
          {serverStatus === 'offline' && (
            <p className="status-help">
              💡 Make sure to run: <code>npm start</code> in your server directory
            </p>
          )}
        </div>
      </div>

      {/* Face Scan Modal */}
      {showFaceScan && (
        <FaceScanModal
          isOpen={showFaceScan}
          onClose={handleCloseFaceScan}
          onFaceScan={getFaceModalMode() === 'login' ? handleFaceScan : handleFaceRegistration}
          onFaceRegister={handleFaceRegistration}
          status={faceScanStatus}
          userEmail={formData.email}
          serviceStatus={faceServiceStatus}
          mode={getFaceModalMode()}
          faceRegistrationStatus={faceRegistrationStatus}
        />
      )}
    </div>
  );
};

export default LoginPage;