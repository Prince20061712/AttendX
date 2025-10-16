import React, { useState } from 'react';
import { Paper, TextField, Button, Box, Typography } from '@mui/material';
import { addStudentManually } from '../../services/api';

const AddStudent = () => {
  const [email, setEmail] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await addStudentManually(email);
      alert('Student added successfully!');
      setEmail('');
    } catch (error) {
      console.error('Failed to add student:', error);
      alert('Failed to add student');
    }
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>
        Add Student Manually
      </Typography>
      <form onSubmit={handleSubmit}>
        <TextField
          fullWidth
          margin="normal"
          label="Student Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Button type="submit" variant="contained" sx={{ mt: 2 }}>
          Add Student
        </Button>
      </form>
    </Paper>
  );
};

export default AddStudent;