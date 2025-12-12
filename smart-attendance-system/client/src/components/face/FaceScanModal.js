import React, { useState, useRef, useEffect } from 'react';
import faceRecognitionService from '../../services/faceRecognition';
import LoadingSpinner from '../common/LoadingSpinner';
import './FaceScanModal.css';

const FaceScanModal = ({ 
  isOpen, 
  onClose, 
  onFaceScan, 
  status, 
  userEmail, 
  serviceStatus = 'ready',
  mode = 'login' // 'login' or 'registration'
}) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraLoading, setCameraLoading] = useState(false);
  const [scanCount, setScanCount] = useState(0);
  const [hint, setHint] = useState('');

  useEffect(() => {
    if (isOpen) {
      initializeCamera();
    } else {
      stopCamera();
      resetState();
    }

    return () => {
      stopCamera();
      resetState();
    };
  }, [isOpen]);

  const resetState = () => {
    setCameraReady(false);
    setCameraError('');
    setCameraLoading(false);
    setScanCount(0);
    setHint('');
  };

  const initializeCamera = async () => {
    try {
      setCameraError('');
      setCameraLoading(true);
      
      console.log('📷 Initializing camera...');
      
      // Use the face recognition service to check camera
      const cameraCheck = await faceRecognitionService.checkCameraAccess();
      
      if (!cameraCheck.success) {
        throw new Error(cameraCheck.message || 'Camera access failed');
      }

      // Get camera stream
      const constraints = {
        video: { 
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
          frameRate: { ideal: 30 }
        },
        audio: false
      };

      console.log('📷 Requesting camera with constraints:', constraints);
      const stream = await navigator.mediaDevices.getUserMedia(constraints);

      if (!stream) {
        throw new Error('Failed to get camera stream');
      }

      streamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        
        // Wait for video to be ready
        await new Promise((resolve, reject) => {
          videoRef.current.onloadedmetadata = () => {
            console.log('✅ Video metadata loaded');
            resolve();
          };
          
          videoRef.current.onerror = (error) => {
            console.error('❌ Video error:', error);
            reject(new Error('Failed to load video stream'));
          };
          
          setTimeout(() => {
            if (videoRef.current.readyState >= 2) {
              resolve();
            } else {
              reject(new Error('Video stream timeout'));
            }
          }, 3000);
        });

        // Play the video
        await videoRef.current.play();
        
        // Check video dimensions
        if (videoRef.current.videoWidth === 0 || videoRef.current.videoHeight === 0) {
          throw new Error('Camera is not producing video. Please check your camera connection.');
        }

        console.log('✅ Camera initialized successfully', {
          width: videoRef.current.videoWidth,
          height: videoRef.current.videoHeight
        });

        setCameraReady(true);
        setHint('Camera ready! Position your face in the center.');
      }
    } catch (error) {
      console.error('❌ Camera initialization failed:', error);
      let errorMessage = error.message;
      
      // Provide more user-friendly error messages
      if (error.name === 'NotAllowedError') {
        errorMessage = 'Camera access denied. Please allow camera permissions in your browser settings and refresh the page.';
      } else if (error.name === 'NotFoundError') {
        errorMessage = 'No camera found. Please connect a webcam and try again.';
      } else if (error.name === 'NotSupportedError') {
        errorMessage = 'Your browser does not support camera access. Please try Chrome, Firefox, or Edge.';
      } else if (error.message?.includes('timeout')) {
        errorMessage = 'Camera initialization timed out. Please try again.';
      }
      
      setCameraError(errorMessage);
      
      // If in fallback mode, we can proceed without camera
      if (serviceStatus === 'fallback') {
        setHint('Demo mode: Camera not required for simulation.');
      }
    } finally {
      setCameraLoading(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      console.log('📷 Stopping camera...');
      streamRef.current.getTracks().forEach(track => {
        track.stop();
      });
      streamRef.current = null;
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    
    setCameraReady(false);
  };

  const handleScanClick = async () => {
    if (!cameraReady && serviceStatus !== 'fallback') {
      setCameraError('Camera not ready. Please wait for camera initialization.');
      return;
    }

    try {
      const newScanCount = scanCount + 1;
      setScanCount(newScanCount);
      
      // Reset hint
      setHint('');
      
      console.log(`📸 Face scan attempt #${newScanCount}`);
      
      // If in fallback mode, simulate without video
      if (serviceStatus === 'fallback') {
        console.log('🎭 Using fallback face simulation');
        // Create a mock video element for simulation
        const mockVideo = document.createElement('video');
        await onFaceScan(mockVideo);
        return;
      }

      if (videoRef.current) {
        // Validate video is ready
        await faceRecognitionService.validateVideoForDetection(videoRef.current);
        await onFaceScan(videoRef.current);
      } else {
        throw new Error('Video element not available');
      }
    } catch (error) {
      console.error('❌ Scan failed:', error);
      
      // Provide helpful hints based on error
      if (error.message?.includes('face detected') || error.message?.includes('No face')) {
        setHint('No face detected. Please make sure your face is clearly visible in the frame.');
      } else if (error.message?.includes('multiple faces')) {
        setHint('Multiple faces detected. Please ensure only one person is in frame.');
      } else if (error.message?.includes('poor lighting')) {
        setHint('Lighting is too dim. Please move to a well-lit area.');
      } else if (error.message?.includes('blurry')) {
        setHint('Image is blurry. Please hold still for a clear capture.');
      } else {
        setHint('Scan failed. Please try again.');
      }
      
      // Re-throw the error so parent component can handle it
      throw error;
    }
  };

  const handleRetryCamera = async () => {
    stopCamera();
    await initializeCamera();
  };

  const getStatusMessage = () => {
    switch (status) {
      case 'scanning':
      case 'registering':
        return '🔍 Scanning face... Please stay still.';
      case 'verifying':
        return '✅ Face detected. Verifying identity...';
      case 'saving':
        return '💾 Saving face data...';
      case 'success':
        return mode === 'registration' 
          ? '✅ Face registered successfully!' 
          : '✅ Identity verified! Login successful.';
      case 'error':
        return mode === 'registration'
          ? '❌ Face registration failed. Please try again.'
          : '❌ Face verification failed. Please try again.';
      case 'registered':
        return '✅ Face registration complete!';
      default:
        if (serviceStatus === 'fallback') {
          return '🔄 Demo Mode: Click "Scan Face" to simulate face recognition';
        } else if (!cameraReady && !cameraError) {
          return '📷 Initializing camera...';
        } else {
          return mode === 'registration'
            ? '📸 Position your face in the frame to register'
            : '📸 Position your face in the frame to login';
        }
    }
  };

  const getModalTitle = () => {
    if (mode === 'registration') {
      return '👤 Register Your Face';
    }
    return '👤 Face Recognition Login';
  };

  const getActionButtonText = () => {
    if (status === 'scanning' || status === 'verifying' || status === 'saving') {
      return 'Processing...';
    }
    
    if (serviceStatus === 'fallback') {
      return mode === 'registration' ? '🎭 Simulate Registration' : '🎭 Simulate Face Scan';
    }
    
    return mode === 'registration' ? '📸 Register Face' : '📸 Scan Face';
  };

  const isActionDisabled = () => {
    return (
      !isOpen ||
      status === 'scanning' || 
      status === 'verifying' || 
      status === 'saving' ||
      (!cameraReady && serviceStatus !== 'fallback') ||
      cameraLoading
    );
  };

  if (!isOpen) return null;

  return (
    <div className="face-scan-modal-overlay">
      <div className="face-scan-modal">
        <div className="modal-header">
          <h3>{getModalTitle()}</h3>
          <button 
            className="close-btn" 
            onClick={onClose}
            disabled={status === 'scanning' || status === 'verifying' || status === 'saving'}
          >
            ×
          </button>
        </div>

        <div className="modal-body">
          <p className="user-email">
            {mode === 'registration' ? 'Registering:' : 'Verifying:'} 
            <strong> {userEmail}</strong>
          </p>
          
          {serviceStatus === 'fallback' && (
            <div className="demo-notice">
              <span role="img" aria-label="demo">🚧</span> 
              <strong>Demo Mode:</strong> Using mock face recognition. 
              No camera required for testing.
            </div>
          )}
          
          {/* Camera Feed */}
          <div className="camera-feed-container">
            {cameraError ? (
              <div className="camera-error">
                <div className="error-icon">❌</div>
                <p className="error-message">{cameraError}</p>
                {serviceStatus !== 'fallback' && (
                  <button 
                    onClick={handleRetryCamera} 
                    className="btn btn-secondary"
                    disabled={cameraLoading}
                  >
                    {cameraLoading ? 'Retrying...' : 'Retry Camera'}
                  </button>
                )}
              </div>
            ) : cameraLoading ? (
              <div className="camera-loading">
                <LoadingSpinner size="medium" />
                <p>Initializing camera...</p>
              </div>
            ) : (
              <div className="camera-feed-wrapper">
                <video
                  ref={videoRef}
                  className="camera-video"
                  autoPlay
                  playsInline
                  muted
                />
                
                {/* Face Guide Overlay */}
                {cameraReady && !status && serviceStatus !== 'fallback' && (
                  <div className="face-guide-overlay">
                    <div className="face-outline"></div>
                    <div className="guide-text">
                      Position face within circle
                    </div>
                  </div>
                )}
                
                {/* Status Overlay */}
                {(status === 'scanning' || status === 'verifying' || status === 'saving') && (
                  <div className="scanning-overlay">
                    <LoadingSpinner size="large" />
                    <p>Processing face scan...</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Status Message */}
          <div className={`status-message ${status}`}>
            <div className="status-content">
              {getStatusMessage()}
            </div>
          </div>

          {/* Hint Message */}
          {hint && !status && (
            <div className="hint-message">
              💡 {hint}
            </div>
          )}

          {/* Scan Progress */}
          {scanCount > 0 && !status && (
            <div className="scan-progress">
              <small>Scan attempts: {scanCount}</small>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button
            className="btn btn-secondary"
            onClick={onClose}
            disabled={status === 'scanning' || status === 'verifying' || status === 'saving'}
          >
            Cancel
          </button>
          <button
            className={`btn btn-primary ${isActionDisabled() ? 'disabled' : ''}`}
            onClick={handleScanClick}
            disabled={isActionDisabled()}
          >
            {status === 'scanning' || status === 'verifying' || status === 'saving' ? (
              <>
                <LoadingSpinner size="small" />
                Processing...
              </>
            ) : (
              getActionButtonText()
            )}
          </button>
        </div>

        {/* Tips Section */}
        <div className="scan-tips">
          <h4>💡 Tips for better face recognition:</h4>
          <ul>
            <li>Ensure good, even lighting (avoid backlight)</li>
            <li>Face the camera directly at eye level</li>
            <li>Remove sunglasses, hats, or face coverings</li>
            <li>Keep a neutral expression with eyes open</li>
            <li>Hold still during scanning</li>
            {serviceStatus === 'fallback' && (
              <li><strong>Demo:</strong> No camera needed. Click button to simulate.</li>
            )}
          </ul>
          
          <div className="service-status">
            <small>
              Service: 
              <span className={`status-badge ${serviceStatus}`}>
                {serviceStatus === 'ready' ? '✅ Ready' : 
                 serviceStatus === 'fallback' ? '🚧 Demo Mode' : 
                 '⏳ Loading'}
              </span>
            </small>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FaceScanModal;