import React, { useState } from 'react';
import { Paper, TextField, Button, Box, Typography, FormControl, InputLabel, Select, MenuItem } from '@mui/material';
import { addSubject } from '../../services/api';

const AddSubject = () => {
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    year: '',
    semester: '',
    branch: ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await addSubject(formData);
      alert('Subject added successfully!');
      setFormData({ name: '', code: '', year: '', semester: '', branch: '' });
    } catch (error) {
      console.error('Failed to add subject:', error);
      alert('Failed to add subject');
    }
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>
        Add New Subject
      </Typography>
      <form onSubmit={handleSubmit}>
        <TextField
          fullWidth
          margin="normal"
          label="Subject Name"
          value={formData.name}
          onChange={(e) => setFormData({...formData, name: e.target.value})}
          required
        />
        <TextField
          fullWidth
          margin="normal"
          label="Subject Code"
          value={formData.code}
          onChange={(e) => setFormData({...formData, code: e.target.value})}
          required
        />
        <FormControl fullWidth margin="normal">
          <InputLabel>Year</InputLabel>
          <Select
            value={formData.year}
            label="Year"
            onChange={(e) => setFormData({...formData, year: e.target.value})}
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
            value={formData.semester}
            label="Semester"
            onChange={(e) => setFormData({...formData, semester: e.target.value})}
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
        <TextField
          fullWidth
          margin="normal"
          label="Branch"
          value={formData.branch}
          onChange={(e) => setFormData({...formData, branch: e.target.value})}
          required
        />
        <Button type="submit" variant="contained" sx={{ mt: 2 }}>
          Add Subject
        </Button>
      </form>
    </Paper>
  );
};

export default AddSubject;