import { Activity } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

export function AuditLogsPage() {
  const [drawLogs, setDrawLogs] = useState([]);
  const [authLogs, setAuthLogs] = useState([]);
  const [filterType, setFilterType] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    adminApi
      .listAuditLogs({ type: filterType, limit: 100 })
      .then((res) => {
        setDrawLogs(res.data.drawLogs || []);
        setAuthLogs(res.data.authLogs || []);
      })
      .finally(() => setLoading(false));
  }, [filterType]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl">Immutable Security &amp; Draw Audit Logs</h2>
          <p className="text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
            Append-only forensic audit trail for Lucky Draw executions, compliance approvals, and
            authentication events.
          </p>
        </div>

        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="kc-input self-start"
        >
          <option value="ALL">All Audit Streams</option>
          <option value="DRAW">Lucky Draw Audit Stream</option>
          <option value="AUTH">Auth &amp; Governance Stream</option>
        </select>
      </div>

      {filterType !== 'AUTH' && (
        <div className="kc-card p-5 space-y-3">
          <h3 className="font-display font-bold text-base flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#166534]" />
            <span>Draw Audit Trail (Hash-Chained)</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b uppercase tracking-wider" style={{ borderColor: 'var(--kc-border)', color: 'var(--kc-secondary-text)' }}>
                  <th className="py-2.5 pr-4">Timestamp</th>
                  <th className="py-2.5 px-4">Event</th>
                  <th className="py-2.5 px-4">Session ID</th>
                  <th className="py-2.5 px-4">Actor</th>
                  <th className="py-2.5 pl-4">Event Hash</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center" style={{ color: 'var(--kc-secondary-text)' }}>
                      Loading draw audit logs...
                    </td>
                  </tr>
                ) : drawLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center" style={{ color: 'var(--kc-secondary-text)' }}>
                      No draw audit logs recorded yet.
                    </td>
                  </tr>
                ) : (
                  drawLogs.map((log) => (
                    <tr key={log._id} className="border-b last:border-b-0" style={{ borderColor: 'var(--kc-border)' }}>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge value={log.eventType} />
                      </td>
                      <td className="py-3 px-4 font-mono-num">{log.drawSessionId || '—'}</td>
                      <td className="py-3 px-4">{log.actorId?.email || log.actorRole}</td>
                      <td className="py-3 pl-4 font-mono-num" style={{ color: 'var(--kc-secondary-text)' }}>
                        {log.eventHash?.slice(0, 18)}...
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {filterType !== 'DRAW' && (
        <div className="kc-card p-5 space-y-3">
          <h3 className="font-display font-bold text-base">Authentication &amp; Governance Logs</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b uppercase tracking-wider" style={{ borderColor: 'var(--kc-border)', color: 'var(--kc-secondary-text)' }}>
                  <th className="py-2.5 pr-4">Timestamp</th>
                  <th className="py-2.5 px-4">Event</th>
                  <th className="py-2.5 px-4">Account</th>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 pl-4">IP</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center" style={{ color: 'var(--kc-secondary-text)' }}>
                      Loading auth audit logs...
                    </td>
                  </tr>
                ) : authLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center" style={{ color: 'var(--kc-secondary-text)' }}>
                      No auth audit logs recorded yet.
                    </td>
                  </tr>
                ) : (
                  authLogs.map((log) => (
                    <tr key={log._id} className="border-b last:border-b-0" style={{ borderColor: 'var(--kc-border)' }}>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge value={log.eventType} />
                      </td>
                      <td className="py-3 px-4">{log.email || log.actorId?.email || '—'}</td>
                      <td className="py-3 px-4 font-mono-num">{log.role || '—'}</td>
                      <td className="py-3 pl-4 font-mono-num" style={{ color: 'var(--kc-secondary-text)' }}>
                        {log.ipAddress || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
