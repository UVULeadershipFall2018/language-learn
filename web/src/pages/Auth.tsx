import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api';
import { APP_NAME } from '../config';

export function SetupPage({ onDone }: { onDone: () => Promise<void> }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    if (!/^\d{4,6}$/.test(pin)) return setError('PIN must be 4–6 digits.');
    try {
      await api.setup(password, pin);
      await onDone();
      navigate('/parent');
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? 'Already set up. Please log in.' : 'Setup failed.');
    }
  }

  return (
    <div className="center-page">
      <form className="card form" onSubmit={submit}>
        <h1>Welcome to {APP_NAME}</h1>
        <p className="muted">
          Create the family password (used to sign in on each device) and a parent PIN (protects the parent area
          from little fingers).
        </p>
        <label>
          Family password
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label>
          Confirm password
          <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </label>
        <label>
          Parent PIN (4–6 digits)
          <input inputMode="numeric" type="password" value={pin} onChange={(e) => setPin(e.target.value)} />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" type="submit">Create</button>
      </form>
    </div>
  );
}

export function LoginPage({ onDone }: { onDone: () => Promise<void> }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await api.login(password);
      await onDone();
      navigate('/');
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? 'Wrong password.' : 'Login failed. Try again.');
    }
  }

  return (
    <div className="center-page">
      <form className="card form" onSubmit={submit}>
        <h1>{APP_NAME}</h1>
        <label>
          Family password
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" type="submit">Sign in</button>
      </form>
    </div>
  );
}
