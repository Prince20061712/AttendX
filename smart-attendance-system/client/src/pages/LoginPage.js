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
  const [userLoginType, setUserLoginType] = useState('unknown');

  // Check server health and existing auth on component mount
  useEffect(() => {
    const initialize = async () => {
      try {
        const health = await checkServerHealth();
        setServerStatus('online');
        console.log('✅ Server is online:', health);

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

  // Check user login type and face registration status
  useEffect(() => {
    const checkUserLoginType = async () => {
      if (formData.role === 'student' && formData.email && formData.email.includes('@')) {
        try {
          console.log('🔍 Checking user login type for:', formData.email);
          
          const loginTypeResponse = await authService.checkUserLoginType(formData.email);
          
          if (loginTypeResponse.success) {
            setUserLoginType(loginTypeResponse.loginType);
            setFaceRegistrationStatus(loginTypeResponse.hasFaceRegistered ? 'registered' : 'not_registered');
            console.log('📊 User login type detected:', loginTypeResponse.loginType);
          } else {
            // Fallback
            const faceResponse = await authService.checkFaceRegistration(formData.email);
            setFaceRegistrationStatus(faceResponse.hasFaceRegistered ? 'registered' : 'not_registered');
            
            if (faceResponse.hasFaceRegistered) {
              setUserLoginType('face');
            } else {
              setUserLoginType('password');
            }
          }
          
        } catch (error) {
          console.log('❌ User login type check failed:', error);
          setUserLoginType('unknown');
          setFaceRegistrationStatus('unknown');
        }
      } else {
        setUserLoginType('unknown');
        setFaceRegistrationStatus('unknown');
      }
    };

    checkUserLoginType();
  }, [formData.email, formData.role]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    console.log(`📝 Input change: ${name} =`, value);
    
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    if (message) setMessage('');
    
    if (name === 'email') {
      setUserLoginType('unknown');
      setFaceRegistrationStatus('unknown');
    }
  };

  // Pre-filled credentials for testing
  const testCredentials = {
    admin: { email: 'princegupta09372@gmail.com', password: 'Admin123@' },
    faculty: { email: 'faculty.cs@example.com', password: 'Faculty123@' },
    student: { 
      both: { email: 'student1.cs@example.com', password: 'Student123@' },
      faceOnly: { email: 'student2.it@example.com', password: '' },
      passwordOnly: { email: 'student.password@example.com', password: 'Student123@' }
    }
  };

  const handleTestLogin = (role, studentType = 'both') => {
    let credentials;
    
    if (role === 'student') {
      credentials = testCredentials.student[studentType];
      console.log(`🧪 Loading ${studentType} student credentials:`, credentials);
    } else {
      credentials = testCredentials[role];
      console.log(`🧪 Loading test credentials for ${role}:`, credentials);
    }
    
    setFormData(prev => ({
      ...prev,
      email: credentials.email,
      password: credentials.password,
      role: role
    }));
    
    const roleDisplay = role === 'student' 
      ? `${studentType} student`
      : role;
      
    setMessage(`✅ ${roleDisplay.charAt(0).toUpperCase() + roleDisplay.slice(1)} credentials loaded`);
  };

  // Register face for student
  const handleFaceRegistration = async (videoElement) => {
    try {
      setFaceScanStatus('registering');
      
      const faceDescriptor = await faceRecognitionService.detectFace(videoElement);
      
      if (!faceDescriptor) {
        throw new Error('No face detected. Please ensure your face is clearly visible.');
      }

      setFaceScanStatus('saving');
      
      console.log('📸 Face registration for:', formData.email);
      
      const result = await authService.registerFace({
        userId: formData.email,
        faceData: faceDescriptor
      });

      if (result.success) {
        setFaceScanStatus('registered');
        setFaceRegistrationStatus('registered');
        setUserLoginType('both');
        setMessage('✅ Face registered successfully! You can now login with face recognition.');
        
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
      
      const faceDescriptor = await faceRecognitionService.detectFace(videoElement);
      
      if (!faceDescriptor) {
        throw new Error('No face detected. Please ensure your face is clearly visible.');
      }

      setFaceScanStatus('verifying');
      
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

      const result = await authService.login(loginCredentials);

      if (result.success) {
        setFaceScanStatus('success');
        setMessage('✅ Face verification successful! Logging in...');
        
        onLogin(result.user);
        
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
      
      if (error.message?.includes('Face not registered')) {
        setMessage('❌ Face not registered. Please register your face first.');
        setFaceRegistrationStatus('not_registered');
      } else if (error.message?.includes('password')) {
        setMessage('❌ Face verification failed. Please try password login instead.');
        setUserLoginType('password');
      } else {
        setMessage(`❌ ${error.message || 'Face verification failed. Please try again.'}`);
      }
      
      setTimeout(() => {
        setFaceScanStatus('');
        setMessage('');
      }, 5000);
    }
  };

  // SIMPLIFIED: Handle all login types in one function
  const handleLogin = async () => {
    setLoading(true);
    setMessage('');

    try {
      const cleanEmail = formData.email.trim().toLowerCase();
      
      console.log('🔐 Attempting login with:', {
        email: cleanEmail,
        role: formData.role,
        hasPassword: !!formData.password,
        userLoginType: userLoginType
      });

      // For all roles, use the standard login method
      const result = await authService.login({
        email: cleanEmail,
        password: formData.password,
        role: formData.role
      });

      console.log('🔐 Login API response:', result);

      if (result.success) {
        setMessage('✅ Login successful! Redirecting...');
        
        onLogin(result.user);
        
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');

    // Basic validation
    if (!formData.email || typeof formData.email !== 'string') {
      setMessage('❌ Please enter a valid email address');
      return;
    }

    const cleanEmail = formData.email.trim().toLowerCase();
    
    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setMessage('❌ Please enter a valid email address');
      return;
    }

    // For faculty/admin, password is required
    if (formData.role !== 'student' && !formData.password) {
      setMessage('❌ Password is required for faculty/admin login');
      return;
    }

    console.log('🚀 Login attempt with:', {
      email: cleanEmail,
      role: formData.role,
      hasPassword: !!formData.password,
      userLoginType: userLoginType,
      faceRegistrationStatus: faceRegistrationStatus
    });

    // ========== SIMPLIFIED LOGIN LOGIC ==========
    if (formData.role === 'student') {
      // If password is provided, always try password login first
      if (formData.password) {
        await handleLogin();
        return;
      }
      
      // No password provided, check if face login is possible
      if (userLoginType === 'password') {
        setMessage('❌ Password is required for this student account');
        return;
      }
      
      if (userLoginType === 'face' || userLoginType === 'both') {
        if (faceServiceStatus === 'loading') {
          setMessage('🔄 Face recognition service is initializing...');
          return;
        }
        
        if (faceRegistrationStatus === 'not_registered') {
          setMessage('📸 Face not registered. Please register your face first.');
          setShowFaceScan(true);
        } else {
          setShowFaceScan(true);
        }
        return;
      }
      
      // Unknown type - try face login if service is ready
      if (faceServiceStatus !== 'loading') {
        setShowFaceScan(true);
      } else {
        setMessage('🔄 Checking login options... Please wait.');
      }
      return;
    }

    // For faculty/admin, proceed with regular login
    await handleLogin();
  };

  const handleRegisterRedirect = () => {
    navigate('/register');
  };

  const handleCloseFaceScan = () => {
    setShowFaceScan(false);
    setFaceScanStatus('');
  };

  const getFaceModalMode = () => {
    if (faceRegistrationStatus === 'not_registered') {
      return 'registration';
    }
    return 'login';
  };

  const getStudentLoginInstructions = () => {
    switch (userLoginType) {
      case 'password':
        return '🔑 Password Login: This student account requires password authentication.';
      case 'face':
        return '📸 Face Recognition Login: This student account requires face verification.';
      case 'both':
        return '🔑📸 Dual Login: This student account supports both password and face recognition.';
      case 'unknown':
      default:
        return '🔄 Checking login type... Please enter your email to continue.';
    }
  };

  const shouldShowStudentPasswordField = () => {
    return formData.role === 'student' && 
           (userLoginType === 'password' || 
            userLoginType === 'both' || 
            userLoginType === 'unknown');
  };

  const getLoginButtonText = () => {
    if (loading) return 'Signing In...';
    
    if (formData.role === 'student') {
      if (faceServiceStatus === 'loading' && userLoginType !== 'password') {
        return '🔄 Initializing...';
      }
      
      if (formData.password) {
        return '🔑 Sign In with Password';
      }
      
      switch (userLoginType) {
        case 'password':
          return 'Enter Password to Continue';
        case 'face':
          return faceRegistrationStatus === 'not_registered' ? '📸 Register Face' : '👤 Sign In with Face';
        case 'both':
          return '👤 Sign In with Face';
        case 'unknown':
        default:
          return 'Sign In as Student';
      }
    }
    
    return 'Sign In';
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

          {(formData.role !== 'student' || shouldShowStudentPasswordField()) && (
            <div className="form-group">
              <label htmlFor="password">
                Password {formData.role === 'student' && userLoginType === 'both' ? '(Optional)' : '*'}
              </label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder={
                  formData.role === 'student' 
                    ? userLoginType === 'both' 
                      ? "Enter password (optional - or use face recognition)" 
                      : "Enter your password"
                    : "Enter your password"
                }
                required={formData.role !== 'student' || userLoginType === 'password'}
                disabled={loading}
              />
              {formData.role === 'student' && userLoginType === 'both' && (
                <small className="password-hint">
                  💡 You can use either password or face recognition
                </small>
              )}
            </div>
          )}

          {formData.role === 'student' && (
            <div className="student-notice">
              <p><strong>Student Login Information:</strong></p>
              <p>{getStudentLoginInstructions()}</p>
              <ul>
                <li>
                  Login Type: 
                  <span className={`login-type ${userLoginType}`}>
                    {userLoginType === 'password' ? ' 🔑 Password Only' : 
                     userLoginType === 'face' ? ' 📸 Face Only' : 
                     userLoginType === 'both' ? ' 🔑📸 Both Methods' : 
                     ' 🔄 Checking...'}
                  </span>
                </li>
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

          <button
            type="submit"
            className="btn btn-primary btn-login"
            disabled={
              loading || 
              serverStatus === 'offline' || 
              (formData.role === 'student' && 
               ((userLoginType === 'face' && faceServiceStatus === 'loading') ||
                (userLoginType === 'password' && !formData.password)))
            }
          >
            {loading ? (
              <>
                <LoadingSpinner size="small" />
                Signing In...
              </>
            ) : (
              getLoginButtonText()
            )}
          </button>
        </form>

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
              👨‍🏫 Facculty
            </button>
            <button 
              type="button"
              className="test-btn student both"
              onClick={() => handleTestLogin('student', 'both')}
              disabled={loading || faceServiceStatus === 'loading'}
            >
              🎓 Student (Both)
            </button>
            <button 
              type="button"
              className="test-btn student face-only"
              onClick={() => handleTestLogin('student', 'faceOnly')}
              disabled={loading || faceServiceStatus === 'loading'}
            >
              📸 Student (Face Only)
            </button>
            <button 
              type="button"
              className="test-btn student password-only"
              onClick={() => handleTestLogin('student', 'passwordOnly')}
              disabled={loading}
            >
              🔑 Student (Password Only)
            </button>
          </div>
        </div>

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
              <strong>Student (Both):</strong> student1.cs@example.com / Student123@ (Password or Face)
            </div>
            <div className="credential-item">
              <strong>Student (Face Only):</strong> student2.it@example.com (Face recognition only)
            </div>
            <div className="credential-item">
              <strong>Student (Password Only):</strong> student.password@example.com / Student123@ (Password only)
            </div>
          </div>
        </div>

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

        <div className="security-features">
          <h4>🔒 Security Features</h4>
          <ul>
            <li>✅ Flexible student authentication (Face/Password/Both)</li>
            <li>✅ Face recognition for enhanced security</li>
            <li>✅ Email whitelisting</li>
            <li>✅ JWT token authenticatiion</li>
            <li>✅ Rate limiting protection</li>
            <li>✅ Secure password hashing</li>
          </ul>
        </div>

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
          userLoginType={userLoginType}
        />
      )}
    </div>
  );
};

export default LoginPage;