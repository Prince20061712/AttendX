import React, { useState, useEffect } from 'react';
import { Paper, FormControl, InputLabel, Select, MenuItem, Button, Box, Typography, TextField } from '@mui/material';
import QRCode from 'qrcode.react';
import { generateQRCode, getFacultySubjects } from '../../services/api';

const GenerateQR = () => {
  const [formData, setFormData] = useState({
    subject: '',
    duration: 10
  });
  const [subjects, setSubjects] = useState([]);
  const [qrData, setQrData] = useState(null);
  const [timer, setTimer] = useState(0);

  useEffect(() => {
    const fetchSubjects = async () => {
      try {
        const data = await getFacultySubjects();
        setSubjects(data);
      } catch (error) {
        console.error('Failed to fetch subjects:', error);
      }
    };
    
    fetchSubjects();
  }, []);

  useEffect(() => {
    let interval;
    if (timer > 0) {
      interval = setInterval(() => {
        setTimer(prev => prev - 1);
      }, 1000);
    } else if (timer === 0 && qrData) {
      setQrData(null);
    }
    
    return () => clearInterval(interval);
  }, [timer, qrData]);

  const handleGenerate = async () => {
    try {
      const data = await generateQRCode(formData);
      setQrData(data);
      setTimer(formData.duration * 60); // Convert minutes to seconds
    } catch (error) {
      console.error('Failed to generate QR code:', error);
    }
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>
        Generate QR Code
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 3 }}>
        <FormControl fullWidth>
          <InputLabel>Subject</InputLabel>
          <Select
            value={formData.subject}
            label="Subject"
            onChange={(e) => setFormData({...formData, subject: e.target.value})}
          >
            {subjects.map((subject) => (
              <MenuItem key={subject._id} value={subject._id}>
                {subject.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <TextField
          label="Duration (minutes)"
          type="number"
          value={formData.duration}
          onChange={(e) => setFormData({...formData, duration: parseInt(e.target.value)})}
          inputProps={{ min: 1, max: 60 }}
        />
        <Button 
          variant="contained" 
          onClick={handleGenerate}
          disabled={!formData.subject}
        >
          Generate QR Code
        </Button>
      </Box>
      
      {qrData && (
        <Box sx={{ textAlign: 'center' }}>
          <Typography variant="h6" gutterBottom>
            QR Code expires in: {Math.floor(timer / 60)}:{(timer % 60).toString().padStart(2, '0')}
          </Typography>
          <QRCode value={JSON.stringify(qrData)} size={256} />
          <Typography variant="body2" sx={{ mt: 2 }}>
            Students must scan this code within {formData.duration} minutes
          </Typography>
        </Box>
      )}
    </Paper>
  );
};

export default GenerateQR;