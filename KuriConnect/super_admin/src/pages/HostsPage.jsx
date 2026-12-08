import { CheckCircle2, Search, ShieldAlert, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

export function HostsPage() {
  const [hosts, setHosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState('');
  const [feedback, setFeedback] = useState('');

  async function loadHosts() {
    setLoading(true);
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const res = await adminApi.listHosts(params);
      setHosts(res.data.hosts || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHosts();
  }, [statusFilter]);

  async function handleGovernanceAction(hostId, payload, label) {
    setBusyId(hostId);
    setFeedback('');
    try {
      await adminApi.updateHostStatus(hostId, payload);
      setFeedback(`Updated host status: ${label}`);
      await loadHosts();
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setBusyId('');
    }
  }

  const filtered = hosts.filter((h) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      h.fullName?.toLowerCase().includes(q) ||
      h.email?.toLowerCase().includes(q) ||
      h.hostProfile?.businessName?.toLowerCase().includes(q) ||
      h.hostProfile?.jurisdiction?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl">Chitty Host Governance</h2>
          <p className="text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
            Verify host KYC credentials, approve onboarding, or suspend non-compliant accounts.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className="p-3.5 rounded-xl text-xs font-semibold"
          style={{ backgroundColor: 'var(--kc-light-green)', color: 'var(--kc-primary-green)' }}
        >
          {feedback}
        </div>
      )}

      <div className="kc-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--kc-secondary-text)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search host, business, email, or jurisdiction..."
              className="kc-input w-full pl-10"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="kc-input"
          >
            <option value="">All Account Statuses</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-xs uppercase tracking-wider" style={{ borderColor: 'var(--kc-border)', color: 'var(--kc-secondary-text)' }}>
                <th className="py-3 pr-4">Host &amp; Business</th>
                <th className="py-3 px-4">Jurisdiction / License</th>
                <th className="py-3 px-4">Account Status</th>
                <th className="py-3 px-4">KYC Status</th>
                <th className="py-3 pl-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                    Loading Chitty Hosts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                    No Chitty Host accounts match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((host) => (
                  <tr key={host._id} className="border-b last:border-b-0" style={{ borderColor: 'var(--kc-border)' }}>
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold">{host.fullName}</div>
                      <div className="text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                        {host.hostProfile?.businessName || '—'} · {host.email}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono-num">
                      <div>{host.hostProfile?.jurisdiction || '—'}</div>
                      <div style={{ color: 'var(--kc-secondary-text)' }}>
                        {host.hostProfile?.licenseNumber || 'No license #'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge value={host.status} />
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge value={host.hostProfile?.kycStatus || 'PENDING'} />
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          disabled={busyId === host._id}
                          onClick={() =>
                            handleGovernanceAction(
                              host._id,
                              {
                                status: 'ACTIVE',
                                kycStatus: 'VERIFIED',
                                kycNotes: 'Approved by Super Admin',
                              },
                              `${host.fullName} Activated & KYC Verified`
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#166534] hover:bg-[#15803D] text-white disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        {host.status !== 'SUSPENDED' ? (
                          <button
                            disabled={busyId === host._id}
                            onClick={() =>
                              handleGovernanceAction(
                                host._id,
                                { status: 'SUSPENDED', kycNotes: 'Suspended by Super Admin' },
                                `${host.fullName} Suspended`
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#FEE2E2] hover:bg-[#FECACA] text-[#B91C1C] disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Suspend</span>
                          </button>
                        ) : (
                          <button
                            disabled={busyId === host._id}
                            onClick={() =>
                              handleGovernanceAction(
                                host._id,
                                { status: 'ACTIVE' },
                                `${host.fullName} Re-activated`
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border"
                            style={{ borderColor: 'var(--kc-border)' }}
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>Reactivate</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
