import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { FaceCapture } from '../../components/student/FaceCapture';
import { api, getOrCreateDeviceFingerprint } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { 
  Camera, 
  MapPin, 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  RotateCw, 
  Scan, 
  ArrowRight,
  Smartphone
} from 'lucide-react';

const LOCATION_REQUIRED_MESSAGE = 'Location is required to mark attendance. Enable location services and browser permission, then retry.';
const QR_READER_ID = 'attendance-qr-reader';

export function AttendanceScanner() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState('SCAN_QR');
  const [tokenInput, setTokenInput] = useState('');
  const [verifiedToken, setVerifiedToken] = useState(null);
  const [sessionMeta, setSessionMeta] = useState(null);
  const [gpsLocation, setGpsLocation] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('Acquiring coordinates...');
  const [gpsError, setGpsError] = useState('');
  const [qrCameraStatus, setQrCameraStatus] = useState('Starting camera...');
  const [qrCameraError, setQrCameraError] = useState('');
  const [qrScannerRetry, setQrScannerRetry] = useState(0);
  const [manualEntryOpen, setManualEntryOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [attendanceResult, setAttendanceResult] = useState(null);
  const [faceCapture, setFaceCapture] = useState(null);

  const qrScannerRef = useRef(null);
  const qrDecodeHandledRef = useRef(false);

  const requestGpsLocation = () => {
    setGpsLocation(null);
    setGpsError('');
    setGpsStatus('Acquiring coordinates...');

    if (!navigator.geolocation) {
      setGpsStatus('GPS unavailable');
      setGpsError('This browser does not support location services. Enable location services in a supported browser to continue.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      pos => {
        setGpsLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy
        });
        setGpsStatus(`Locked (±${Math.round(pos.coords.accuracy)}m)`);
      },
      () => {
        setGpsStatus('Location required');
        setGpsError(LOCATION_REQUIRED_MESSAGE);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const playSound = (type = 'success') => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'success') {
        osc.frequency.setValueAtTime(587.33, ctx.currentTime);
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      } else {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, ctx.currentTime);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      }
    } catch {
      // AudioContext unavailable
    }
  };

  useEffect(() => {
    if (user?.faceRegistered) requestGpsLocation();
  }, [user?.faceRegistered]);

  const stopQrScanner = async (showError = false, scanner = qrScannerRef.current) => {
    if (!scanner) return true;

    let stopped = true;
    try {
      if (scanner.isScanning) {
        await scanner.stop();
      }
    } catch (err) {
      stopped = false;
      console.error('Failed to stop QR camera:', err);
      if (showError) {
        setQrCameraError('Unable to release the QR camera. Close this page and check browser camera permissions.');
      }
    }

    try {
      scanner.clear();
    } catch (err) {
      stopped = false;
      console.error('Failed to clear QR scanner:', err);
      if (showError) {
        setQrCameraError('Unable to clear the QR scanner. Close this page and try again.');
      }
    }

    if (qrScannerRef.current === scanner) {
      qrScannerRef.current = null;
    }
    return stopped;
  };

  const handleVerifyQRToken = async (tokenToVerify) => {
    if (!user?.faceRegistered) {
      setErrorMessage('Register your face before marking attendance.');
      return;
    }

    const rawToken = (tokenToVerify || tokenInput).trim();
    if (!rawToken) {
      setErrorMessage('Scan a valid session QR code or enter its token manually.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage('');
      const cameraStopped = await stopQrScanner(true);
      if (!cameraStopped) {
        throw new Error('The QR camera could not be released. Retry before continuing.');
      }
      const res = await api.post('/student/attendance/verify-qr', { token: rawToken });
      
      if (res.success && res.data) {
        playSound('success');
        setVerifiedToken(rawToken);
        setSessionMeta(res.data.session);
        setFaceCapture(null);
        setStep('FACE_GPS');
      } else {
        throw new Error(res.message || 'Verification rejected');
      }
    } catch (err) {
      playSound('error');
      setErrorMessage(err.message || 'QR challenge verification failed');
      if (step === 'SCAN_QR' && !manualEntryOpen) {
        setQrScannerRetry(retry => retry + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const toggleManualEntry = async () => {
    if (manualEntryOpen) {
      setManualEntryOpen(false);
      return;
    }

    qrDecodeHandledRef.current = true;
    await stopQrScanner(true);
    setManualEntryOpen(true);
    setQrCameraStatus('Manual token entry');
  };

  useEffect(() => {
    if (step !== 'SCAN_QR' || manualEntryOpen || !user?.faceRegistered) return undefined;

    let active = true;
    let scanner = null;
    qrDecodeHandledRef.current = false;
    setQrCameraError('');
    setQrCameraStatus('Requesting camera access...');

    const startScanner = async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (!active) return;

        scanner = new Html5Qrcode(QR_READER_ID, { verbose: false });
        qrScannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          async decodedText => {
            if (!active || qrDecodeHandledRef.current) return;

            qrDecodeHandledRef.current = true;
            setTokenInput(decodedText);
            setQrCameraStatus('QR detected; releasing camera...');
            const cameraStopped = await stopQrScanner(true, scanner);
            if (active && cameraStopped) {
              await handleVerifyQRToken(decodedText);
            }
          },
          () => {}
        );

        if (active) {
          setQrCameraStatus('Camera active — point it at the projected QR code.');
        } else {
          await stopQrScanner(false, scanner);
        }
      } catch (err) {
        if (scanner) {
          await stopQrScanner(false, scanner);
        }
        if (active) {
          setQrCameraStatus('Camera unavailable');
          setQrCameraError(err.message || 'Unable to start the camera. Allow camera access or enter the token manually.');
        }
      }
    };

    startScanner();
    return () => {
      active = false;
      if (scanner) {
        void stopQrScanner(false, scanner);
      }
    };
  }, [step, qrScannerRetry, manualEntryOpen, user?.faceRegistered]);

  const handleCaptureAndPunch = async () => {
    if (!gpsLocation) {
      setErrorMessage(gpsError || LOCATION_REQUIRED_MESSAGE);
      return;
    }
    if (!faceCapture?.descriptor || faceCapture.livenessVerified !== true) {
      setErrorMessage('Complete the live face challenge before confirming attendance.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage('');

      const payload = {
        token: verifiedToken,
        location: gpsLocation,
        faceDescriptor: faceCapture.descriptor,
        livenessVerified: faceCapture.livenessVerified,
        deviceFingerprint: getOrCreateDeviceFingerprint()
      };

      const res = await api.post('/student/attendance/mark', payload);

      if (res.success && res.data) {
        playSound('success');
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
        setAttendanceResult(res.data);
        setStep('SUCCESS');
      } else {
        throw new Error(res.message || 'Attendance recording declined');
      }
    } catch (err) {
      playSound('error');
      setErrorMessage(err.message || 'Biometric attendance mark failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user?.faceRegistered) {
    return (
      <ChassisLayout
        title="Face enrollment required"
        subtitle="Complete face enrollment before scanning a session QR code."
      >
        <div className="mx-auto max-w-xl rounded-2xl border border-surface-container-high bg-white p-6 text-center shadow-card">
          <h2 className="text-xl font-bold text-primary">Enroll your face to continue</h2>
          <p className="mt-2 text-sm text-on-surface-variant">
            Attendance requires a live face challenge and an enrolled face descriptor.
          </p>
          <button
            type="button"
            onClick={() => navigate('/student/face-enroll')}
            className="btn-primary mt-5"
          >
            Start face enrollment
          </button>
        </div>
      </ChassisLayout>
    );
  }

  return (
    <ChassisLayout
      title="Biometric Attendance Scanner"
      subtitle="Dual-phase attendance verification using rotating QR token and selfie biometric confirmation."
    >
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Step Progress Bar */}
        <div className="grid grid-cols-3 gap-3 text-xs font-semibold text-center">
          <div className={`p-3 rounded-2xl transition-all ${step === 'SCAN_QR' ? 'bg-[#8E9DC8] text-white shadow-sm font-bold' : 'bg-surface-container-low text-on-surface-variant'}`}>
            1. QR Token
          </div>
          <div className={`p-3 rounded-2xl transition-all ${step === 'FACE_GPS' ? 'bg-[#8E9DC8] text-white shadow-sm font-bold' : 'bg-surface-container-low text-on-surface-variant'}`}>
            2. Biometrics & GPS
          </div>
          <div className={`p-3 rounded-2xl transition-all ${step === 'SUCCESS' ? 'bg-secondary-container text-on-secondary-fixed shadow-sm font-bold' : 'bg-surface-container-low text-on-surface-variant'}`}>
            3. Verified
          </div>
        </div>

        {/* Global Error Banner */}
        {errorMessage && (
          <div className="p-4 rounded-2xl bg-error-container text-on-error-container text-xs font-semibold flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-error shrink-0 mt-0.5" />
            <div>
              <div className="font-bold uppercase tracking-wider">Verification Declined</div>
              <div className="mt-0.5">{errorMessage}</div>
            </div>
          </div>
        )}

        {/* STEP 1: QR TOKEN CHALLENGE */}
        {step === 'SCAN_QR' && (
          <div className="card-white p-6 sm:p-8 space-y-6 shadow-card border border-surface-container-high/60">
            <div className="flex items-center justify-between pb-3 border-b border-surface-container-high">
              <span className="text-sm font-bold text-primary flex items-center gap-2">
                <Scan className="w-5 h-5 text-secondary" />
                Step 1: Ingest QR Challenge
              </span>
              <span className="text-xs font-semibold text-primary bg-secondary-container px-3 py-1 rounded-full">
                QR reader
              </span>
            </div>

            <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
              Point your rear camera at the dynamic QR code projected in the classroom. Verification starts automatically after a code is detected.
            </p>

            <div className="rounded-2xl border border-surface-container-high bg-surface-container-low p-3">
              <div
                id={QR_READER_ID}
                aria-label="Attendance QR camera reader"
                className="min-h-[280px] w-full overflow-hidden rounded-xl"
              />
            </div>
            <div role="status" aria-live="polite" className="text-xs text-on-surface-variant">
              {qrCameraStatus}
            </div>
            {qrCameraError && (
              <div role="alert" className="rounded-2xl bg-error-container px-4 py-3 text-xs text-on-error-container">
                <p>{qrCameraError}</p>
                <button
                  type="button"
                  onClick={() => setQrScannerRetry(retry => retry + 1)}
                  className="mt-2 inline-flex items-center gap-1.5 font-bold underline"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  Retry camera
                </button>
              </div>
            )}

            <button
              type="button"
              aria-expanded={manualEntryOpen}
              onClick={toggleManualEntry}
              className="text-xs font-semibold text-primary underline underline-offset-2"
            >
              {manualEntryOpen ? 'Hide manual token entry' : 'Enter token manually'}
            </button>

            {manualEntryOpen && (
              <div className="space-y-4">
                <label className="block text-xs font-semibold text-primary">
                  Session token
                  <textarea
                    rows={4}
                    value={tokenInput}
                    onChange={event => setTokenInput(event.target.value)}
                    placeholder="Paste the QR payload token"
                    className="mt-1.5 w-full p-3 rounded-2xl bg-surface-container-low border border-surface-container-high font-mono text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="text-xs text-on-surface-variant flex items-center gap-1.5 font-medium">
                    <Smartphone className="w-4 h-4 text-primary" />
                    <span>Device Trust: {getOrCreateDeviceFingerprint()}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleVerifyQRToken()}
                    disabled={submitting || !tokenInput.trim()}
                    className="btn-primary text-xs flex items-center gap-2 disabled:opacity-50"
                  >
                    {submitting ? 'Verifying token...' : 'Verify token'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: BIOMETRIC SELFIE & GPS CAPTURE */}
        {step === 'FACE_GPS' && (
          <div className="card-white p-6 sm:p-8 space-y-6 shadow-card border border-surface-container-high/60">
            <div className="flex items-center justify-between pb-3 border-b border-surface-container-high">
              <span className="text-sm font-bold text-primary flex items-center gap-2">
                <Camera className="w-5 h-5 text-secondary" />
                Step 2: Selfie Biometrics & Geofence
              </span>
              <span className="text-xs font-semibold text-secondary bg-secondary-container px-3 py-1 rounded-full">
                Phase 2
              </span>
            </div>

            {/* Course Confirmed Badge */}
            <div className="bg-surface-container-low p-3.5 rounded-2xl text-xs flex justify-between items-center text-primary font-medium">
              <span>Course: <strong>{sessionMeta?.subject?.name || 'Class Session'}</strong></span>
              <span>Room: <strong className="text-secondary">{sessionMeta?.room || '50m Radius'}</strong></span>
            </div>

            <FaceCapture onComplete={setFaceCapture} disabled={submitting} />

            {/* GPS Telemetry Pill */}
            <div className="bg-surface-container-low p-4 rounded-2xl text-xs font-semibold text-primary flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-700" />
                <span>Geofence Status: {gpsStatus}</span>
              </div>
              <span className="text-[11px] text-on-surface-variant font-normal">
                {gpsLocation ? `Lat: ${gpsLocation.latitude.toFixed(3)}, Lon: ${gpsLocation.longitude.toFixed(3)}` : 'Polling GPS...'}
              </span>
            </div>
            {gpsError && (
              <div role="alert" className="rounded-2xl bg-error-container px-4 py-3 text-xs text-on-error-container">
                <p>{gpsError}</p>
                <button
                  type="button"
                  onClick={requestGpsLocation}
                  className="mt-2 font-bold underline"
                >
                  Retry location
                </button>
              </div>
            )}

            {/* Submit Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep('SCAN_QR')}
                className="btn-ghost text-xs"
              >
                Back to QR
              </button>

              <button
                type="button"
                onClick={handleCaptureAndPunch}
                disabled={submitting || !gpsLocation || !faceCapture?.descriptor}
                className="btn-primary text-xs flex items-center gap-2 disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                {submitting ? 'Confirming Attendance...' : 'Confirm Attendance Punch'}
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: SUCCESS CONFIRMATION BADGE */}
        {step === 'SUCCESS' && (
          <div className="card-periwinkle p-8 sm:p-12 text-center space-y-6 shadow-hero">
            <div className="w-16 h-16 rounded-full bg-white/20 mx-auto flex items-center justify-center text-white shadow-md">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <span className="inline-block px-3.5 py-1 rounded-full bg-white/20 text-xs font-semibold text-white mb-2">
                Attendance Recorded
              </span>
              <h2 className="text-2xl font-bold text-white">
                Presence Verified Successfully
              </h2>
              <p className="text-xs sm:text-sm text-white/90 mt-1.5 max-w-md mx-auto leading-relaxed">
                Your presence has been immutably recorded with 128-d biometrics, rotating dynamic QR token, and classroom geofence.
              </p>
            </div>

            {/* Receipt Box */}
            <div className="bg-white/15 p-5 rounded-2xl text-left text-xs space-y-2 text-white max-w-md mx-auto border border-white/20">
              <div className="flex justify-between border-b border-white/20 pb-1">
                <span>Receipt Token:</span>
                <strong className="font-mono">{attendanceResult?.id?.slice(-8) || 'RECORDED'}</strong>
              </div>
              <div className="flex justify-between border-b border-white/20 pb-1">
                <span>Timestamp:</span>
                <strong>{new Date().toLocaleTimeString()}</strong>
              </div>
              <div className="flex justify-between">
                <span>Security Triad:</span>
                <strong>Dynamic QR + 128-d Face + GPS (≤50m)</strong>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/student')}
              className="bg-white text-primary px-8 py-3 rounded-full text-xs font-bold hover:bg-surface-container-lowest transition-colors shadow-sm mx-auto"
            >
              Return to Student Dashboard
            </button>
          </div>
        )}
      </div>
    </ChassisLayout>
  );
}
