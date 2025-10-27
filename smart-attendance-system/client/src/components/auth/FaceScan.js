import React, { useState, useRef, useEffect } from 'react';
import faceRecognitionService from '../../services/faceRecognition';
import LoadingSpinner from '../common/LoadingSpinner';
import './FaceScan.css';

const FaceScan = ({ onScanComplete, onScanError, autoStart = false }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [stream, setStream] = useState(null);
  const [error, setError] = useState('');
  const [detectedFace, setDetectedFace] = useState(false);

  useEffect(() => {
    if (autoStart) {
      startCamera();
    }

    return () => {
      stopCamera();
    };
  }, [autoStart]);

  const startCamera = async () => {
    try {
      setLoading(true);
      setError('');

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        },
        audio: false
      });

      setStream(mediaStream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }

      setLoading(false);
      setScanning(true);
      
      // Start face detection after camera is ready
      setTimeout(startFaceDetection, 1000);
    } catch (err) {
      console.error('Camera access error:', err);
      setError(`Camera access denied: ${err.message}`);
      setLoading(false);
      if (onScanError) {
        onScanError(new Error('Camera access denied'));
      }
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setScanning(false);
    setDetectedFace(false);
  };

  const startFaceDetection = async () => {
    if (!videoRef.current || !scanning) return;

    try {
      const detectFace = async () => {
        if (!videoRef.current || videoRef.current.readyState !== 4) return;

        const faceDescriptor = await faceRecognitionService.detectFace(videoRef.current);
        
        if (faceDescriptor) {
          setDetectedFace(true);
          stopCamera();
          
          if (onScanComplete) {
            onScanComplete(faceDescriptor);
          }
        } else {
          setDetectedFace(false);
          // Continue detection
          requestAnimationFrame(detectFace);
        }
      };

      detectFace();
    } catch (err) {
      console.error('Face detection error:', err);
      setError('Face detection failed: ' + err.message);
      if (onScanError) {
        onScanError(err);
      }
    }
  };

  const captureFace = async () => {
    if (!videoRef.current) return;

    try {
      setLoading(true);
      const faceDescriptor = await faceRecognitionService.detectFace(videoRef.current);
      
      if (faceDescriptor) {
        setDetectedFace(true);
        if (onScanComplete) {
          onScanComplete(faceDescriptor);
        }
      } else {
        setError('No face detected. Please ensure your face is clearly visible.');
      }
    } catch (err) {
      setError('Face capture failed: ' + err.message);
      if (onScanError) {
        onScanError(err);
      }
    } finally {
      setLoading(false);
    }
  };

  const retryScan = () => {
    setError('');
    setDetectedFace(false);
    startCamera();
  };

  return (
    <div className="face-scan">
      <div className="camera-container">
        {loading && (
          <div className="camera-loading">
            <LoadingSpinner />
            <p>Initializing camera...</p>
          </div>
        )}

        {error && (
          <div className="camera-error">
            <div className="error-icon">❌</div>
            <p>{error}</p>
            <button onClick={retryScan} className="btn btn-primary">
              Retry
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="camera-video"
            />
            <canvas ref={canvasRef} className="detection-canvas" />
            
            {scanning && !detectedFace && (
              <div className="face-guide">
                <div className="guide-frame"></div>
                <p>Position your face in the frame</p>
              </div>
            )}
          </>
        )}
      </div>

      <div className="scan-controls">
        {!stream && !loading && !error && (
          <button onClick={startCamera} className="btn btn-primary">
            🎥 Start Camera
          </button>
        )}

        {stream && !detectedFace && (
          <button onClick={captureFace} disabled={loading} className="btn btn-primary">
            {loading ? <LoadingSpinner size="small" /> : '📸 Capture Face'}
          </button>
        )}

        {stream && (
          <button onClick={stopCamera} className="btn btn-secondary">
            Stop Camera
          </button>
        )}
      </div>

      <div className="scan-instructions">
        <h4>Instructions:</h4>
        <ul>
          <li>Ensure good lighting on your face</li>
          <li>Remove sunglasses or hats</li>
          <li>Look directly at the camera</li>
          <li>Keep a neutral expression</li>
          <li>Stay still during capture</li>
        </ul>
      </div>
    </div>
  );
};

export default FaceScan;