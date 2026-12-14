import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RotateCw, Save } from 'lucide-react';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { api } from '../../services/api';

export function FacultySettings() {
  const [profile, setProfile] = useState({
    name: '', phone: '', address: { street: '', city: '', state: '', pincode: '' }, email: '', employeeId: ''
  });
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/faculty/profile');
      if (!response.success || !response.data) throw new Error(response.message || 'Unable to load faculty profile.');
      setProfile({
        name: response.data.name || '',
        phone: response.data.phone || '',
        address: {
          street: response.data.address?.street || '',
          city: response.data.address?.city || '',
          state: response.data.address?.state || '',
          pincode: response.data.address?.pincode || ''
        },
        email: response.data.email || '',
        employeeId: response.data.employeeId || ''
      });
    } catch (requestError) {
      setError(requestError.message || 'Unable to load faculty profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const saveProfile = async event => {
    event.preventDefault();
    setSavingProfile(true);
    setError('');
    setNotice('');
    try {
      const response = await api.put('/faculty/profile', profile);
      if (!response.success) throw new Error(response.message || 'Unable to update profile.');
      setNotice('Profile updated successfully.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async event => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (password.newPassword !== password.confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      const response = await api.put('/faculty/password', password);
      if (!response.success) throw new Error(response.message || 'Unable to update password.');
      setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setNotice('Password changed successfully.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <ChassisLayout
      title="Faculty profile & password"
      subtitle="Manage your contact details and account password."
      actions={
        <button type="button" onClick={loadProfile} disabled={loading} className="btn-secondary inline-flex items-center gap-2 text-xs disabled:opacity-60">
          <RotateCw className="h-4 w-4" /> Refresh profile
        </button>
      }
    >
      <div className="mx-auto max-w-3xl space-y-5">
        {error && <div role="alert" className="flex items-center gap-2 rounded-2xl bg-error-container p-4 text-sm text-on-error-container"><AlertCircle className="h-4 w-4" />{error}</div>}
        {notice && <p role="status" className="flex items-center gap-2 rounded-2xl bg-secondary-container p-4 text-sm text-on-surface"><CheckCircle2 className="h-4 w-4" />{notice}</p>}
        {loading ? <p role="status" className="card-white p-8 text-center text-sm text-on-surface-variant">Loading faculty profile…</p> : (
          <>
            <form onSubmit={saveProfile} className="card-white space-y-4 p-6 shadow-card">
              <h2 className="text-lg font-bold text-primary">Contact profile</h2>
              <p className="text-xs text-on-surface-variant">{profile.email || ''} {profile.employeeId ? `· ${profile.employeeId}` : ''}</p>
              <label className="block text-sm font-semibold text-primary">Name<input value={profile.name} onChange={event => setProfile({ ...profile, name: event.target.value })} required className="mt-2 w-full rounded-xl border border-surface-container-high bg-surface-container-low px-3 py-2.5 text-sm" /></label>
              <label className="block text-sm font-semibold text-primary">Phone<input value={profile.phone} onChange={event => setProfile({ ...profile, phone: event.target.value })} className="mt-2 w-full rounded-xl border border-surface-container-high bg-surface-container-low px-3 py-2.5 text-sm" /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Street', 'street'],
                  ['City', 'city'],
                  ['State', 'state'],
                  ['Postal code', 'pincode']
                ].map(([label, key]) => (
                  <label key={key} className="block text-sm font-semibold text-primary">{label}<input value={profile.address[key]} onChange={event => setProfile({ ...profile, address: { ...profile.address, [key]: event.target.value } })} className="mt-2 w-full rounded-xl border border-surface-container-high bg-surface-container-low px-3 py-2.5 text-sm" /></label>
                ))}
              </div>
              <button disabled={savingProfile} className="btn-primary inline-flex items-center gap-2 text-xs disabled:opacity-60"><Save className="h-4 w-4" />{savingProfile ? 'Saving…' : 'Save profile'}</button>
            </form>
            <form onSubmit={savePassword} className="card-white space-y-4 p-6 shadow-card">
              <h2 className="text-lg font-bold text-primary">Change password</h2>
              {[
                ['Current password', 'currentPassword', 'current-password'],
                ['New password', 'newPassword', 'new-password'],
                ['Confirm new password', 'confirmPassword', 'new-password']
              ].map(([label, key, autoComplete]) => (
                <label key={key} className="block text-sm font-semibold text-primary">{label}<input type="password" autoComplete={autoComplete} minLength={key === 'currentPassword' ? undefined : 8} required value={password[key]} onChange={event => setPassword({ ...password, [key]: event.target.value })} className="mt-2 w-full rounded-xl border border-surface-container-high bg-surface-container-low px-3 py-2.5 text-sm" /></label>
              ))}
              <button disabled={savingPassword} className="btn-primary text-xs disabled:opacity-60">{savingPassword ? 'Updating…' : 'Change password'}</button>
            </form>
          </>
        )}
      </div>
    </ChassisLayout>
  );
}

export default FacultySettings;
