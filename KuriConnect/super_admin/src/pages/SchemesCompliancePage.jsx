import { Eye } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

export function SchemesCompliancePage() {
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modeFilter, setModeFilter] = useState('');

  async function loadSchemes() {
    setLoading(true);
    try {
      const params = modeFilter ? { mode: modeFilter } : {};
      const res = await adminApi.listSchemes(params);
      setSchemes(res.data.schemes || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSchemes();
  }, [modeFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl">Chitty Schemes Overview</h2>
          <p className="text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
            Read-only view of all host-configured Auction, Draw, and Hybrid schemes.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start">
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
            style={{ backgroundColor: 'var(--kc-light-green)', color: 'var(--kc-primary-green)' }}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Read-Only Access</span>
          </span>
          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="kc-input"
          >
            <option value="">All Modes</option>
            <option value="DRAW">Draw</option>
            <option value="AUCTION">Auction</option>
            <option value="HYBRID">Hybrid</option>
          </select>
        </div>
      </div>

      <div className="kc-card p-5 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr
              className="border-b text-xs uppercase tracking-wider"
              style={{ borderColor: 'var(--kc-border)', color: 'var(--kc-secondary-text)' }}
            >
              <th className="py-3 pr-4">Scheme</th>
              <th className="py-3 px-4">Host</th>
              <th className="py-3 px-4">Mode &amp; Region</th>
              <th className="py-3 px-4">Pool / Cycles</th>
              <th className="py-3 px-4">Fees</th>
              <th className="py-3 pl-4">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                  Loading schemes...
                </td>
              </tr>
            ) : schemes.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                  No schemes found.
                </td>
              </tr>
            ) : (
              schemes.map((s) => (
                <tr
                  key={s._id}
                  className="border-b last:border-b-0"
                  style={{ borderColor: 'var(--kc-border)' }}
                >
                  <td className="py-3.5 pr-4">
                    <div className="font-semibold">{s.title}</div>
                    <div className="text-xs font-mono-num" style={{ color: 'var(--kc-secondary-text)' }}>
                      {s.schemeCode}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <div className="font-medium">{s.hostId?.fullName || '—'}</div>
                    <div style={{ color: 'var(--kc-secondary-text)' }}>
                      {s.hostId?.hostProfile?.businessName || ''}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <StatusBadge value={s.mode} />
                      <span className="text-xs font-mono-num">{s.jurisdiction}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono-num text-xs">
                    <div className="font-semibold">
                      ₹{Number(s.totalValue || 0).toLocaleString('en-IN')}
                    </div>
                    <div style={{ color: 'var(--kc-secondary-text)' }}>
                      Cycle {s.currentCycle}/{s.totalCycles}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono-num text-xs">
                    <div>Comm: {s.commissionPercent || '0.00'}% · Svc: ₹{s.serviceCharge || '0.00'}</div>
                    <div style={{ color: 'var(--kc-secondary-text)' }}>
                      Due Day: {s.paymentDueDayOfMonth || 10} of month
                    </div>
                  </td>
                  <td className="py-3.5 pl-4">
                    <StatusBadge value={s.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
