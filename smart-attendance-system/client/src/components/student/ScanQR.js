import React, { useState } from 'react';
import { Paper, Button, Box, Typography } from '@mui/material';
import QrScanner from '../../utils/qrScanner';
import FaceScan from '../auth/FaceScan';
import { scanQRCode } from '../../services/api';

const ScanQR = () => {
  const [scanning, setScanning] = useState(false);
  const [faceVerified, setFaceVerified] = useState(false);
  const [qrScanner, setQrScanner] = useState(null);

  const startScanning = () => {
    setScanning(true);
    const video = document.getElementById('qr-video');
    
    const scanner = new QrScanner(
      video,
      (result) => handleScanResult(result),
      { highlightScanRegion: true }
    );
    
    setQrScanner(scanner);
    scanner.start();
  };

  const stopScanning = () => {
    if (qrScanner) {
      qrScanner.stop();
      setQrScanner(null);
    }
    setScanning(false);
    setFaceVerified(false);
  };

  const handleFaceVerified = (faceData) => {
    setFaceVerified(true);
    // You might want to store the face verification result
  };

  const handleScanResult = async (result) => {
    if (faceVerified) {
      try {
        const attendanceResult = await scanQRCode(result.data);
        alert(`Attendance marked: ${attendanceResult.message}`);
        stopScanning();
      } catch (error) {
        console.error('Failed to mark attendance:', error);
        alert('Failed to mark attendance');
      }
    } else {
      alert('Please verify your face first');
    }
  };

  return (
    <Paper sx={{ p: 3 }}>
            <Typography variant="h5" gutterBottom>
        Scan QR Code
      </Typography>
      
      {!scanning ? (
        <Box sx={{ textAlign: 'center' }}>
          <Typography variant="body1" gutterBottom>
            Click the button below to start scanning QR code for attendance
          </Typography>
          <Button 
            variant="contained" 
            onClick={startScanning}
            sx={{ mt: 2 }}
          >
            Start Scanning
          </Button>
        </Box>
      ) : (
        <Box>
          <Typography variant="h6" gutterBottom>
            Step 1: Face Verification
          </Typography>
          <FaceScan onFaceRecognized={handleFaceVerified} />
          
          <Typography variant="h6" gutterBottom sx={{ mt: 3 }}>
            Step 2: Scan QR Code
          </Typography>
          <video 
            id="qr-video" 
            style={{ width: '100%', maxWidth: '400px', border: '2px solid #ccc' }}
          />
          
          {faceVerified && (
            <Typography variant="body2" color="success.main" sx={{ mt: 1 }}>
              ✓ Face verified successfully
            </Typography>
          )}
          
          <Button 
            variant="outlined" 
            onClick={stopScanning}
            sx={{ mt: 2 }}
          >
            Stop Scanning
          </Button>
        </Box>
      )}
    </Paper>
  );
};

export default ScanQR;