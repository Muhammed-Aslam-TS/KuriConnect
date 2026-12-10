import { Eye, EyeOff, Landmark, Lock, Mail, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function validateLoginFields({ email, password }) {
  const errors = {};
  const trimmedEmail = email.trim();

  if (!trimmedEmail) {
    errors.email = 'Admin email is required';
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address';
  }

  if (!password) {
    errors.password = 'Password is required';
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters';
  }

  return errors;
}

export function LoginPage() {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const validationErrors = validateLoginFields({ email, password });
    setFieldErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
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
            style={{ backgroundColor: '#14452F' }}
          >
            <Landmark className="w-6 h-6 text-[#BEF264]" />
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
            Platform administration for Chitty Hosts, schemes, Premium Plans, Razorpay
            transactions, and Lucky Draw audit verification.
          </span>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Admin Email</label>
            <div className="relative">
              <Mail
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--kc-secondary-text)' }}
              />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: '' }));
                  }
                }}
                placeholder="admin@kuriconnect.local"
                className="kc-input w-full pl-10"
                style={fieldErrors.email ? { borderColor: '#DC2626' } : undefined}
              />
            </div>
            {fieldErrors.email && (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Password</label>
            <div className="relative">
              <Lock
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--kc-secondary-text)' }}
              />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: '' }));
                  }
                }}
                placeholder="••••••••••••"
                className="kc-input w-full pl-10 pr-10"
                style={fieldErrors.password ? { borderColor: '#DC2626' } : undefined}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1"
                style={{ color: 'var(--kc-secondary-text)' }}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.password}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="kc-btn-primary w-full py-2.5 text-sm mt-2"
          >
            {submitting ? 'Signing in...' : 'Sign In to Admin Console'}
          </button>
        </form>
      </div>
    </div>
  );
}
