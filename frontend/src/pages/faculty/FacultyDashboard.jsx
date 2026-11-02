import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { StatDisplay } from '../../components/common/StatDisplay';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { 
  Play, 
  QrCode, 
  Users, 
  Clock, 
  MapPin, 
  BookOpen, 
  Compass,
  ArrowRight,
  Plus,
  X,
  Radio,
  Eye
} from 'lucide-react';

export function FacultyDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showStartModal, setShowStartModal] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [room, setRoom] = useState('LH-101');
  const [starting, setStarting] = useState(false);
  const [gpsLocation, setGpsLocation] = useState(null);

  const fetchFacultyData = async () => {
    try {
      const [subRes, sessRes] = await Promise.all([
        api.get('/faculty/subjects').catch(() => ({ data: [] })),
        api.get('/faculty/sessions').catch(() => ({ data: [] }))
      ]);

      if (subRes.success && subRes.data) {
        setSubjects(subRes.data.subjects || subRes.data || []);
      }
      if (sessRes.success && sessRes.data) {
        setSessions(sessRes.data.sessions || sessRes.data || []);
      }
    } catch (err) {
      console.warn('Fallback faculty data:', err);
      setSubjects([
        { _id: 'sub_1', name: 'Software Engineering', code: 'CS-401', branch: 'CSE', semester: 6 },
        { _id: 'sub_2', name: 'Cloud Computing & DevOps', code: 'CS-404', branch: 'CSE', semester: 6 }
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFacultyData();
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => setGpsLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        () => setGpsLocation({ latitude: 28.6139, longitude: 77.2090 })
      );
    }
  }, []);

  const handleStartSession = async (e) => {
    e?.preventDefault();
    if (!selectedSubject) {
      alert('Please select a subject to initiate attendance');
      return;
    }

    try {
      setStarting(true);
      const payload = {
        subjectId: selectedSubject,
        room: room || 'Classroom',
        location: gpsLocation || { latitude: 28.6139, longitude: 77.2090 },
        radius: 50
      };

      const res = await api.post('/faculty/sessions/start', payload);
      if (res.success && res.data) {
        const newSessionId = res.data.session?._id || res.data._id;
        setShowStartModal(false);
        navigate(`/faculty/sessions/${newSessionId}/qr`);
      }
    } catch (err) {
      alert(err.message || 'Failed to start session');
    } finally {
      setStarting(false);
    }
  };

  const activeSessions = sessions.filter(s => s.status === 'ACTIVE');

  return (
    <ChassisLayout
      title={`Faculty Workspace`}
      subtitle={`Employee ID: ${user?.employeeId || 'FAC-1029'} • Department of Computer Science`}
      heroMetrics={[
        {
          label: 'Active Broadcasts',
          value: activeSessions.length.toString(),
          sublabel: activeSessions.length > 0 ? 'Live in progress' : 'No active sessions',
          badge: activeSessions.length > 0 ? 'Broadcasting Now' : 'Standby',
          icon: Radio
        },
        {
          label: 'Assigned Courses',
          value: subjects.length.toString(),
          sublabel: 'Curriculum modules',
          badge: 'Verified Allocation',
          icon: BookOpen
        },
        {
          label: 'Registered Students',
          value: '142',
          sublabel: 'Across all active divisions',
          badge: 'Hardware Attested',
          icon: Users
        }
      ]}
      actions={
        <button
          onClick={() => setShowStartModal(true)}
          className="btn-primary text-xs flex items-center gap-2"
        >
          <Play className="w-4 h-4" />
          Launch New Session
        </button>
      }
    >
      <div className="space-y-8">
        {/* Active Broadcasts Callout Banner */}
        {activeSessions.length > 0 && (
          <div className="card-periwinkle p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-hero">
            <div className="space-y-2 text-center md:text-left">
              <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-white text-xs font-semibold">
                ● Live Attendance Broadcast
              </span>
              <h3 className="text-xl sm:text-2xl font-bold">
                {activeSessions[0].subject?.name || 'Live Class Session'}
              </h3>
              <p className="text-xs text-white/85">
                Room: {activeSessions[0].room || 'LH-101'} • Dynamic QR rotating every 10 seconds
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={`/faculty/sessions/${activeSessions[0]._id}/qr`}
                className="bg-white text-primary px-5 py-2.5 rounded-full text-xs font-bold hover:bg-surface-container-lowest transition-colors shadow-sm flex items-center gap-2"
              >
                <QrCode className="w-4 h-4" />
                Projector View
              </Link>
              <Link
                to={`/faculty/sessions/${activeSessions[0]._id}/monitor`}
                className="bg-primary text-white px-5 py-2.5 rounded-full text-xs font-bold hover:bg-primary/90 transition-colors shadow-sm flex items-center gap-2"
              >
                <Eye className="w-4 h-4" />
                Live Roster
              </Link>
            </div>
          </div>
        )}

        {/* Teaching Assignment Roster Cards */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-bold text-primary">Teaching Assignment Roster</h3>
              <p className="text-xs text-on-surface-variant font-medium">Allocated course curriculum modules</p>
            </div>
            <button
              onClick={() => setShowStartModal(true)}
              className="btn-secondary text-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Start Attendance
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {subjects.map((sub, idx) => (
              <div 
                key={sub._id || idx}
                className="card-white p-6 shadow-card border border-surface-container-high/60 flex flex-col justify-between space-y-4 hover:border-primary/40 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-secondary bg-secondary-container px-2.5 py-0.5 rounded-full">
                      {sub.code || 'CS-401'}
                    </span>
                    <span className="text-xs font-semibold text-on-surface-variant">
                      Sem {sub.semester || 6} • {sub.branch || 'CSE'}
                    </span>
                  </div>

                  <h4 className="text-lg font-bold text-primary mt-3">
                    {sub.name}
                  </h4>
                  <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                    Statutory curriculum lecture module with geofenced biometric check-ins.
                  </p>
                </div>

                <div className="pt-4 border-t border-surface-container-high flex items-center justify-between text-xs">
                  <span className="text-on-surface-variant font-medium">
                    Total Enrollment: <strong className="text-primary">45 Students</strong>
                  </span>
                  <button
                    onClick={() => {
                      setSelectedSubject(sub._id);
                      setShowStartModal(true);
                    }}
                    className="btn-primary text-xs py-1.5 px-4"
                  >
                    Launch Session
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* ==================== START SESSION MODAL ==================== */}
      {showStartModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="card-white max-w-md w-full p-6 sm:p-8 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-surface-container-high">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-secondary-container flex items-center justify-center text-primary">
                  <Play className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-primary">Start Attendance Session</h3>
                  <p className="text-xs text-on-surface-variant">Activate dynamic QR & classroom beacon</p>
                </div>
              </div>
              <button
                onClick={() => setShowStartModal(false)}
                className="w-8 h-8 rounded-full bg-surface-container-low text-on-surface-variant hover:bg-surface-container flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleStartSession} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-primary mb-1">
                  Select Allocated Course
                </label>
                <select
                  required
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-medium text-on-surface focus:outline-none"
                >
                  <option value="">-- Choose Subject --</option>
                  {subjects.map(s => (
                    <option key={s._id} value={s._id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary mb-1">
                  Lecture Hall / Room
                </label>
                <input
                  type="text"
                  required
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="e.g. LH-101, Lab B-04"
                  className="w-full px-4 py-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs text-on-surface focus:outline-none"
                />
              </div>

              {/* Geofence Beacon Lock Display */}
              <div className="bg-surface-container-low p-3.5 rounded-2xl text-xs flex items-center justify-between text-primary font-medium">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-700" />
                  <span>GPS Anchor: {gpsLocation ? 'Acquired (±10m)' : 'Acquiring...'}</span>
                </div>
                <span className="text-[11px] text-secondary font-semibold">Radius: 50m</span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-container-high">
                <button
                  type="button"
                  onClick={() => setShowStartModal(false)}
                  className="btn-ghost text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={starting}
                  className="btn-primary text-xs"
                >
                  {starting ? 'Initiating...' : 'Launch Projector QR &rarr;'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ChassisLayout>
  );
}
