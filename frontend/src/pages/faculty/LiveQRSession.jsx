import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { api } from '../../services/api';
import { 
  Maximize2, 
  Minimize2, 
  RotateCw, 
  Users, 
  Clock, 
  MapPin, 
  ShieldAlert,
  CheckCircle2,
  Lock,
  ArrowRight,
  Eye
} from 'lucide-react';

export function LiveQRSession() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  
  const [session, setSession] = useState(null);
  const [qrToken, setQrToken] = useState('');
  const [countdown, setCountdown] = useState(10);
  const [attendeeCount, setAttendeeCount] = useState(0);
  const [expectedCount, setExpectedCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const projectorRef = useRef(null);

  const fetchQRChallenge = async () => {
    try {
      const res = await api.get(`/faculty/sessions/${sessionId}/qr`);
      if (res.success && res.data) {
        setQrToken(res.data.token || res.data.qrCode);
        setCountdown(res.data.expiresIn || 10);
      }
    } catch (err) {
      console.error('Failed to rotate QR token:', err);
      setError(err.message || 'Error rotating QR token');
    }
  };

  useEffect(() => {
    let timer;
    let pollInterval;

    const loadSession = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/faculty/sessions/${sessionId}/monitor`);
        if (res.success && res.data) {
          setSession(res.data.session);
          setAttendeeCount(res.data.stats?.presentCount || 0);
          setExpectedCount(res.data.stats?.expectedCount || 0);
        }
        await fetchQRChallenge();
      } catch (err) {
        setError(err.message || 'Session not found');
      } finally {
        setLoading(false);
      }
    };

    loadSession();

    timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchQRChallenge();
          return 10;
        }
        return prev - 1;
      });
    }, 1000);

    pollInterval = setInterval(async () => {
      try {
        const res = await api.get(`/faculty/sessions/${sessionId}/monitor`);
        if (res.success && res.data) {
          setAttendeeCount(res.data.stats?.presentCount || 0);
          setExpectedCount(res.data.stats?.expectedCount || 0);
          if (res.data.session?.status === 'ENDED' || res.data.session?.status === 'FINALIZED') {
            setSession(res.data.session);
          }
        }
      } catch {
        // Silently retry
      }
    }, 3000);

    return () => {
      clearInterval(timer);
      clearInterval(pollInterval);
    };
  }, [sessionId]);

  const toggleFullscreen = () => {
    if (!projectorRef.current) return;
    if (!document.fullscreenElement) {
      projectorRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleEndSession = async () => {
    if (!window.confirm('Terminate active attendance broadcast and lock session?')) return;
    try {
      await api.post(`/faculty/sessions/${sessionId}/end`, {});
      navigate(`/faculty/sessions/${sessionId}/monitor`);
    } catch (err) {
      alert(err.message || 'Failed to end session');
    }
  };

  return (
    <ChassisLayout
      title="Dynamic QR Projector"
      subtitle={`Session: ${session?.subject?.name || 'Classroom Lecture'} • Hall: ${session?.room || 'LH-101'}`}
      actions={
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(`/faculty/sessions/${sessionId}/monitor`)}
            className="btn-secondary text-xs flex items-center gap-1.5"
          >
            <Eye className="w-4 h-4" />
            Live Student Stream
          </button>
          <button
            onClick={toggleFullscreen}
            className="btn-primary text-xs flex items-center gap-1.5"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            {isFullscreen ? 'Exit Fullscreen' : 'Projector Mode'}
          </button>
        </div>
      }
    >
      <div 
        ref={projectorRef} 
        className="card-white p-6 sm:p-10 shadow-card border border-surface-container-high/60 max-w-4xl mx-auto space-y-8 flex flex-col items-center"
      >
        {/* Projector Header Bar */}
        <div className="w-full flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-surface-container-high">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"></span>
            <div>
              <h3 className="font-bold text-lg text-primary">
                {session?.subject?.name || 'Curriculum Course'} ({session?.subject?.code || 'CS-401'})
              </h3>
              <p className="text-xs text-on-surface-variant font-medium">
                Lecture Room: {session?.room || 'Auditorium'} • Bleacon Proximity Active
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-surface-container-low px-4 py-1.5 rounded-full text-xs font-bold text-primary flex items-center gap-2">
              <Users className="w-4 h-4 text-secondary" />
              <span>{attendeeCount} / {expectedCount || 45} Verified</span>
            </div>

            <button
              onClick={handleEndSession}
              className="px-4 py-1.5 rounded-full bg-error-container text-on-error-container text-xs font-bold hover:opacity-90 flex items-center gap-1"
            >
              <Lock className="w-3.5 h-3.5" /> Close Session
            </button>
          </div>
        </div>

        {/* Dynamic Rotational QR Code Box */}
        <div className="relative p-6 sm:p-8 bg-surface-container-lowest rounded-3xl border-2 border-surface-container-high shadow-sm flex flex-col items-center">
          {qrToken ? (
            <div className="p-3 bg-white rounded-2xl shadow-sm">
              <QRCodeSVG
                value={qrToken}
                size={280}
                level="H"
                includeMargin={true}
                imageSettings={{
                  src: "/favicon.ico",
                  x: undefined,
                  y: undefined,
                  height: 36,
                  width: 36,
                  excavate: true,
                }}
              />
            </div>
          ) : (
            <div className="w-72 h-72 flex flex-col items-center justify-center text-xs text-outline font-semibold gap-2">
              <RotateCw className="w-8 h-8 animate-spin text-primary" />
              <span>Generating Rotational Challenge...</span>
            </div>
          )}

          {/* AttendX Watermark Badge */}
          <div className="mt-4 px-3.5 py-1 rounded-full bg-secondary-container text-on-secondary-fixed text-xs font-bold flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-primary" />
            <span>Triad Guard: Dynamic QR + 128-d Face + GPS</span>
          </div>
        </div>

        {/* Rotation Countdown Bar */}
        <div className="w-full max-w-md space-y-2 text-center">
          <div className="flex justify-between items-center text-xs font-semibold text-primary">
            <span>Rotating Cryptographic Challenge</span>
            <span className="font-mono text-secondary">{countdown}s remaining</span>
          </div>
          <div className="w-full bg-surface-container-high h-2.5 rounded-full overflow-hidden">
            <div
              className="bg-[#8E9DC8] h-full transition-all duration-1000 ease-linear rounded-full"
              style={{ width: `${(countdown / 10) * 100}%` }}
            />
          </div>
          <p className="text-[11px] text-on-surface-variant pt-1">
            Token regenerates every 10 seconds. Static screenshots will fail server validation.
          </p>
        </div>
      </div>
    </ChassisLayout>
  );
}
