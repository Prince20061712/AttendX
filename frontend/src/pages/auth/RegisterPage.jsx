import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { api } from '../../services/api';
import { 
  UserPlus, 
  Mail, 
  Lock, 
  User, 
  AlertCircle, 
  CheckCircle2,
  Building,
  ArrowRight
} from 'lucide-react';

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const invitedEmail = searchParams.get('email') || '';
  const requestedRole = searchParams.get('role');
  const invitedRole = ['student', 'faculty'].includes(requestedRole) ? requestedRole : '';

  const [name, setName] = useState('');
  const [email, setEmail] = useState(invitedEmail);
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(invitedRole === 'faculty' ? 'faculty' : 'student');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!name || !email || !password) {
      setError('Please complete all registration fields');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const res = await api.post('/auth/register', {
        name,
        email,
        password,
        role
      });

      if (res.success) {
        setSuccess(true);
      } else {
        throw new Error(res.message || 'Registration request declined');
      }
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ChassisLayout
      title="Create Account"
      subtitle="Enroll onto the institutional whitelist roster for automated attendance marking."
    >
      <div className="max-w-md mx-auto space-y-6">
        {error && (
          <div className="p-4 rounded-2xl bg-error-container text-on-error-container text-xs font-semibold flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-error shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div className="card-white p-8 sm:p-10 text-center space-y-5 shadow-card border border-surface-container-high/60">
            <div className="w-16 h-16 rounded-full bg-secondary-container mx-auto flex items-center justify-center text-primary">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold text-primary">
              Registration Successful
            </h2>
            <p className="text-xs text-on-surface-variant max-w-sm mx-auto leading-relaxed">
              Your institutional account has been submitted. If your email was pre-whitelisted, you may immediately sign in.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="btn-primary text-xs py-2.5 px-6 mx-auto"
              >
                Proceed to Sign In &rarr;
              </button>
            </div>
          </div>
        ) : (
          <div className="card-white p-6 sm:p-8 space-y-6 shadow-card border border-surface-container-high/60">
            <div className="flex items-center gap-3 pb-4 border-b border-surface-container-high">
              <div className="w-10 h-10 rounded-full bg-secondary-container flex items-center justify-center text-primary">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-lg text-primary">Campus Onboarding</h3>
                <p className="text-xs text-on-surface-variant font-medium">Create your institutional identity</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Role Selector Pill */}
              <div>
                <label className="block text-xs font-semibold text-primary mb-1.5">
                  Academic Designation
                </label>
                <div className="grid grid-cols-2 gap-2 bg-surface-container-low p-1 rounded-full border border-surface-container-high">
                  <button
                    type="button"
                    disabled={Boolean(invitedRole)}
                    onClick={() => setRole('student')}
                    className={`py-1.5 px-3 rounded-full text-xs font-semibold transition-all ${
                      role === 'student'
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-primary'
                    }`}
                  >
                    Student
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(invitedRole)}
                    onClick={() => setRole('faculty')}
                    className={`py-1.5 px-3 rounded-full text-xs font-semibold transition-all ${
                      role === 'faculty'
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-primary'
                    }`}
                  >
                    Faculty
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary mb-1">
                  Full Name
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    required
                    placeholder="e.g. Alexander Vance"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-full bg-surface-container-low border border-surface-container-high text-xs text-on-surface focus:outline-none focus:border-primary placeholder:text-outline"
                  />
                  <User className="w-4 h-4 text-outline absolute left-3.5 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary mb-1">
                  Institutional Email
                </label>
                <div className="relative flex items-center">
                  <input
                    type="email"
                    required
                    readOnly={Boolean(invitedEmail)}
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
                  Secure Password
                </label>
                <div className="relative flex items-center">
                  <input
                    type="password"
                    required
                    placeholder="Min 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-full bg-surface-container-low border border-surface-container-high text-xs text-on-surface focus:outline-none focus:border-primary placeholder:text-outline"
                  />
                  <Lock className="w-4 h-4 text-outline absolute left-3.5 pointer-events-none" />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full btn-primary text-xs py-2.5 mt-2 flex items-center justify-center gap-2"
              >
                {loading ? 'Submitting Application...' : 'Complete Registration'}
              </button>
            </form>
          </div>
        )}

        <div className="text-center text-xs text-on-surface-variant font-medium">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-primary hover:underline">
            Sign In to station
          </Link>
        </div>
      </div>
    </ChassisLayout>
  );
}
