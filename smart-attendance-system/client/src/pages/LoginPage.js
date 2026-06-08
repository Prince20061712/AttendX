import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { authService } from '../services/api';

const LoginPage = ({ onLogin, serverStatus }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [activeTab, setActiveTab] = useState('password');
  const [role, setRole] = useState('admin');
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message] = useState(location.state?.message || '');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      setError('Please enter your email and password');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const result = await authService.login({
        email: formData.email,
        password: formData.password
      });

      if (result?.success) {
        if (rememberMe) {
          localStorage.setItem('smart_attendance_remember_me', 'true');
        }
        const user = result.user;
        if (onLogin) onLogin(user);
      }
    } catch (err) {
      const errData = err?.data || err;
      const msg = err?.message || errData?.message || '';
      setError(msg || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-slate-950 min-h-screen flex">
      {/* Left Branding Panel */}
      <div className="hidden lg:flex lg:w-1/2 branding-panel mesh-bg flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute top-[-80px] right-[-80px] w-64 h-64 rounded-full bg-violet-600/10 blur-3xl"></div>
        <div className="absolute bottom-[-60px] left-[-60px] w-80 h-80 rounded-full bg-indigo-600/10 blur-3xl"></div>

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center border border-white/20">
              <span className="material-icons-round text-white text-2xl">how_to_reg</span>
            </div>
            <div>
              <h1 className="text-white text-2xl font-bold tracking-tight">AttendX</h1>
              <p className="text-violet-300 text-xs font-medium">Techno Institute of Engineering</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex-1 flex flex-col justify-center">
          <h2 className="text-white text-3xl font-bold leading-tight mb-3">
            Smart Attendance<br/>for Modern<br/>
            <span style={{ background: 'linear-gradient(135deg, #c4b5fd, #93c5fd)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Institutions
            </span>
          </h2>
          <p className="text-slate-300 text-sm mb-10 leading-relaxed">Streamline attendance tracking with cutting-edge face recognition and QR code technology.</p>

          <div className="space-y-4">
            <div className="feature-item">
              <div className="w-10 h-10 rounded-lg bg-violet-500/20 flex items-center justify-center flex-shrink-0">
                <span className="material-icons-round text-violet-300 text-xl">face</span>
              </div>
              <div>
                <p className="text-white text-sm font-semibold">Face Recognition</p>
                <p className="text-slate-400 text-xs mt-0.5">AI-powered biometric authentication for instant check-in</p>
              </div>
            </div>
            <div className="feature-item">
              <div className="w-10 h-10 rounded-lg bg-indigo-500/20 flex items-center justify-center flex-shrink-0">
                <span className="material-icons-round text-indigo-300 text-xl">qr_code_scanner</span>
              </div>
              <div>
                <p className="text-white text-sm font-semibold">QR Code Attendance</p>
                <p className="text-slate-400 text-xs mt-0.5">Dynamic session QR codes with location-based validation</p>
              </div>
            </div>
            <div className="feature-item">
              <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                <span className="material-icons-round text-blue-300 text-xl">analytics</span>
              </div>
              <div>
                <p className="text-white text-sm font-semibold">Real-time Analytics</p>
                <p className="text-slate-400 text-xs mt-0.5">Live dashboards, reports, and automated alerts</p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex gap-8">
          <div>
            <p className="text-white text-xl font-bold">98.7%</p>
            <p className="text-slate-400 text-xs mt-0.5">Accuracy Rate</p>
          </div>
          <div className="w-px bg-white/10"></div>
          <div>
            <p className="text-white text-xl font-bold">5,000+</p>
            <p className="text-slate-400 text-xs mt-0.5">Students Enrolled</p>
          </div>
          <div className="w-px bg-white/10"></div>
          <div>
            <p className="text-white text-xl font-bold">200+</p>
            <p className="text-slate-400 text-xs mt-0.5">Faculty Members</p>
          </div>
        </div>
      </div>

      {/* Right Login Panel */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 bg-slate-950 relative">
        <div className="w-full max-w-md fade-in">
          
          <div className="lg:hidden flex items-center gap-2 mb-8 justify-center">
            <div className="w-10 h-10 rounded-xl bg-violet-600/20 flex items-center justify-center border border-violet-500/30">
              <span className="material-icons-round text-violet-400 text-xl">how_to_reg</span>
            </div>
            <h1 className="text-white text-xl font-bold">AttendX</h1>
          </div>

          <div className="card p-8" style={{ background: 'rgba(15,23,42,0.85)', border: '1px solid rgba(148,163,184,0.12)', borderRadius: '20px', backdropFilter: 'blur(20px)' }}>
            <div className="mb-6">
              <h2 className="text-slate-100 text-2xl font-bold">Welcome back</h2>
              <p className="text-slate-400 text-sm mt-1">Sign in to your AttendX account</p>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-700/50 mb-6">
              <button 
                onClick={() => setActiveTab('password')} 
                className={`flex-1 py-2.5 text-sm font-medium transition-all flex items-center justify-center gap-2 ${activeTab === 'password' ? 'tab-active' : 'tab-inactive'}`}
              >
                <span className="material-icons-round text-[16px]">lock</span>
                Password Login
              </button>
              <button 
                onClick={() => setActiveTab('face')} 
                className={`flex-1 py-2.5 text-sm font-medium transition-all flex items-center justify-center gap-2 ${activeTab === 'face' ? 'tab-active' : 'tab-inactive'}`}
              >
                <span className="material-icons-round text-[16px]">face</span>
                Face Login
              </button>
            </div>

            {serverStatus === 'offline' && (
              <div className="mb-4 flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                <span className="material-icons-round text-amber-400 text-[16px]">warning</span>
                <p className="text-amber-400 text-sm">Server is offline. Check port 5001.</p>
              </div>
            )}

            {message && (
              <div className="mb-4 flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <span className="material-icons-round text-emerald-400 text-[16px]">check_circle</span>
                <p className="text-emerald-400 text-sm">{message}</p>
              </div>
            )}

            {error && (
              <div className="mb-4 flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                <span className="material-icons-round text-red-400 text-[16px]">error</span>
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            {activeTab === 'password' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="flex gap-2 mb-4">
                  <button type="button" onClick={() => setRole('admin')} className={`flex-1 py-2 text-xs font-medium rounded-lg transition-all ${role === 'admin' ? 'bg-violet-600/20 text-violet-300 border border-violet-500/30' : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'}`}>Admin</button>
                  <button type="button" onClick={() => setRole('faculty')} className={`flex-1 py-2 text-xs font-medium rounded-lg transition-all ${role === 'faculty' ? 'bg-violet-600/20 text-violet-300 border border-violet-500/30' : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'}`}>Faculty</button>
                </div>

                <div>
                  <label className="block text-slate-300 text-sm font-medium mb-1.5">Email Address</label>
                  <div className="relative">
                    <span className="material-icons-round absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-[18px]">email</span>
                    <input 
                      type="email" 
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      className="input-field pl-10" 
                      placeholder="e.g. admin@techno.edu" 
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 text-sm font-medium mb-1.5">Password</label>
                  <div className="relative">
                    <span className="material-icons-round absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-[18px]">lock</span>
                    <input 
                      type={showPassword ? 'text' : 'password'} 
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      className="input-field pl-10 pr-10" 
                      placeholder="Enter your password" 
                      required
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors">
                      <span className="material-icons-round text-[18px]">{showPassword ? 'visibility_off' : 'visibility'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-600 bg-slate-800 accent-violet-600" 
                    />
                    <span className="text-slate-400 text-sm">Remember me</span>
                  </label>
                  <Link to="/forgot-password" className="text-violet-400 text-sm hover:text-violet-300 transition-colors font-medium">Forgot password?</Link>
                </div>

                <button type="submit" disabled={loading} className="btn-primary w-full py-3 rounded-xl text-white font-semibold text-sm mt-2 flex items-center justify-center gap-2">
                  {loading ? (
                    <span className="material-icons-round text-[18px] animate-spin">refresh</span>
                  ) : (
                    <span className="material-icons-round text-[18px]">login</span>
                  )}
                  {loading ? 'Signing In...' : 'Sign In'}
                </button>
              </form>
            ) : (
              <div className="space-y-5">
                <p className="text-slate-400 text-sm text-center">For student access — use face recognition to sign in instantly</p>
                <div className="relative w-full aspect-square max-w-xs mx-auto bg-slate-900 rounded-2xl overflow-hidden border border-slate-700" style={{ maxHeight: '260px' }}>
                  <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, #0a0f1e, #0f172a)', backgroundImage: 'linear-gradient(rgba(124,58,237,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(124,58,237,0.03) 1px, transparent 1px)', backgroundSize: '20px 20px' }}></div>
                  <div className="absolute top-4 left-4 w-7 h-7 corner-tl"></div>
                  <div className="absolute top-4 right-4 w-7 h-7 corner-tr"></div>
                  <div className="absolute bottom-4 left-4 w-7 h-7 corner-bl"></div>
                  <div className="absolute bottom-4 right-4 w-7 h-7 corner-br"></div>
                  <div className="scan-line"></div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="relative">
                      <div className="w-16 h-16 rounded-full bg-emerald-500/10 border-2 border-emerald-500/30 flex items-center justify-center face-pulse">
                        <span className="material-icons-round text-emerald-400 text-3xl">face</span>
                      </div>
                    </div>
                  </div>
                  <div className="absolute bottom-6 left-0 right-0 text-center">
                    <p className="text-emerald-400 text-xs font-medium">Position your face in the frame</p>
                  </div>
                </div>
                <div className="text-center">
                  <p className="text-slate-500 text-xs mb-1">Student Roll Number (optional)</p>
                  <input type="text" className="input-field text-center" placeholder="e.g. CS21001" style={{ maxWidth: '200px', display: 'inline-block' }} />
                </div>
                <button type="button" onClick={() => alert('Face login will be wired up in Phase 5')} className="btn-primary w-full py-3 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2">
                  <span className="material-icons-round text-[18px]">face</span>
                  Scan Face to Login
                </button>
              </div>
            )}

            <p className="text-slate-500 text-xs text-center mt-6 pt-4 border-t border-slate-700/50">
              New user? <Link to="/register" className="text-violet-400 hover:text-violet-300">Contact your administrator</Link> to get registered.
            </p>
          </div>
          <p className="text-slate-600 text-xs text-center mt-6">© 2026 Techno Institute of Engineering · AttendX v2.4</p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;