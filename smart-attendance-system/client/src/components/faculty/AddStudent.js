import React, { useState } from 'react';
import { Paper, TextField, Button, Box, Typography, Alert, Snackbar } from '@mui/material';
import facultyService from '../../services/facultyService';

const AddStudent = () => {
  const [email, setEmail] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  const showSnackbar = (message, severity = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!email.trim()) {
      showSnackbar('Please enter student email', 'error');
      return;
    }

    setLoading(true);
    try {
      // ✅ FIXED: Handle both response structures
      const response = await facultyService.addStudentManualAttendance(
        email, 
        subjectId || 'default-subject', 
        reason
      );
      
      // Check if response indicates success
      if (response && response.success) {
        showSnackbar(response.message || 'Student added successfully!');
        setEmail('');
        setSubjectId('');
        setReason('');
      } else {
        throw new Error(response?.message || 'Failed to add student');
      }
    } catch (error) {
      console.error('❌ Failed to add student:', error);
      showSnackbar(error.response?.data?.message || error.message || 'Failed to add student', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  return (
    <Paper sx={{ p: 3, maxWidth: 500, mx: 'auto' }}>
      <Typography variant="h5" gutterBottom>
        Add Student Manually
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Add a student to your class for manual attendance tracking
      </Typography>
      
      <form onSubmit={handleSubmit}>
        <TextField
          fullWidth
          margin="normal"
          label="Student Email *"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          placeholder="student@example.com"
        />
        
        <TextField
          fullWidth
          margin="normal"
          label="Subject ID (Optional)"
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          placeholder="Leave empty for default subject"
        />
        
        <TextField
          fullWidth
          margin="normal"
          label="Reason (Optional)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason for manual addition"
          multiline
          rows={2}
        />
        
        <Button 
          type="submit" 
          variant="contained" 
          sx={{ mt: 2 }}
          disabled={loading}
          fullWidth
        >
          {loading ? 'Adding Student...' : 'Add Student'}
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

export default AddStudent;