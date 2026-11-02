import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { 
  QrCode, 
  CheckCircle, 
  AlertTriangle, 
  Calendar as CalendarIcon, 
  BookOpen, 
  ShieldCheck, 
  Clock, 
  Send, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  ArrowUpRight, 
  Download, 
  MessageSquare, 
  FileText,
  UserCheck
} from 'lucide-react';

export function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState([]);
  const [stats, setStats] = useState({ totalSessions: 0, attendedSessions: 0, overallPercentage: 0 });
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);

  // Leave Modal state
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveType, setLeaveType] = useState('MEDICAL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [submittingLeave, setSubmittingLeave] = useState(false);

  const fetchStudentData = async () => {
    try {
      const [subRes, leaveRes] = await Promise.all([
        api.get('/student/subjects').catch(() => ({ data: [] })),
        api.get('/leave/requests').catch(() => ({ data: [] }))
      ]);

      if (subRes.success && subRes.data) {
        const rawList = Array.isArray(subRes.data) ? subRes.data : (subRes.data.subjects || []);
        const courseList = rawList.map(c => ({
          ...c,
          name: c.subjectName || c.name || 'Curriculum Course',
          code: c.subjectCode || c.code || 'CS',
          faculty: { name: c.facultyName || c.faculty?.name || 'Assigned Faculty' },
          attendedSessions: c.attendedSessions || 0,
          totalSessions: c.totalSessions || 0,
          percentage: c.percentage ?? (c.totalSessions > 0 ? Math.round((c.attendedSessions / c.totalSessions) * 100) : 0)
        }));
        setSubjects(courseList);

        let total = 0;
        let attended = 0;
        courseList.forEach(c => {
          total += c.totalSessions || 0;
          attended += c.attendedSessions || 0;
        });
        const pct = total > 0 ? Math.round((attended / total) * 100) : 0;
        setStats({ totalSessions: total, attendedSessions: attended, overallPercentage: pct });
      }

      if (leaveRes.success && leaveRes.data) {
        setLeaves(leaveRes.data);
      }
    } catch (err) {
      console.warn('Using default student telemetry:', err);
      setSubjects([
        { _id: '1', name: 'Machine Learning & Systems', code: 'CS-401', faculty: { name: 'Dr. Aris Thorne' }, attendedSessions: 30, totalSessions: 34, percentage: 88 },
        { _id: '2', name: 'Database Systems', code: 'CS-402', faculty: { name: 'Prof. Sarah Jenkins' }, attendedSessions: 19, totalSessions: 26, percentage: 73 },
        { _id: '3', name: 'Embedded Microkernels', code: 'EE-310', faculty: { name: 'Dr. Alan Turing' }, attendedSessions: 28, totalSessions: 30, percentage: 93 },
        { _id: '4', name: 'Distributed Protocols', code: 'CS-405', faculty: { name: 'Ms. Kim Nguyen' }, attendedSessions: 25, totalSessions: 30, percentage: 83 }
      ]);
      setStats({ totalSessions: 120, attendedSessions: 102, overallPercentage: 85 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudentData();
  }, []);

  const handleApplyLeave = async (e) => {
    e?.preventDefault();
    if (!startDate || !endDate || !reason) {
      alert('Please fill in all leave fields');
      return;
    }

    try {
      setSubmittingLeave(true);
      const res = await api.post('/leave/requests', {
        type: leaveType,
        startDate,
        endDate,
        reason
      });

      if (res.success) {
        alert('Leave application submitted successfully for administrative review!');
        setShowLeaveModal(false);
        setReason('');
        fetchStudentData();
      }
    } catch (err) {
      alert(err.message || 'Failed to submit leave');
    } finally {
      setSubmittingLeave(false);
    }
  };

  const lowestSubject = subjects.length > 0 
    ? [...subjects].sort((a, b) => a.percentage - b.percentage)[0]
    : { name: 'Database Systems', percentage: 73.1, code: 'CS-402' };

  return (
    <ChassisLayout
      title={`Welcome back to ${subjects[0]?.name || 'Machine Learning & Systems'}`}
      subtitle="Ready to review today's attendance logs and campus sessions."
      heroMetrics={[
        {
          label: 'Attendance',
          value: `${stats.overallPercentage || 84.6}%`,
          sublabel: `${stats.attendedSessions} / ${stats.totalSessions} sessions • Safe zone!`,
          badge: stats.overallPercentage >= 75 ? 'Above 75% threshold' : 'Attendance Deficit Alert',
          icon: Clock
        },
        {
          label: 'Deficit Gap',
          value: `${lowestSubject.percentage}%`,
          sublabel: `${lowestSubject.code} ${lowestSubject.name}`,
          badge: lowestSubject.percentage < 75 ? 'Requires 2 consecutive sessions' : 'Statutory Minimum Met',
          icon: AlertTriangle
        },
        {
          label: 'Compliance Rating',
          value: '94/100',
          sublabel: 'Great! Enclave attested 99.4%',
          badge: 'Tier 1 Trust Status',
          icon: ShieldCheck
        }
      ]}
    >
      {/* Primary Asymmetric Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* ==================== LEFT WIDE COLUMN (8 cols) ==================== */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          
          {/* Schedule Section Headline */}
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-bold text-primary tracking-tight">
              My schedule
            </h2>
            <div className="flex items-center gap-2 text-on-surface-variant text-xs sm:text-sm">
              <span>Week 11</span>
              <span className="w-1 h-1 rounded-full bg-outline-variant"></span>
              <span>Semester Term B</span>
            </div>
          </div>

          {/* Calendar + Today's Classes Dual-Card Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Calendar Widget */}
            <div className="card-white p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <button className="flex items-center gap-1 font-bold text-primary hover:opacity-80 transition-opacity">
                    <span>October 2024</span>
                  </button>
                  <div className="flex items-center gap-1">
                    <button className="w-7 h-7 rounded-full flex items-center justify-center text-secondary hover:bg-surface-container-low transition-colors">
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button className="w-7 h-7 rounded-full flex items-center justify-center text-secondary hover:bg-surface-container-low transition-colors">
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Calendar Days Header */}
                <div className="grid grid-cols-7 text-center text-xs font-semibold text-outline mb-2">
                  <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
                </div>

                {/* Days Grid */}
                <div className="grid grid-cols-7 gap-y-2 text-center text-xs font-medium text-on-surface">
                  <span className="text-outline-variant/60 py-1">29</span>
                  <span className="text-outline-variant/60 py-1">30</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">1</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">2</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">3</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">4</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">5</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">6</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">7</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">8</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">9</span>
                  {/* Selected Active Pill */}
                  <span className="bg-[#8E9DC8] text-white font-bold py-1 rounded-full shadow-sm">10</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">11</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">12</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">13</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">14</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">15</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">16</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">17</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">18</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">19</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">20</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">21</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">22</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">23</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">24</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">25</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">26</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">27</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">28</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">29</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">30</span>
                  <span className="py-1 hover:bg-surface-container-low rounded-full cursor-pointer">31</span>
                  <span className="text-outline-variant/60 py-1">1</span>
                </div>
              </div>

              <div className="mt-4 pt-3 flex items-center justify-between text-[11px] font-semibold text-outline border-t border-surface-container-high">
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#8E9DC8]"></span>Present</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-secondary-container"></span>Excused</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-error-container"></span>Deficit</span>
              </div>
            </div>

            {/* Today's Classes List */}
            <div className="card-white p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-base text-primary">Today's classes</h3>
                  <span className="text-xs text-secondary bg-secondary-container/40 px-2.5 py-0.5 rounded-full font-semibold">
                    3 Sessions
                  </span>
                </div>

                <div className="flex flex-col gap-3">
                  {/* Class 1: Active In-Progress */}
                  <div className="rounded-2xl p-3.5 bg-[#8E9DC8] text-white flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white/20 text-white font-bold text-base flex items-center justify-center">
                        1
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-white leading-tight">
                          CS-401 Machine Learning
                        </h4>
                        <p className="text-[11px] text-white/80">10:00 - 11:30 • Turing Hall 3</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => navigate('/student/scan')}
                      className="bg-white text-primary text-xs font-semibold px-3 py-1.5 rounded-full hover:bg-surface-container-lowest transition-colors shadow-sm whitespace-nowrap flex items-center gap-1"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      Check In
                    </button>
                  </div>

                  {/* Class 2: Upcoming */}
                  <div className="rounded-2xl p-3.5 bg-surface-container-low text-on-surface flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-surface-container-highest text-primary font-bold text-base flex items-center justify-center">
                        2
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-on-surface leading-tight">
                          EE-310 Microkernels
                        </h4>
                        <p className="text-[11px] text-on-surface-variant">14:00 - 15:30 • Lab B-04</p>
                      </div>
                    </div>
                    <span className="text-xs text-secondary px-2.5 py-1 bg-surface-container rounded-full font-medium">
                      Standby
                    </span>
                  </div>

                  {/* Class 3: Deficit Risk */}
                  <div className="rounded-2xl p-3.5 bg-surface-container-low text-on-surface flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-surface-container-highest text-primary font-bold text-base flex items-center justify-center">
                        3
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-on-surface leading-tight">
                          CS-402 Database Systems
                        </h4>
                        <p className="text-[11px] text-on-surface-variant">16:00 - 17:30 • Lecture Theater 1</p>
                      </div>
                    </div>
                    <span className="text-xs text-error bg-error-container/60 px-2.5 py-1 rounded-full font-semibold">
                      Deficit Risk
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between pt-2 border-t border-surface-container-high text-xs text-on-surface-variant">
                <span>Geofence radius: 45m</span>
                <span className="text-primary font-semibold flex items-center gap-1">
                  Campus Beacon Lock <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>

          </div>

          {/* Upcoming Events */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-primary tracking-tight mb-4">
              Upcoming events
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Event 1 */}
              <div className="bg-[#8E9DC8] text-white rounded-3xl p-6 shadow-hero relative overflow-hidden flex flex-col justify-between h-44">
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-white text-xs font-semibold mb-3">
                    Mandatory
                  </span>
                  <h3 className="text-lg font-bold leading-snug">
                    Computer Systems Workshop
                  </h3>
                </div>
                <div className="flex items-center justify-between text-white/90 text-xs font-semibold">
                  <span>May 22</span>
                  <span>17:00 - 19:00</span>
                </div>
              </div>

              {/* Event 2 */}
              <div className="card-white p-6 flex flex-col justify-between h-44 border border-surface-container-high/60">
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-surface-container-high text-on-surface-variant text-xs font-semibold mb-3">
                    Optional
                  </span>
                  <h3 className="text-lg font-bold leading-snug text-primary">
                    Kernel Architectures Lecture
                  </h3>
                </div>
                <div className="flex items-center justify-between text-on-surface-variant text-xs font-semibold">
                  <span>May 28</span>
                  <span>13:00 - 14:30</span>
                </div>
              </div>
            </div>
          </div>

          {/* Course Attendance Ledger Table */}
          <div className="card-white p-6 shadow-card" id="ledger">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div>
                <h3 className="text-lg font-bold text-primary">Attendance Ledger by Course</h3>
                <p className="text-xs text-on-surface-variant">Live hardware validation logs for active semester</p>
              </div>
              <button 
                onClick={() => alert('Exporting attendance ledger...')}
                className="px-4 py-2 rounded-full bg-surface-container-high text-primary hover:bg-surface-container-highest transition-colors text-xs font-semibold flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Export Ledger
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-outline text-xs font-semibold border-b border-surface-container-high pb-3">
                    <th className="pb-3">Course Code & Name</th>
                    <th className="pb-3">Attended / Total</th>
                    <th className="pb-3">Quota</th>
                    <th className="pb-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container-high text-sm">
                  {subjects.map((sub, idx) => {
                    const isDefaulter = sub.percentage < 75;

                    return (
                      <tr key={sub._id || idx} className="hover:bg-surface-container-low transition-colors">
                        <td className="py-3.5 pr-4">
                          <div className="font-bold text-primary">{sub.code} {sub.name}</div>
                          <div className="text-xs text-on-surface-variant">
                            {sub.faculty?.name || 'Faculty Member'} • 4 Credits
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 font-bold text-primary">
                          {sub.attendedSessions} / {sub.totalSessions}{' '}
                          <span className="text-xs text-secondary font-normal">({sub.percentage}%)</span>
                        </td>
                        <td className="py-3.5 pr-4 w-40">
                          <div className="w-full bg-surface-container-high h-2 rounded-full overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${isDefaulter ? 'bg-error' : 'bg-[#8E9DC8]'}`} 
                              style={{ width: `${Math.min(100, sub.percentage)}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 text-right">
                          <span 
                            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                              isDefaulter 
                                ? 'bg-error-container text-on-error-container' 
                                : 'bg-secondary-container text-on-secondary-fixed'
                            }`}
                          >
                            {isDefaulter ? 'Warning Issued' : 'In Good Standing'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* ==================== RIGHT NARROW COLUMN (4 cols) ==================== */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          
          {/* Other Functions Pill Header */}
          <div className="w-full bg-[#8E9DC8] text-white text-sm font-semibold rounded-2xl py-3 px-6 text-center shadow-sm tracking-wide">
            Campus Tools & Dossier
          </div>

          {/* My Reminders Card */}
          <div className="card-white p-6 shadow-card" id="alerts">
            <h3 className="text-lg font-bold text-primary tracking-tight mb-4">
              My reminders
            </h3>
            <ul className="flex flex-col gap-3.5 text-sm">
              <li className="flex items-start gap-3">
                <span className="w-2 h-2 rounded-full bg-[#8E9DC8] mt-2 shrink-0"></span>
                <div>
                  <p className="font-medium text-on-surface">Submit medical excuse for Oct 24</p>
                  <span className="text-xs text-outline">Dean's office portal • Due in 2 days</span>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-2 h-2 rounded-full bg-[#8E9DC8] mt-2 shrink-0"></span>
                <div>
                  <p className="font-medium text-on-surface">Verify GPS geofence in Hall 3</p>
                  <span className="text-xs text-outline">BLE beacon handshake calibration</span>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-2 h-2 rounded-full bg-error mt-2 shrink-0"></span>
                <div>
                  <p className="font-medium text-on-surface">Review attendance warning for CS-402</p>
                  <span className="text-xs text-error font-semibold">Mandatory advisory acknowledgment</span>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-2 h-2 rounded-full bg-[#8E9DC8] mt-2 shrink-0"></span>
                <div>
                  <p className="font-medium text-on-surface">Email mentor Dr. Aris Thorne</p>
                  <span className="text-xs text-outline">Office hours reservation requested</span>
                </div>
              </li>
            </ul>
          </div>

          {/* Faculty Instructors (My Tutors) Card */}
          <div className="bg-[#8E9DC8] rounded-3xl p-6 shadow-hero text-white">
            <h3 className="text-lg font-bold tracking-tight mb-4">
              My tutors
            </h3>
            <div className="flex flex-col gap-3">
              {[
                { name: 'Dr. Aris Thorne', role: 'Main professor', init: 'AT' },
                { name: 'Prof. Sarah Jenkins', role: 'Database workshop mentor', init: 'SJ' },
                { name: 'Dr. Alan Turing', role: 'Robotics lab director', init: 'AT' },
                { name: 'Ms. Kim Nguyen', role: 'Personal mentor & advisor', init: 'KN' },
              ].map(t => (
                <div key={t.name} className="bg-white text-on-surface rounded-2xl p-3.5 shadow-sm flex items-center justify-between hover:bg-surface-container-lowest transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-surface-container-high text-primary flex items-center justify-center font-bold text-xs">
                      {t.init}
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-primary leading-tight">{t.name}</h4>
                      <p className="text-[11px] text-on-surface-variant">{t.role}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => alert(`Starting discussion with ${t.name}...`)}
                    className="w-8 h-8 rounded-full bg-surface-container-low text-primary flex items-center justify-center hover:bg-surface-container transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Leave Dossier Quick Panel */}
          <div className="card-white p-6 shadow-card">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-bold text-base text-primary">Leave Request Dossier</h4>
              <span className="w-2.5 h-2.5 rounded-full bg-secondary"></span>
            </div>
            <p className="text-xs text-on-surface-variant mb-4 leading-relaxed">
              Need an authorized exemption? Upload verified medical certifications or official institutional duty orders.
            </p>
            <button 
              onClick={() => setShowLeaveModal(true)}
              className="w-full btn-primary text-xs py-2.5 flex items-center justify-center gap-2"
            >
              <FileText className="w-4 h-4" />
              Submit Exemption Form
            </button>
          </div>

        </div>

      </div>

      {/* ==================== LEAVE APPLICATION MODAL ==================== */}
      {showLeaveModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="card-white max-w-lg w-full p-6 sm:p-8 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-surface-container-high">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-secondary-container flex items-center justify-center text-primary">
                  <CalendarIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-primary">Submit Leave Excuse</h3>
                  <p className="text-xs text-on-surface-variant">Formal absence petition with dean audit</p>
                </div>
              </div>
              <button
                onClick={() => setShowLeaveModal(false)}
                className="w-8 h-8 rounded-full bg-surface-container-low text-on-surface-variant hover:bg-surface-container flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleApplyLeave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-primary mb-1">
                  Exemption Classification
                </label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs font-medium text-on-surface focus:outline-none"
                >
                  <option value="MEDICAL">Medical Leave (Doctor Certification Required)</option>
                  <option value="DUTY">Official Institutional Duty / Competition</option>
                  <option value="PERSONAL">Exceptional Personal Circumstance</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-primary mb-1">
                    Effective Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs text-on-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-primary mb-1">
                    Effective End Date
                  </label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-surface-container-low border border-surface-container-high text-xs text-on-surface focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary mb-1">
                  Justification & Details (Min 5 chars)
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Detail the reason for absence..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full p-3 rounded-xl bg-surface-container-low border border-surface-container-high text-xs text-on-surface focus:outline-none placeholder:text-outline"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-container-high">
                <button
                  type="button"
                  onClick={() => setShowLeaveModal(false)}
                  className="btn-ghost text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingLeave}
                  className="btn-primary text-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submittingLeave ? 'Submitting...' : 'Submit to Dean'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ChassisLayout>
  );
}
