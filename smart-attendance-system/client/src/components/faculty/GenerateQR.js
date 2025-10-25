// client/src/components/faculty/GenerateQR.js
import React, { useState, useEffect } from 'react';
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
  Chip
} from '@mui/material';
import QRCode from 'qrcode.react';
import facultyService from '../../services/facultyService';

const GenerateQR = ({ user }) => {
  const [formData, setFormData] = useState({
    subject: '',
    duration: 10
  });
  const [subjects, setSubjects] = useState([]);
  const [qrData, setQrData] = useState(null);
  const [timer, setTimer] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [userDepartment, setUserDepartment] = useState('');

  useEffect(() => {
    const fetchAssignedSubjects = async () => {
      try {
        setLoading(true);
        setError('');
        
        console.log('👤 Current user:', user);
        
        // Get faculty profile to know their department
        const profileResponse = await facultyService.getProfile();
        console.log('📊 Faculty profile:', profileResponse);
        
        const profileData = profileResponse.data || profileResponse;
        const department = profileData.department || profileData.personal?.department || user?.department;
        setUserDepartment(department);
        
        console.log('🏢 Faculty department:', department);
        
        if (!department) {
          setError('Department information not found. Please update your profile.');
          setLoading(false);
          return;
        }

        // Get subjects assigned to faculty OR available in their department
        let subjectsResponse;
        try {
          subjectsResponse = await facultyService.getAssignedSubjects();
          console.log('📚 Assigned subjects:', subjectsResponse);
        } catch (assignError) {
          console.log('🔄 No assigned subjects, fetching available subjects...');
          subjectsResponse = await facultyService.getAvailableSubjects();
          console.log('📚 Available subjects:', subjectsResponse);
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
          subject.department === department || subject.branch === department
        );

        console.log('🎯 Filtered subjects for department:', filteredSubjects);
        
        if (filteredSubjects.length === 0) {
          setError(`No subjects found for your department (${department}). Please contact admin.`);
          // Show all subjects as fallback for development
          setSubjects(subjectsData);
        } else {
          setSubjects(filteredSubjects);
        }

      } catch (error) {
        console.error('❌ Failed to fetch subjects:', error);
        setError('Failed to load subjects. Using demo data.');
        
        // Demo data for development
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

  useEffect(() => {
    let interval;
    if (timer > 0) {
      interval = setInterval(() => {
        setTimer(prev => prev - 1);
      }, 1000);
    } else if (timer === 0 && qrData) {
      setQrData(null);
      setError('QR Code has expired');
    }
    
    return () => clearInterval(interval);
  }, [timer, qrData]);

  const handleGenerate = async () => {
    if (!formData.subject) {
      setError('Please select a subject');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = await facultyService.generateQRCode(formData.subject, formData.duration);
      console.log('📱 QR Code response:', response);
      
      let qrResponse;
      if (response && response.success) {
        qrResponse = response.data || response;
      } else {
        qrResponse = response;
      }
      
      setQrData(qrResponse);
      setTimer(formData.duration * 60);
    } catch (error) {
      console.error('❌ Failed to generate QR code:', error);
      setError(error.response?.data?.message || error.message || 'Failed to generate QR code');
    } finally {
      setLoading(false);
    }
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

  return (
    <Paper sx={{ p: 3, maxWidth: 600, mx: 'auto' }}>
      <Typography variant="h5" gutterBottom>
        Generate QR Code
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
        Create a QR code for students to scan and mark attendance
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 3 }}>
        <FormControl fullWidth disabled={loading || subjects.length === 0}>
          <InputLabel>Subject</InputLabel>
          <Select
            value={formData.subject}
            label="Subject"
            onChange={(e) => setFormData({...formData, subject: e.target.value})}
          >
            {subjects.map((subject) => (
              <MenuItem key={subject._id} value={subject._id}>
                {subject.name} ({subject.code})
                {subject.department && (
                  <Typography variant="caption" sx={{ ml: 1, color: 'text.secondary' }}>
                    - {subject.department}
                  </Typography>
                )}
              </MenuItem>
            ))}
          </Select>
          {subjects.length === 0 && !loading && (
            <Typography variant="caption" color="error" sx={{ mt: 1 }}>
              No subjects available for your department
            </Typography>
          )}
        </FormControl>
        
        <TextField
          label="Duration (minutes)"
          type="number"
          value={formData.duration}
          onChange={(e) => setFormData({...formData, duration: parseInt(e.target.value) || 10})}
          inputProps={{ min: 1, max: 60 }}
          disabled={loading}
          helperText="How long the QR code will be valid"
        />
        
        <Button 
          variant="contained" 
          onClick={handleGenerate}
          disabled={!formData.subject || loading || subjects.length === 0}
          startIcon={loading && <CircularProgress size={20} />}
          size="large"
        >
          {loading ? 'Generating...' : 'Generate QR Code'}
        </Button>
      </Box>
      
      {qrData && (
        <Box sx={{ textAlign: 'center', p: 2, border: '2px dashed', borderColor: 'primary.main', borderRadius: 2 }}>
          <Typography variant="h6" gutterBottom color="primary">
            QR Code expires in: {formatTime(timer)}
          </Typography>
          
          {getSelectedSubjectName() && (
            <Typography variant="subtitle1" gutterBottom>
              Subject: {getSelectedSubjectName()}
            </Typography>
          )}
          
          <Box sx={{ display: 'flex', justifyContent: 'center', my: 2 }}>
            <QRCode 
              value={JSON.stringify(qrData)} 
              size={256}
              level="H"
              includeMargin
            />
          </Box>
          
          <Typography variant="body2" sx={{ mt: 2 }} color="text.secondary">
            Students must scan this code within {formData.duration} minutes
          </Typography>
          
          {qrData.code && (
            <Typography variant="caption" display="block" sx={{ mt: 1 }}>
              Code: {qrData.code}
            </Typography>
          )}
        </Box>
      )}
    </Paper>
  );
};

export default GenerateQR;