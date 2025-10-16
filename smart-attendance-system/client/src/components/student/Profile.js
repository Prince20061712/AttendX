import React, { useState, useEffect } from 'react';
import { Paper, TextField, Button, Box, Typography, FormControl, InputLabel, Select, MenuItem } from '@mui/material';
import { getStudentProfile, updateStudentProfile } from '../../services/api';

const StudentProfile = () => {
  const [profile, setProfile] = useState({
    name: '',
    rollNo: '',
    phone: '',
    dob: '',
    branch: '',
    year: '',
    semester: ''
  });

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const data = await getStudentProfile();
        setProfile(data);
      } catch (error) {
        console.error('Failed to fetch profile:', error);
      }
    };
    
    fetchProfile();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await updateStudentProfile(profile);
      alert('Profile updated successfully!');
    } catch (error) {
      console.error('Failed to update profile:', error);
      alert('Failed to update profile');
    }
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>
        Student Profile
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
          label="Roll Number"
          value={profile.rollNo}
          onChange={(e) => setProfile({...profile, rollNo: e.target.value})}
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
          label="Date of Birth"
          type="date"
          value={profile.dob}
          onChange={(e) => setProfile({...profile, dob: e.target.value})}
          InputLabelProps={{ shrink: true }}
        />
        <TextField
          fullWidth
          margin="normal"
          label="Branch"
          value={profile.branch}
          onChange={(e) => setProfile({...profile, branch: e.target.value})}
          required
        />
        <FormControl fullWidth margin="normal">
          <InputLabel>Year</InputLabel>
          <Select
            value={profile.year}
            label="Year"
            onChange={(e) => setProfile({...profile, year: e.target.value})}
            required
          >
            <MenuItem value="1">First Year</MenuItem>
            <MenuItem value="2">Second Year</MenuItem>
            <MenuItem value="3">Third Year</MenuItem>
            <MenuItem value="4">Fourth Year</MenuItem>
          </Select>
        </FormControl>
        <FormControl fullWidth margin="normal">
          <InputLabel>Semester</InputLabel>
          <Select
            value={profile.semester}
            label="Semester"
            onChange={(e) => setProfile({...profile, semester: e.target.value})}
            required
          >
            <MenuItem value="1">Semester 1</MenuItem>
            <MenuItem value="2">Semester 2</MenuItem>
            <MenuItem value="3">Semester 3</MenuItem>
            <MenuItem value="4">Semester 4</MenuItem>
            <MenuItem value="5">Semester 5</MenuItem>
            <MenuItem value="6">Semester 6</MenuItem>
            <MenuItem value="7">Semester 7</MenuItem>
            <MenuItem value="8">Semester 8</MenuItem>
          </Select>
        </FormControl>
        <Button type="submit" variant="contained" sx={{ mt: 3 }}>
          Update Profile
        </Button>
      </form>
    </Paper>
  );
};

export default StudentProfile;