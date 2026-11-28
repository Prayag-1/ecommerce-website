import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import brand from '../config/brand';

// First-run setup: creates the store's first admin account. Only works while
// the store has no admin, and needs the setup code from the server log (or
// SETUP_TOKEN in the backend .env).
const SetupPage = () => {
  const [status, setStatus] = useState('loading'); // loading | needed | done | error
  const [form, setForm] = useState({ setupCode: '', name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/setup/status')
      .then(res => setStatus(res.data?.needsSetup ? 'needed' : 'done'))
      .catch(() => setStatus('error'));
  }, []);

  const update = (field) => (e) => setForm(prev => ({ ...prev, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    if (form.password !== form.confirm) return setError('The passwords do not match.');
    setSaving(true);
    try {
      const res = await api.post('/setup/admin', {
        setupCode: form.setupCode.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password
      });
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      // Full reload so the app picks up the new admin login
      window.location.assign('/admin');
    } catch (err) {
      setError(err.response?.data?.error || 'Setup failed. Please try again.');
      if (err.response?.status === 403) setStatus('done');
    } finally {
      setSaving(false);
    }
  };

  const input = 'w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent';

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <h1 className="text-2xl font-heading font-bold text-gray-900 mb-2">Set up {brand.name}</h1>

      {status === 'loading' && <p className="text-gray-600">Checking…</p>}

      {status === 'error' && (
        <p className="text-gray-700">The server could not be reached. Check that the backend is running, then reload this page.</p>
      )}

      {status === 'done' && (
        <div className="space-y-4">
          <p className="text-gray-700">This store is already set up.</p>
          <Link to="/login" className="inline-block bg-primary-500 hover:bg-primary-600 text-white font-medium py-2 px-5 rounded-md">Sign in</Link>
        </div>
      )}

      {status === 'needed' && (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-gray-600">
            Create the first administrator account. The setup code is printed in the backend server&apos;s log when it starts
            (or is the <code className="text-sm bg-gray-100 px-1 rounded">SETUP_TOKEN</code> value in the backend <code className="text-sm bg-gray-100 px-1 rounded">.env</code>).
          </p>
          <div>
            <label htmlFor="setupCode" className="block text-sm font-medium text-gray-700 mb-1">Setup code</label>
            <input id="setupCode" className={input} value={form.setupCode} onChange={update('setupCode')} autoComplete="off" required />
          </div>
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">Your name</label>
            <input id="name" className={input} value={form.name} onChange={update('name')} required />
          </div>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input id="email" type="email" className={input} value={form.email} onChange={update('email')} autoComplete="email" required />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">Password (at least 8 characters)</label>
            <input id="password" type="password" className={input} value={form.password} onChange={update('password')} autoComplete="new-password" required minLength={8} />
          </div>
          <div>
            <label htmlFor="confirm" className="block text-sm font-medium text-gray-700 mb-1">Confirm password</label>
            <input id="confirm" type="password" className={input} value={form.confirm} onChange={update('confirm')} autoComplete="new-password" required minLength={8} />
          </div>
          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
          <button type="submit" disabled={saving} className="w-full bg-primary-500 hover:bg-primary-600 disabled:opacity-60 text-white font-medium py-2.5 rounded-md">
            {saving ? 'Creating account…' : 'Create admin account'}
          </button>
        </form>
      )}
    </div>
  );
};

export default SetupPage;
