import {
  Building2,
  CheckCircle2,
  FileCheck2,
  IndianRupee,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

const GREEN_PALETTE = ['#14452F', '#166534', '#BEF264', '#22C55E', '#86EFAC'];

export function DashboardPage() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .getOverview()
      .then((res) => setOverview(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="kc-card p-6 h-32 animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="kc-card p-6 border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C] text-sm">
        Failed to load overview metrics: {error}
      </div>
    );
  }

  const { kpis, charts, recentActivity } = overview;

  const kpiCards = [
    {
      label: 'Total Portfolio Volume',
      value: `₹${Number(kpis.totalPortfolioValue).toLocaleString('en-IN')}`,
      sub: `${kpis.activeSchemes} live schemes of ${kpis.totalSchemes} total`,
      icon: IndianRupee,
    },
    {
      label: 'Registered Chitty Hosts',
      value: kpis.totalHosts,
      sub: `${kpis.activeHosts} active hosts`,
      icon: Building2,
    },
    {
      label: 'Active Schemes',
      value: kpis.activeSchemes,
      sub: `${kpis.totalSchemes} total schemes`,
      icon: FileCheck2,
    },
    {
      label: 'Finalized Lucky Draws',
      value: kpis.finalizedDraws,
      sub: `${kpis.pendingCancellations} audited cancellations`,
      icon: Sparkles,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-display font-bold text-2xl">Financial &amp; Compliance Overview</h2>
          <p className="text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
            Real-time telemetry across registered Chitty Hosts, schemes, and Lucky Draw audits.
          </p>
        </div>
        <div
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold self-start"
          style={{ backgroundColor: 'var(--kc-light-green)', color: 'var(--kc-primary-green)' }}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Server-Side Draw Security Enforced</span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {kpiCards.map(({ label, value, sub, icon: Icon }) => (
          <div key={label} className="kc-card p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--kc-secondary-text)' }}>
                  {label}
                </p>
                <p className="font-display font-bold text-2xl mt-2 font-mono-num">{value}</p>
              </div>
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--kc-light-green)', color: 'var(--kc-primary-green)' }}
              >
                <Icon className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
              {sub}
            </p>
          </div>
        ))}
      </div>

      {/* Green Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="kc-card p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-bold text-base">Cycle Collection Performance</h3>
              <p className="text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                Expected vs collected installment totals across cycles
              </p>
            </div>
          </div>
          <div className="h-72 w-full">
            {charts.collectionTrend.length === 0 ? (
              <div
                className="h-full flex items-center justify-center rounded-xl border text-xs"
                style={{
                  borderColor: 'var(--kc-border)',
                  color: 'var(--kc-secondary-text)',
                }}
              >
                No installment cycle collection data recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.collectionTrend}>
                <defs>
                  <linearGradient id="kcGreenFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="kcDarkGreenFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#166534" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#166534" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E2" />
                <XAxis dataKey="cycle" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#E2E8E2',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="expected"
                  name="Expected (₹)"
                  stroke="#166534"
                  strokeWidth={2}
                  fill="url(#kcDarkGreenFill)"
                />
                <Area
                  type="monotone"
                  dataKey="collected"
                  name="Collected (₹)"
                  stroke="#22C55E"
                  strokeWidth={2.5}
                  fill="url(#kcGreenFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="kc-card p-6">
          <h3 className="font-display font-bold text-base">Schemes by Selection Mode</h3>
          <p className="text-xs mb-4" style={{ color: 'var(--kc-secondary-text)' }}>
            Configurable Auction, Draw &amp; Hybrid schemes
          </p>
          <div className="h-72 w-full">
            {kpis.totalSchemes === 0 ? (
              <div
                className="h-full flex items-center justify-center rounded-xl border text-xs"
                style={{
                  borderColor: 'var(--kc-border)',
                  color: 'var(--kc-secondary-text)',
                }}
              >
                No schemes created yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.modeBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E2" vertical={false} />
                  <XAxis dataKey="mode" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      borderColor: '#E2E8E2',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Schemes" radius={[8, 8, 0, 0]}>
                    {charts.modeBreakdown.map((entry, idx) => (
                      <Cell key={entry.mode} fill={GREEN_PALETTE[idx % GREEN_PALETTE.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Recent Audit Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="kc-card p-6">
          <h3 className="font-display font-bold text-base mb-4">Recent Draw Audit Events</h3>
          {recentActivity.drawAudits.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--kc-secondary-text)' }}>
              No Lucky Draw audit events recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {recentActivity.drawAudits.map((log) => (
                <div
                  key={log._id}
                  className="p-3 rounded-xl border flex items-center justify-between gap-3"
                  style={{ borderColor: 'var(--kc-border)' }}
                >
                  <div>
                    <div className="text-xs font-semibold">{log.eventType}</div>
                    <div className="text-[11px] font-mono-num" style={{ color: 'var(--kc-secondary-text)' }}>
                      {log.drawSessionId || 'System Event'}
                    </div>
                  </div>
                  <span className="text-[11px]" style={{ color: 'var(--kc-secondary-text)' }}>
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="kc-card p-6">
          <h3 className="font-display font-bold text-base mb-4">Recent Auth &amp; Governance Events</h3>
          {recentActivity.authAudits.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--kc-secondary-text)' }}>
              No auth events recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {recentActivity.authAudits.map((log) => (
                <div
                  key={log._id}
                  className="p-3 rounded-xl border flex items-center justify-between gap-3"
                  style={{ borderColor: 'var(--kc-border)' }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <StatusBadge value={log.eventType} />
                    </div>
                    <div className="text-xs mt-1 truncate" style={{ color: 'var(--kc-secondary-text)' }}>
                      {log.email || log.actorId || 'System'}
                    </div>
                  </div>
                  <span className="text-[11px] shrink-0" style={{ color: 'var(--kc-secondary-text)' }}>
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
