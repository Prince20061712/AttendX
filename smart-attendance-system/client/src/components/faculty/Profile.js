import React, { useState, useEffect } from 'react';
import { Paper, TextField, Button, Box, Typography, FormControl, InputLabel, Select, MenuItem, Chip } from '@mui/material';
import { getFacultyProfile, updateFacultyProfile, getSubjects } from '../../services/api';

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

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [profileData, subjectsData] = await Promise.all([
          getFacultyProfile(),
          getSubjects()
        ]);
        setProfile(profileData);
        setAvailableSubjects(subjectsData);
      } catch (error) {
        console.error('Failed to fetch data:', error);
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
    try {
      await updateFacultyProfile(profile);
      alert('Profile updated successfully!');
    } catch (error) {
      console.error('Failed to update profile:', error);
      alert('Failed to update profile');
    }
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>
        Faculty Profile
      </Typography>
      <form onSubmit={handleSubmit}>
        <TextField
          fullWidth
          margin="normal"
          label="Full Name"
          value={profile.name}
          onChange={(e) => setProfile({...profile, name: e.target.value})}
          required
        />
        <TextField
          fullWidth
          margin="normal"
          label="Phone Number"
          value={profile.phone}
          onChange={(e) => setProfile({...profile, phone: e.target.value})}
        />
        <TextField
          fullWidth
          margin="normal"
          label="ID Number"
          value={profile.idNumber}
          onChange={(e) => setProfile({...profile, idNumber: e.target.value})}
          required
        />
        <TextField
          fullWidth
          margin="normal"
          label="Branch"
          value={profile.branch}
          onChange={(e) => setProfile({...profile, branch: e.target.value})}
          required
        />
        
        <Box sx={{ mt: 2 }}>
          <Typography variant="h6" gutterBottom>
            Subjects
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <FormControl sx={{ minWidth: 200 }}>
              <InputLabel>Select Subject</InputLabel>
              <Select
                value={selectedSubject}
                label="Select Subject"
                onChange={(e) => setSelectedSubject(e.target.value)}
              >
                {availableSubjects.map((subject) => (
                  <MenuItem key={subject._id} value={subject._id}>
                    {subject.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button variant="outlined" onClick={handleAddSubject}>
              Add Subject
            </Button>
          </Box>
          <Box>
            {profile.subjects.map((subjectId) => {
              const subject = availableSubjects.find(s => s._id === subjectId);
              return subject ? (
                <Chip
                  key={subjectId}
                  label={subject.name}
                  onDelete={() => handleRemoveSubject(subjectId)}
                  sx={{ m: 0.5 }}
                />
              ) : null;
            })}
          </Box>
        </Box>
        
        <Button type="submit" variant="contained" sx={{ mt: 3 }}>
          Update Profile
        </Button>
      </form>
    </Paper>
  );
};

export default FacultyProfile;