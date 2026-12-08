import { Landmark, Lock, Mail, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="min-h-screen flex flex-col justify-center items-center p-4 relative"
      style={{ backgroundColor: 'var(--kc-background)' }}
    >
      <button
        onClick={toggleTheme}
        className="absolute top-5 right-5 inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold"
        style={{
          borderColor: 'var(--kc-border)',
          backgroundColor: 'var(--kc-card)',
        }}
      >
        {theme === 'light' ? (
          <>
            <Moon className="w-4 h-4 text-[#166534]" />
            <span>Dark</span>
          </>
        ) : (
          <>
            <Sun className="w-4 h-4 text-[#22C55E]" />
            <span>Light</span>
          </>
        )}
      </button>

      <div className="w-full max-w-md kc-card p-8">
        <div className="flex items-center gap-3 mb-6">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center"
            style={{ backgroundColor: '#166534' }}
          >
            <Landmark className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-display font-bold text-2xl">KuriConnect</h1>
            <p className="text-xs font-semibold text-[#15803D] uppercase tracking-wider">
              Super Admin Console
            </p>
          </div>
        </div>

        <div
          className="mb-6 p-3.5 rounded-xl flex items-start gap-2.5 text-xs"
          style={{ backgroundColor: 'var(--kc-light-green)', color: 'var(--kc-primary-green)' }}
        >
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Restricted governance access for host KYC approval, legal compliance gates, and
            Lucky Draw audit verification.
          </span>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Admin Email</label>
            <div className="relative">
              <Mail
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--kc-secondary-text)' }}
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@kuriconnect.local"
                className="kc-input w-full pl-10"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Password</label>
            <div className="relative">
              <Lock
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--kc-secondary-text)' }}
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="kc-input w-full pl-10"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="kc-btn-primary w-full py-2.5 text-sm mt-2"
          >
            {submitting ? 'Signing in...' : 'Sign In to Governance Console'}
          </button>
        </form>
      </div>
    </div>
  );
}
