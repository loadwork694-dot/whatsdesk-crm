import { useState } from 'react';
import { MessageCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to sign in. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand"><span className="brand-mark"><MessageCircle size={23} /></span><span>WhatsDesk</span></div>
        <p className="eyebrow">YOUR TEAM, IN ONE INBOX</p>
        <h1>Welcome back</h1>
        <p className="login-subtitle">Sign in to pick up where your team left off.</p>
        <form onSubmit={submit} className="form-stack">
          <label>Email address<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required /></label>
          <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" required /></label>
          {error && <div className="error-banner" role="alert">{error}</div>}
          <button className="primary-button login-submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in to WhatsDesk'}</button>
        </form>
        <div className="secure-note"><ShieldCheck size={15} /> Secure access for your support team</div>
      </section>
    </main>
  );
}
