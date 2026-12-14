import React, { useEffect, useRef, useState } from 'react';
import { Camera, RotateCw } from 'lucide-react';

const MODEL_URL = '/models';
const SAMPLE_COUNT = 5;

function distance(pointA, pointB) {
  return Math.hypot(pointA.x - pointB.x, pointA.y - pointB.y);
}

function eyeAspectRatio(points, start) {
  const eye = points.slice(start, start + 6);
  const horizontal = distance(eye[0], eye[3]);
  if (!horizontal) return 0;
  return (
    distance(eye[1], eye[5]) + distance(eye[2], eye[4])
  ) / (2 * horizontal);
}

function averageDescriptors(descriptors) {
  if (descriptors.length !== SAMPLE_COUNT || descriptors.some(descriptor => descriptor.length !== 128)) {
    throw new Error('Unable to capture five valid face descriptors. Please try again.');
  }

  const averaged = Array.from({ length: 128 }, (_, index) => (
    descriptors.reduce((sum, descriptor) => sum + descriptor[index], 0) / descriptors.length
  ));
  const mean = averaged.reduce((sum, value) => sum + value, 0) / averaged.length;
  const variance = averaged.reduce((sum, value) => sum + (value - mean) ** 2, 0) / averaged.length;
  if (averaged.some(value => !Number.isFinite(value)) || variance < 1e-8) {
    throw new Error('The captured face descriptor is invalid. Adjust your position and try again.');
  }

  return averaged;
}

export function FaceCapture({ onComplete, disabled = false }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const activeRef = useRef(false);
  const busyRef = useRef(false);
  const challengePhaseRef = useRef('WAITING_FOR_OPEN');
  const descriptorsRef = useRef([]);
  const onCompleteRef = useRef(onComplete);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState('Loading face recognition models…');
  const [error, setError] = useState('');
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (disabled) return undefined;

    activeRef.current = true;
    busyRef.current = false;
    challengePhaseRef.current = 'WAITING_FOR_OPEN';
    descriptorsRef.current = [];
    setCompleted(false);
    setError('');
    setStatus('Loading face recognition models…');

    let intervalId;
    let stream;

    const releaseCamera = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) videoRef.current.srcObject = null;
    };

    const start = async () => {
      try {
        const faceapi = await import('@vladmandic/face-api');
        await Promise.all([
          faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
        ]);
        if (!activeRef.current) return;

        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('This browser does not support camera access.');
        }

        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
        });
        if (!activeRef.current) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setStatus('Keep both eyes open and center your face in the frame.');

        const scanFrame = async () => {
          if (!activeRef.current || busyRef.current || !videoRef.current || videoRef.current.readyState < 2) return;
          busyRef.current = true;

          try {
            const detections = await faceapi
              .detectAllFaces(videoRef.current, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.6 }))
              .withFaceLandmarks()
              .withFaceDescriptors();
            if (!activeRef.current) return;

            if (detections.length !== 1) {
              descriptorsRef.current = [];
              challengePhaseRef.current = 'WAITING_FOR_OPEN';
              setStatus(detections.length > 1
                ? 'Only one person may be visible. Reposition and try again.'
                : 'No face detected. Center your face in the frame.');
              return;
            }

            const { landmarks, descriptor } = detections[0];
            const points = landmarks.positions;
            const ear = (eyeAspectRatio(points, 36) + eyeAspectRatio(points, 42)) / 2;

            if (challengePhaseRef.current === 'WAITING_FOR_OPEN') {
              if (ear > 0.23) {
                challengePhaseRef.current = 'WAITING_FOR_BLINK';
                setStatus('Face detected. Blink once to prove liveness.');
              }
              return;
            }

            if (challengePhaseRef.current === 'WAITING_FOR_BLINK') {
              if (ear < 0.18) {
                challengePhaseRef.current = 'WAITING_FOR_REOPEN';
              }
              return;
            }

            if (challengePhaseRef.current === 'WAITING_FOR_REOPEN') {
              if (ear > 0.23) {
                challengePhaseRef.current = 'CAPTURING';
                setStatus(`Blink verified. Capturing face samples (0/${SAMPLE_COUNT})…`);
              }
              return;
            }

            if (challengePhaseRef.current === 'CAPTURING') {
              const sample = Array.from(descriptor);
              if (sample.length !== 128 || sample.some(value => !Number.isFinite(value))) {
                descriptorsRef.current = [];
                challengePhaseRef.current = 'WAITING_FOR_OPEN';
                setStatus('Invalid face sample. Keep your face centered and blink again.');
                return;
              }

              descriptorsRef.current.push(sample);
              const count = descriptorsRef.current.length;
              if (count < SAMPLE_COUNT) {
                setStatus(`Blink verified. Capturing face samples (${count}/${SAMPLE_COUNT})…`);
                return;
              }

              const averagedDescriptor = averageDescriptors(descriptorsRef.current);
              challengePhaseRef.current = 'COMPLETE';
              setCompleted(true);
              setStatus('Live face verified and descriptor captured.');
              releaseCamera();
              onCompleteRef.current?.({
                descriptor: averagedDescriptor,
                livenessVerified: true
              });
            }
          } catch (scanError) {
            if (activeRef.current) {
              setError(scanError.message || 'Face detection failed. Please retry.');
              setStatus('Face detection stopped.');
              activeRef.current = false;
              window.clearInterval(intervalId);
              releaseCamera();
            }
          } finally {
            busyRef.current = false;
          }
        };

        intervalId = window.setInterval(scanFrame, 180);
      } catch (startError) {
        if (activeRef.current) {
          setError(startError.message || 'Unable to start face verification.');
          setStatus('Camera or model initialization failed.');
        }
        releaseCamera();
      }
    };

    start();
    return () => {
      activeRef.current = false;
      window.clearInterval(intervalId);
      releaseCamera();
    };
  }, [attempt, disabled]);

  return (
    <div className="space-y-4">
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-neutral-900">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="h-full w-full object-cover -scale-x-100"
          aria-label="Live face camera"
        />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-3/4 w-2/5 rounded-[50%] border-2 border-dashed border-white/80" />
        </div>
        <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1 text-[11px] font-semibold text-white">
          <Camera className="h-3.5 w-3.5" />
          {completed ? 'Camera released' : 'Live camera'}
        </div>
      </div>

      <p role="status" aria-live="polite" className="text-sm text-on-surface-variant">
        {status}
      </p>

      {error && (
        <div role="alert" className="rounded-xl bg-error-container p-3 text-sm text-on-error-container">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setAttempt(value => value + 1)}
            className="mt-2 inline-flex items-center gap-1.5 font-bold underline"
          >
            <RotateCw className="h-4 w-4" />
            Retry camera and face verification
          </button>
        </div>
      )}
    </div>
  );
}
