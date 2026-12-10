import { Building2, Edit3, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

export function HostsPage() {
  const [hosts, setHosts] = useState([]);
  const [plans, setPlans] = useState([]);
  const [jurisdictions, setJurisdictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState('');

  // Edit modal state
  const [editingHost, setEditingHost] = useState(null);
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    businessName: '',
    jurisdiction: 'IN-KL',
    status: 'ACTIVE',
    planCode: '',
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function loadHosts() {
    setLoading(true);
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const [hostsRes, plansRes, rulesRes] = await Promise.all([
        adminApi.listHosts(params),
        adminApi.listPlans(),
        adminApi.listJurisdictions(),
      ]);
      setHosts(hostsRes.data.hosts || []);
      setPlans(plansRes.data.plans || []);
      setJurisdictions(rulesRes.data.jurisdictions || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHosts();
  }, [statusFilter]);

  function openEditModal(host) {
    setEditingHost(host);
    setForm({
      fullName: host.fullName || '',
      phone: host.phone || '',
      businessName: host.hostProfile?.businessName || '',
      jurisdiction: host.hostProfile?.jurisdiction || 'IN-KL',
      status: host.status || 'ACTIVE',
      planCode: host.subscription?.planCode || '',
    });
    setErrorMsg('');
  }

  async function handleSaveHost(e) {
    e.preventDefault();
    setErrorMsg('');
    if (form.fullName.trim().length < 2) {
      setErrorMsg('Full name must be at least 2 characters.');
      return;
    }
    if (form.phone.trim().length < 7) {
      setErrorMsg('Phone number must be at least 7 characters.');
      return;
    }
    if (form.businessName.trim().length < 2) {
      setErrorMsg('Business name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    const payload = {
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      businessName: form.businessName.trim(),
      jurisdiction: form.jurisdiction.trim().toUpperCase(),
      status: form.status,
      ...(form.planCode ? { planCode: form.planCode } : {}),
    };

    try {
      await adminApi.updateHost(editingHost._id, payload);
      setFeedback(`Updated Chitty Host "${payload.fullName}".`);
      setEditingHost(null);
      await loadHosts();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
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
          <h2 className="font-display font-bold text-2xl flex items-center gap-2">
            <Building2 className="w-6 h-6 text-[#166534]" />
            <span>Chitty Hosts Directory</span>
          </h2>
          <p className="text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
            Manage registered Chitty Hosts, business details, account status, and assigned plans.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className="px-4 py-3 rounded-xl text-xs font-semibold border"
          style={{
            backgroundColor: 'var(--kc-light-green)',
            color: 'var(--kc-primary-green)',
            borderColor: 'var(--kc-emerald)',
          }}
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
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr
                className="border-b text-xs uppercase tracking-wider"
                style={{ borderColor: 'var(--kc-border)', color: 'var(--kc-secondary-text)' }}
              >
                <th className="py-3 pr-4">Host &amp; Business</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Jurisdiction</th>
                <th className="py-3 px-4">Premium Plan</th>
                <th className="py-3 px-4">Account Status</th>
                <th className="py-3 pl-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                    Loading Chitty Hosts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                    No Chitty Host accounts match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((host) => (
                  <tr
                    key={host._id}
                    className="border-b last:border-b-0"
                    style={{ borderColor: 'var(--kc-border)' }}
                  >
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold">{host.fullName}</div>
                      <div className="text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                        {host.hostProfile?.businessName || '—'} · {host.email}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs">{host.phone || '—'}</td>
                    <td className="py-3.5 px-4 text-xs font-mono-num">
                      {host.hostProfile?.jurisdiction || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-semibold">{host.subscription?.planName || 'Starter'}</div>
                      <div className="font-mono-num text-[11px]" style={{ color: 'var(--kc-secondary-text)' }}>
                        {host.subscription?.planCode || 'AUTO'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge value={host.status} />
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      <button
                        onClick={() => openEditModal(host)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold hover:opacity-85"
                        style={{
                          borderColor: 'var(--kc-border)',
                          backgroundColor: 'var(--kc-card-muted)',
                        }}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editingHost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="kc-card w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">
                Edit Host · {editingHost.email}
              </h3>
              <button onClick={() => setEditingHost(null)} className="p-1.5 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSaveHost} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Full Name</label>
                  <input
                    type="text"
                    value={form.fullName}
                    onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                    className="kc-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    className="kc-input w-full"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Business Name</label>
                <input
                  type="text"
                  value={form.businessName}
                  onChange={(e) => setForm((f) => ({ ...f, businessName: e.target.value }))}
                  className="kc-input w-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Jurisdiction</label>
                  <select
                    value={form.jurisdiction}
                    onChange={(e) => setForm((f) => ({ ...f, jurisdiction: e.target.value }))}
                    className="kc-input w-full"
                  >
                    {jurisdictions.map((j) => (
                      <option key={j.jurisdictionCode} value={j.jurisdictionCode}>
                        {j.jurisdictionCode}
                      </option>
                    ))}
                    {form.jurisdiction &&
                      !jurisdictions.some((j) => j.jurisdictionCode === form.jurisdiction) && (
                        <option value={form.jurisdiction}>{form.jurisdiction}</option>
                      )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Account Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                    className="kc-input w-full"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Premium Plan</label>
                  <select
                    value={form.planCode}
                    onChange={(e) => setForm((f) => ({ ...f, planCode: e.target.value }))}
                    className="kc-input w-full"
                  >
                    <option value="">Keep Current</option>
                    {plans.map((p) => (
                      <option key={p._id} value={p.planCode}>
                        {p.name} ({p.planCode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingHost(null)}
                  className="px-4 py-2 rounded-xl border text-xs font-semibold"
                  style={{ borderColor: 'var(--kc-border)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="kc-btn-primary px-5 py-2 text-xs"
                >
                  {saving ? 'Saving...' : 'Save Host'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
