import React, { useState, useRef, useEffect } from 'react';
import faceRecognitionService from '../../services/faceRecognition'; // Fixed import
import LoadingSpinner from '../common/LoadingSpinner';
import './FaceScanModal.css';

const FaceScanModal = ({ isOpen, onClose, onFaceScan, status, userEmail, serviceStatus = 'ready' }) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');

  useEffect(() => {
    if (isOpen) {
      initializeCamera();
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const initializeCamera = async () => {
    try {
      setCameraError('');
      
      // Check camera access
      await faceRecognitionService.checkCameraAccess();

      // Get camera stream
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        } 
      });

      streamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraReady(true);
      }
    } catch (error) {
      console.error('❌ Camera initialization failed:', error);
      setCameraError(error.message);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  const handleScanClick = async () => {
    if (videoRef.current && cameraReady) {
      await onFaceScan(videoRef.current);
    }
  };

  const getStatusMessage = () => {
    switch (status) {
      case 'scanning':
        return '🔍 Scanning face... Please stay still.';
      case 'verifying':
        return '✅ Face detected. Verifying identity...';
      case 'success':
        return '✅ Identity verified! Login successful.';
      case 'error':
        return '❌ Face verification failed. Please try again.';
      default:
        return serviceStatus === 'fallback' 
          ? '🔄 Demo Mode: Click "Scan Face" to simulate face recognition'
          : '📸 Position your face in the frame and click "Scan Face"';
    }
  };

  if (!isOpen) return null;

  return (
    <div className="face-scan-modal-overlay">
      <div className="face-scan-modal">
        <div className="modal-header">
          <h3>👤 Face Recognition Login</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          <p className="user-email">Verifying: <strong>{userEmail}</strong></p>
          
          {serviceStatus === 'fallback' && (
            <div className="demo-notice">
              🚧 <strong>Demo Mode:</strong> Using mock face recognition
            </div>
          )}
          
          {/* Camera Feed */}
          <div className="camera-feed">
            {cameraError ? (
              <div className="camera-error">
                <p>❌ {cameraError}</p>
                <button onClick={initializeCamera} className="btn btn-secondary">
                  Retry Camera
                </button>
              </div>
            ) : (
              <video
                ref={videoRef}
                className="camera-video"
                autoPlay
                playsInline
                muted
              />
            )}
          </div>

          {/* Status Message */}
          <div className={`status-message ${status}`}>
            {getStatusMessage()}
          </div>

          {/* Face Overlay Guide */}
          {cameraReady && !status && serviceStatus !== 'fallback' && (
            <div className="face-guide">
              <div className="face-outline"></div>
              <div className="guide-text">
                Position your face within the outline
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button
            className="btn btn-secondary"
            onClick={onClose}
            disabled={status === 'scanning' || status === 'verifying'}
          >
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleScanClick}
            disabled={!cameraReady || status === 'scanning' || status === 'verifying'}
          >
            {status === 'scanning' || status === 'verifying' ? (
              <>
                <LoadingSpinner size="small" />
                Processing...
              </>
            ) : serviceStatus === 'fallback' ? (
              '🎭 Simulate Face Scan'
            ) : (
              '📸 Scan Face'
            )}
          </button>
        </div>

        {/* Tips */}
        <div className="scan-tips">
          <h4>💡 Tips for better face recognition:</h4>
          <ul>
            <li>Ensure good, even lighting</li>
            <li>Face the camera directly</li>
            <li>Remove sunglasses and hats</li>
            <li>Keep a neutral expression</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default FaceScanModal;