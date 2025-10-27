import React, { useState, useEffect, useRef } from 'react';
import { 
  Paper, 
  FormControl, 
  InputLabel, 
  Select, 
  MenuItem, 
  Button, 
  Box, 
  Typography, 
  TextField,
  Alert,
  CircularProgress,
  Chip,
  Card,
  CardContent,
  Grid,
  LinearProgress
} from '@mui/material';
import QRCode from 'qrcode.react';
import facultyService from '../../services/facultyService';

const GenerateQR = ({ user }) => {
  const [formData, setFormData] = useState({
    subject: '',
    duration: 10
  });
  const [subjects, setSubjects] = useState([]);
  const [qrSession, setQrSession] = useState(null);
  const [currentToken, setCurrentToken] = useState('');
  const [timer, setTimer] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [userDepartment, setUserDepartment] = useState('');
  const [sessionStats, setSessionStats] = useState({
    totalScans: 0,
    active: false
  });

  const refreshIntervalRef = useRef(null);
  const tokenRefreshIntervalRef = useRef(null);

  useEffect(() => {
    const fetchAssignedSubjects = async () => {
      try {
        setLoading(true);
        setError('');
        
        // Get faculty profile to know their department
        const profileResponse = await facultyService.getProfile();
        const profileData = profileResponse.data || profileResponse;
        const department = profileData.personal?.department || profileData.department || user?.department || 'Computer Science';
        setUserDepartment(department);

        // Get subjects assigned to faculty
        let subjectsResponse;
        try {
          subjectsResponse = await facultyService.getAssignedSubjects();
        } catch (assignError) {
          subjectsResponse = await facultyService.getAvailableSubjects();
        }

        // Handle different response formats
        let subjectsData = [];
        if (subjectsResponse && subjectsResponse.success) {
          subjectsData = subjectsResponse.data || subjectsResponse.subjects || [];
        } else if (Array.isArray(subjectsResponse)) {
          subjectsData = subjectsResponse;
        } else {
          subjectsData = subjectsResponse?.data || [];
        }

        // Filter subjects by department if needed
        const filteredSubjects = subjectsData.filter(subject => 
          !subject.department || subject.department === department || subject.branch === department
        );

        if (filteredSubjects.length === 0 && subjectsData.length > 0) {
          setSubjects(subjectsData);
        } else if (filteredSubjects.length === 0) {
          setSubjects([
            { _id: '1', name: 'Data Structures', code: 'CS201', department: 'Computer Science' },
            { _id: '2', name: 'Algorithms', code: 'CS202', department: 'Computer Science' },
            { _id: '3', name: 'Database Systems', code: 'CS203', department: 'Computer Science' }
          ]);
        } else {
          setSubjects(filteredSubjects);
        }

      } catch (error) {
        console.error('❌ Failed to fetch subjects:', error);
        setError('Failed to load subjects. Using demo data.');
        setUserDepartment(user?.department || 'Computer Science');
        setSubjects([
          { _id: '1', name: 'Data Structures', code: 'CS201', department: 'Computer Science' },
          { _id: '2', name: 'Algorithms', code: 'CS202', department: 'Computer Science' },
          { _id: '3', name: 'Database Systems', code: 'CS203', department: 'Computer Science' }
        ]);
      } finally {
        setLoading(false);
      }
    };
    
    fetchAssignedSubjects();
  }, [user]);

  // Timer effect for session countdown
  useEffect(() => {
    let interval;
    if (timer > 0 && qrSession) {
      interval = setInterval(() => {
        setTimer(prev => {
          if (prev <= 1) {
            handleStopQR();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    
    return () => clearInterval(interval);
  }, [timer, qrSession]);

  // Token refresh effect (every 3 seconds)
  useEffect(() => {
    if (qrSession && qrSession.active) {
      tokenRefreshIntervalRef.current = setInterval(async () => {
        await refreshQRToken();
      }, 3000); // Refresh every 3 seconds
    }

    return () => {
      if (tokenRefreshIntervalRef.current) {
        clearInterval(tokenRefreshIntervalRef.current);
      }
    };
  }, [qrSession]);

  // Session status polling effect
  useEffect(() => {
    if (qrSession && qrSession.active) {
      refreshIntervalRef.current = setInterval(async () => {
        await updateSessionStatus();
      }, 5000); // Update stats every 5 seconds
    }

    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
      }
    };
  }, [qrSession]);

  const refreshQRToken = async () => {
    if (!qrSession?.sessionId) return;
    
    try {
      const response = await facultyService.refreshQRToken(qrSession.sessionId);
      if (response.success) {
        setCurrentToken(response.data.token);
        console.log('🔄 QR Token Refreshed:', response.data.token);
      }
    } catch (error) {
      console.error('Failed to refresh QR token:', error);
    }
  };

  const updateSessionStatus = async () => {
    if (!qrSession?.sessionId) return;
    
    try {
      const response = await facultyService.getQRSessionStatus(qrSession.sessionId);
      if (response.success) {
        setSessionStats({
          totalScans: response.data.totalScans || 0,
          active: response.data.active || false
        });
      }
    } catch (error) {
      console.error('Failed to update session status:', error);
    }
  };

  const handleGenerate = async () => {
    if (!formData.subject) {
      setError('Please select a subject');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const response = await facultyService.generateDynamicQRCode(formData.subject, formData.duration);
      
      if (response && response.success) {
        const sessionData = response.data;
        setQrSession({
          ...sessionData,
          active: true,
          startTime: new Date()
        });
        
        // Generate initial token
        await refreshQRToken();
        
        setTimer(formData.duration * 60); // Convert minutes to seconds
        setSessionStats({
          totalScans: 0,
          active: true
        });
        
        setSuccess('Live QR Session Started! QR code will refresh every 3 seconds.');
      } else {
        throw new Error('Failed to start QR session');
      }
    } catch (error) {
      console.error('❌ Failed to generate QR code:', error);
      setError(error.response?.data?.message || error.message || 'Failed to generate QR code');
    } finally {
      setLoading(false);
    }
  };

  const handleStopQR = async () => {
    if (qrSession?.sessionId) {
      try {
        await facultyService.stopQRSession(qrSession.sessionId);
        setSuccess('QR Session stopped successfully');
      } catch (error) {
        console.error('Failed to stop QR session:', error);
      }
    }
    
    // Clear intervals
    if (refreshIntervalRef.current) {
      clearInterval(refreshIntervalRef.current);
    }
    if (tokenRefreshIntervalRef.current) {
      clearInterval(tokenRefreshIntervalRef.current);
    }
    
    setQrSession(null);
    setCurrentToken('');
    setTimer(0);
    setSessionStats({ totalScans: 0, active: false });
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getSelectedSubjectName = () => {
    const subject = subjects.find(s => s._id === formData.subject);
    return subject ? `${subject.name} (${subject.code})` : '';
  };

  const getQRData = () => {
    if (!currentToken || !qrSession) return null;
    
    return {
      sessionId: qrSession.sessionId,
      token: currentToken,
      subjectId: qrSession.subjectId,
      facultyId: qrSession.facultyId,
      timestamp: Date.now(),
      type: 'attendance'
    };
  };

  const progress = timer > 0 ? (timer / (formData.duration * 60)) * 100 : 0;

  return (
    <Paper sx={{ p: 3, maxWidth: 800, mx: 'auto' }}>
      <Typography variant="h5" gutterBottom fontWeight="bold">
        Generate Live QR Code
      </Typography>
      
      {userDepartment && (
        <Chip 
          label={`Department: ${userDepartment}`} 
          color="primary" 
          variant="outlined"
          sx={{ mb: 2 }}
        />
      )}
      
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Create a dynamic QR code that refreshes every 3 seconds for enhanced security
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>
          {success}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* Configuration Panel */}
        <Grid item xs={12} md={6}>
          <Card sx={{ backgroundColor: '#f8f9fa', height: '100%' }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Session Configuration
              </Typography>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <FormControl fullWidth disabled={loading || subjects.length === 0 || qrSession}>
                  <InputLabel>Select Subject *</InputLabel>
                  <Select
                    value={formData.subject}
                    label="Select Subject *"
                    onChange={(e) => setFormData({...formData, subject: e.target.value})}
                  >
                    {subjects.map((subject) => (
                      <MenuItem key={subject._id} value={subject._id}>
                        {subject.name} ({subject.code})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                
                <TextField
                  label="Duration (minutes) *"
                  type="number"
                  value={formData.duration}
                  onChange={(e) => setFormData({...formData, duration: Math.max(1, parseInt(e.target.value) || 10)})}
                  inputProps={{ min: 1, max: 60 }}
                  disabled={loading || qrSession}
                  helperText="Session duration (1-60 minutes)"
                />
                
                <Button 
                  variant="contained" 
                  onClick={handleGenerate}
                  disabled={!formData.subject || loading || subjects.length === 0 || qrSession}
                  startIcon={loading && <CircularProgress size={20} />}
                  size="large"
                  sx={{ py: 1.5 }}
                >
                  {qrSession ? 'Session Active' : (loading ? 'Starting Session...' : 'Start Live QR Session')}
                </Button>

                {qrSession && (
                  <Button 
                    variant="outlined" 
                    color="error" 
                    onClick={handleStopQR}
                    sx={{ py: 1.5 }}
                  >
                    Stop Session
                  </Button>
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* QR Code Display */}
        <Grid item xs={12} md={6}>
          {qrSession && getQRData() && (
            <Card sx={{ border: 2, borderColor: 'primary.main' }}>
              <CardContent sx={{ textAlign: 'center', p: 3 }}>
                {/* Session Timer */}
                <Typography variant="h6" gutterBottom color="primary" fontWeight="bold">
                  ⏰ Session ends in: {formatTime(timer)}
                </Typography>
                
                <LinearProgress 
                  variant="determinate" 
                  value={progress} 
                  sx={{ height: 8, borderRadius: 4, mb: 2 }}
                  color={timer < 60 ? 'error' : 'primary'}
                />
                
                {/* Subject Info */}
                {getSelectedSubjectName() && (
                  <Typography variant="subtitle1" gutterBottom color="text.primary">
                    📚 {getSelectedSubjectName()}
                  </Typography>
                )}

                {/* Live QR Code */}
                <Box sx={{ 
                  display: 'flex', 
                  justifyContent: 'center', 
                  my: 2,
                  p: 2,
                  backgroundColor: 'white',
                  borderRadius: 2,
                  border: '1px solid #e0e0e0',
                  position: 'relative'
                }}>
                  <QRCode 
                    value={JSON.stringify(getQRData())} 
                    size={200}
                    level="H"
                    includeMargin
                    fgColor="#1a237e"
                  />
                  
                  {/* Live Indicator */}
                  <Box
                    sx={{
                      position: 'absolute',
                      top: 8,
                      right: 8,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 0.5
                    }}
                  >
                    <Box
                      sx={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        backgroundColor: '#4caf50',
                        animation: 'pulse 1.5s infinite'
                      }}
                    />
                    <Typography variant="caption" color="success.main" fontWeight="bold">
                      LIVE
                    </Typography>
                  </Box>
                </Box>

                {/* Session Stats */}
                <Box sx={{ mt: 2, p: 2, backgroundColor: '#f5f5f5', borderRadius: 1 }}>
                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <Typography variant="body2" color="text.secondary">
                        Total Scans
                      </Typography>
                      <Typography variant="h6" color="primary.main">
                        {sessionStats.totalScans}
                      </Typography>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="body2" color="text.secondary">
                        Status
                      </Typography>
                      <Typography 
                        variant="h6" 
                        color={sessionStats.active ? 'success.main' : 'error.main'}
                      >
                        {sessionStats.active ? 'Active' : 'Inactive'}
                      </Typography>
                    </Grid>
                  </Grid>
                </Box>

                <Typography variant="caption" display="block" sx={{ mt: 2, color: 'text.secondary' }}>
                  🔄 QR code refreshes every 3 seconds for security
                </Typography>
              </CardContent>
            </Card>
          )}

          {/* Instructions */}
          {!qrSession && (
            <Card sx={{ mt: 2, backgroundColor: '#e3f2fd' }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  💡 How Live QR Works
                </Typography>
                <Typography variant="body2" component="div">
                  <ul style={{ paddingLeft: '20px', margin: 0, textAlign: 'left' }}>
                    <li>QR code automatically refreshes every 3 seconds</li>
                    <li>Prevents screenshot sharing and replay attacks</li>
                    <li>Real-time attendance tracking</li>
                    <li>Live session statistics</li>
                    <li>Automatic expiration after set duration</li>
                  </ul>
                </Typography>
              </CardContent>
            </Card>
          )}
        </Grid>
      </Grid>

      {/* Add CSS for pulse animation */}
      <style jsx>{`
        @keyframes pulse {
          0% { opacity: 1; }
          50% { opacity: 0.5; }
          100% { opacity: 1; }
        }
      `}</style>
    </Paper>
  );
};

export default GenerateQR;