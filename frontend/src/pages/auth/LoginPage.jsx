import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { useAuth } from '../../context/AuthContext';
import { getOrCreateDeviceFingerprint } from '../../services/api';
import { 
  Lock, 
  Mail, 
  Smartphone, 
  AlertCircle,
  Fingerprint,
  ArrowRight
} from 'lucide-react';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fingerprint = getOrCreateDeviceFingerprint();

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!email || !password) {
      setError('Please provide institutional email and password');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const user = await login(email, password);

      const from = location.state?.from?.pathname;
      if (from) {
        navigate(from, { replace: true });
      } else if (user.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (user.role === 'faculty') {
        navigate('/faculty', { replace: true });
      } else {
        navigate('/student', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Authentication credentials rejected');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ChassisLayout
      title="Operator Sign In"
      subtitle="Access your institutional role portal with your registered credentials."
    >
      <div className="max-w-md mx-auto space-y-6">
        {/* Hardware Device Trust Status Chip */}
        <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-card border border-surface-container-high/60 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-on-surface-variant font-medium">
            <Smartphone className="w-4 h-4 text-primary" />
            <span>Device fingerprint: <span className="font-mono text-primary font-bold">{fingerprint}</span></span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-fixed text-[11px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
            Local
          </span>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-error-container text-on-error-container text-xs font-semibold flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-error shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Credential Card */}
        <div className="card-white p-6 sm:p-8 space-y-6 shadow-card border border-surface-container-high/60">
          <div className="flex items-center gap-3 pb-4 border-b border-surface-container-high">
            <div className="w-10 h-10 rounded-full bg-secondary-container flex items-center justify-center text-primary">
              <Fingerprint className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-primary">Campus Authentication</h3>
              <p className="text-xs text-on-surface-variant font-medium">Enter institutional credentials</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-primary mb-1">
                Institutional Email
              </label>
              <div className="relative flex items-center">
                <input
                  type="email"
                  required
                  placeholder="name@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-full bg-surface-container-low border border-surface-container-high text-xs text-on-surface focus:outline-none focus:border-primary placeholder:text-outline"
                />
                <Mail className="w-4 h-4 text-outline absolute left-3.5 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-primary mb-1">
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-full bg-surface-container-low border border-surface-container-high text-xs text-on-surface focus:outline-none focus:border-primary placeholder:text-outline"
                />
                <Lock className="w-4 h-4 text-outline absolute left-3.5 pointer-events-none" />
              </div>
            </div>

            <div className="text-right">
              <Link to="/forgot-password" className="text-xs font-bold text-primary underline">
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary text-xs py-2.5 mt-2 flex items-center justify-center gap-2"
            >
              {loading ? (
                'Authenticating...'
              ) : (
                <>
                  Authenticate Station <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

        </div>

        <div className="text-center text-xs text-on-surface-variant font-medium">
          New student or faculty?{' '}
          <Link to="/register" className="font-bold text-primary hover:underline">
            Register new account
          </Link>
        </div>
      </div>
    </ChassisLayout>
  );
}
