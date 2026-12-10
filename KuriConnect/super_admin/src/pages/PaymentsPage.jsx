import { CreditCard, Edit3, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

export function PaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [feedback, setFeedback] = useState('');

  // Edit modal state
  const [editingTx, setEditingTx] = useState(null);
  const [form, setForm] = useState({
    status: 'CREATED',
    razorpayPaymentId: '',
    failureReason: '',
    adminNote: '',
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function loadPayments() {
    setLoading(true);
    try {
      const res = await adminApi.listPayments();
      setPayments(res.data.payments || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPayments();
  }, []);

  function openEditModal(tx) {
    setEditingTx(tx);
    setForm({
      status: tx.status || 'CREATED',
      razorpayPaymentId: tx.razorpayPaymentId || '',
      failureReason: tx.failureReason || '',
      adminNote: tx.metadata?.adminNote || '',
    });
    setErrorMsg('');
  }

  async function handleSaveTx(e) {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);
    try {
      await adminApi.updatePayment(editingTx._id, {
        status: form.status,
        razorpayPaymentId: form.razorpayPaymentId.trim(),
        failureReason: form.failureReason.trim(),
        adminNote: form.adminNote.trim(),
      });
      setFeedback(`Updated transaction "${editingTx.razorpayOrderId}".`);
      setEditingTx(null);
      await loadPayments();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  }

  const filtered = payments.filter((p) => (statusFilter ? p.status === statusFilter : true));
  const totalSettled = filtered
    .filter((p) => p.status === 'PAID')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl flex items-center gap-2">
            <CreditCard className="w-6 h-6 text-[#166534]" />
            <span>Razorpay Transactions</span>
          </h2>
          <p className="text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
            Manage and reconcile plan subscription and installment Razorpay settlements.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="kc-input text-xs"
          >
            <option value="">All Statuses</option>
            <option value="PAID">Paid</option>
            <option value="CREATED">Created</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>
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

      <div className="kc-card p-5 flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold uppercase" style={{ color: 'var(--kc-secondary-text)' }}>
            Total Settled Volume (Filtered)
          </div>
          <div className="font-display font-extrabold text-2xl font-mono-num mt-1">
            ₹{totalSettled.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="text-xs font-mono-num" style={{ color: 'var(--kc-secondary-text)' }}>
          {filtered.length} transaction(s)
        </div>
      </div>

      <div className="kc-card p-5 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr
              className="border-b text-xs uppercase tracking-wider"
              style={{ borderColor: 'var(--kc-border)', color: 'var(--kc-secondary-text)' }}
            >
              <th className="py-3 pr-4">Order / Payment ID</th>
              <th className="py-3 px-4">Host</th>
              <th className="py-3 px-4">Purpose</th>
              <th className="py-3 px-4">Amount</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 pl-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                  Loading Razorpay transactions...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                  No Razorpay transactions found.
                </td>
              </tr>
            ) : (
              filtered.map((tx) => (
                <tr
                  key={tx._id}
                  className="border-b last:border-b-0"
                  style={{ borderColor: 'var(--kc-border)' }}
                >
                  <td className="py-3.5 pr-4 font-mono-num text-xs">
                    <div className="font-semibold">{tx.razorpayOrderId}</div>
                    <div style={{ color: 'var(--kc-secondary-text)' }}>
                      {tx.razorpayPaymentId || tx.receipt}
                    </div>
                    {tx.metadata?.adminNote && (
                      <div className="text-[11px] mt-0.5 text-[#166534]">
                        Note: {tx.metadata.adminNote}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <div className="font-semibold">{tx.hostId?.fullName || '—'}</div>
                    <div style={{ color: 'var(--kc-secondary-text)' }}>{tx.hostId?.email}</div>
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <StatusBadge value={tx.purpose} />
                    <div className="mt-1" style={{ color: 'var(--kc-secondary-text)' }}>
                      {tx.planId?.name || tx.schemeId?.schemeCode || ''}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono-num text-xs font-semibold">
                    ₹{Number(tx.amount || 0).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge value={tx.status} />
                  </td>
                  <td className="py-3.5 pl-4 text-right">
                    <button
                      onClick={() => openEditModal(tx)}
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

      {editingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="kc-card w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">Reconcile Transaction</h3>
              <button onClick={() => setEditingTx(null)} className="p-1.5 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className="p-3 rounded-xl text-xs space-y-1 font-mono-num"
              style={{ backgroundColor: 'var(--kc-card-muted)', border: '1px solid var(--kc-border)' }}
            >
              <div>Order: {editingTx.razorpayOrderId}</div>
              <div>
                Amount: ₹{Number(editingTx.amount || 0).toLocaleString('en-IN')} ·{' '}
                {editingTx.purpose}
              </div>
              <div>Host: {editingTx.hostId?.fullName || '—'}</div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSaveTx} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Transaction Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  className="kc-input w-full"
                >
                  <option value="CREATED">CREATED</option>
                  <option value="PAID">PAID (fulfills plan/installment if not yet paid)</option>
                  <option value="FAILED">FAILED</option>
                  <option value="REFUNDED">REFUNDED</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Razorpay Payment ID</label>
                <input
                  type="text"
                  value={form.razorpayPaymentId}
                  onChange={(e) => setForm((f) => ({ ...f, razorpayPaymentId: e.target.value }))}
                  placeholder="pay_..."
                  className="kc-input w-full font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Failure / Refund Reason</label>
                <input
                  type="text"
                  value={form.failureReason}
                  onChange={(e) => setForm((f) => ({ ...f, failureReason: e.target.value }))}
                  placeholder="Optional reason..."
                  className="kc-input w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Admin Reconciliation Note</label>
                <textarea
                  rows={2}
                  value={form.adminNote}
                  onChange={(e) => setForm((f) => ({ ...f, adminNote: e.target.value }))}
                  placeholder="Internal reconciliation notes..."
                  className="kc-input w-full"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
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
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
