import React, { useState, useEffect } from 'react';
import { 
  Paper, 
  TextField, 
  Button, 
  Box, 
  Typography, 
  FormControl, 
  InputLabel, 
  Select, 
  MenuItem, 
  Chip,
  Alert,
  Snackbar,
  CircularProgress
} from '@mui/material';
import facultyService from '../../services/facultyService'; // ✅ Use facultyService instead

const FacultyProfile = () => {
  const [profile, setProfile] = useState({
    name: '',
    phone: '',
    idNumber: '',
    branch: '',
    subjects: []
  });
  const [availableSubjects, setAvailableSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        // ✅ Use facultyService methods instead of direct API calls
        const [profileResponse, subjectsResponse] = await Promise.all([
          facultyService.getProfile(),
          facultyService.getSubjects()
        ]);
        
        console.log('📊 Profile response:', profileResponse);
        console.log('📚 Subjects response:', subjectsResponse);

        // Handle profile data structure
        const profileData = profileResponse.data || profileResponse;
        setProfile({
          name: profileData.personal?.name || profileData.personal?.fullName || '',
          phone: profileData.personal?.phoneNumber || '',
          idNumber: profileData.personal?.facultyId || profileData.facultyId || '',
          branch: profileData.personal?.department || profileData.department || '',
          subjects: profileData.professional?.subjects || []
        });

        // Handle subjects data structure
        const subjectsData = subjectsResponse.data || subjectsResponse;
        setAvailableSubjects(subjectsData);

      } catch (error) {
        console.error('❌ Failed to fetch data:', error);
        setSnackbar({ 
          open: true, 
          message: 'Failed to load profile data', 
          severity: 'error' 
        });
        
        // Mock data for development
        setProfile({
          name: 'Dr. John Smith',
          phone: '+1234567890',
          idNumber: 'FAC001',
          branch: 'Computer Science',
          subjects: ['1', '2']
        });
        setAvailableSubjects([
          { _id: '1', name: 'Data Structures', code: 'CS201' },
          { _id: '2', name: 'Algorithms', code: 'CS202' },
          { _id: '3', name: 'Database Systems', code: 'CS203' }
        ]);
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
  }, []);

  const handleAddSubject = () => {
    if (selectedSubject && !profile.subjects.includes(selectedSubject)) {
      setProfile({
        ...profile,
        subjects: [...profile.subjects, selectedSubject]
      });
      setSelectedSubject('');
    }
  };

  const handleRemoveSubject = (subjectToRemove) => {
    setProfile({
      ...profile,
      subjects: profile.subjects.filter(subject => subject !== subjectToRemove)
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!profile.name || !profile.idNumber || !profile.branch) {
      setSnackbar({ 
        open: true, 
        message: 'Please fill all required fields', 
        severity: 'error' 
      });
      return;
    }

    setLoading(true);
    try {
      // ✅ Use facultyService.updateProfile() instead of updateFacultyProfile()
      const profileData = {
        fullName: profile.name,
        phoneNumber: profile.phone,
        // Note: facultyId and department might not be editable
      };
      
      await facultyService.updateProfile(profileData);
      setSnackbar({ 
        open: true, 
        message: 'Profile updated successfully!', 
        severity: 'success' 
      });
    } catch (error) {
      console.error('❌ Failed to update profile:', error);
      setSnackbar({ 
        open: true, 
        message: error.response?.data?.message || 'Failed to update profile', 
        severity: 'error' 
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  if (loading && !profile.name) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <CircularProgress />
        <Typography variant="h6" sx={{ ml: 2 }}>
          Loading profile...
        </Typography>
      </Box>
    );
  }

  return (
    <Paper sx={{ p: 3, maxWidth: 600, mx: 'auto' }}>
      <Typography variant="h5" gutterBottom>
        Faculty Profile
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Update your personal and professional information
      </Typography>

      <form onSubmit={handleSubmit}>
        <TextField
          fullWidth
          margin="normal"
          label="Full Name *"
          value={profile.name}
          onChange={(e) => setProfile({...profile, name: e.target.value})}
          required
          disabled={loading}
        />
        <TextField
          fullWidth
          margin="normal"
          label="Phone Number"
          value={profile.phone}
          onChange={(e) => setProfile({...profile, phone: e.target.value})}
          disabled={loading}
          placeholder="+1234567890"
        />
        <TextField
          fullWidth
          margin="normal"
          label="Faculty ID *"
          value={profile.idNumber}
          onChange={(e) => setProfile({...profile, idNumber: e.target.value})}
          required
          disabled={loading}
          helperText="Your faculty identification number"
        />
        <TextField
          fullWidth
          margin="normal"
          label="Department/Branch *"
          value={profile.branch}
          onChange={(e) => setProfile({...profile, branch: e.target.value})}
          required
          disabled={loading}
          helperText="e.g., Computer Science, Information Technology"
        />
        
        <Box sx={{ mt: 3, mb: 2 }}>
          <Typography variant="h6" gutterBottom>
            Assigned Subjects
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Subjects you are currently teaching
          </Typography>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <FormControl sx={{ minWidth: 200 }} disabled={loading}>
              <InputLabel>Select Subject</InputLabel>
              <Select
                value={selectedSubject}
                label="Select Subject"
                onChange={(e) => setSelectedSubject(e.target.value)}
              >
                {availableSubjects.map((subject) => (
                  <MenuItem key={subject._id} value={subject._id}>
                    {subject.name} ({subject.code})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button 
              variant="outlined" 
              onClick={handleAddSubject}
              disabled={!selectedSubject || loading}
            >
              Add Subject
            </Button>
          </Box>
          
          <Box>
            {profile.subjects.map((subjectId) => {
              const subject = availableSubjects.find(s => s._id === subjectId);
              return subject ? (
                <Chip
                  key={subjectId}
                  label={`${subject.name} (${subject.code})`}
                  onDelete={() => handleRemoveSubject(subjectId)}
                  sx={{ m: 0.5 }}
                  disabled={loading}
                />
              ) : null;
            })}
            {profile.subjects.length === 0 && (
              <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                No subjects assigned yet
              </Typography>
            )}
          </Box>
        </Box>
        
        <Button 
          type="submit" 
          variant="contained" 
          sx={{ mt: 3 }}
          disabled={loading}
          startIcon={loading && <CircularProgress size={20} />}
        >
          {loading ? 'Updating...' : 'Update Profile'}
        </Button>
      </form>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert 
          onClose={handleCloseSnackbar} 
          severity={snackbar.severity} 
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Paper>
  );
};

export default FacultyProfile;