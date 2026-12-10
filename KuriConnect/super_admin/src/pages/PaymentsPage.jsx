import { CreditCard, Eye } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

export function PaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    adminApi
      .listPayments()
      .then((res) => setPayments(res.data.payments || []))
      .finally(() => setLoading(false));
  }, []);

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
            Read-only ledger of plan subscription and installment Razorpay settlements.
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
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="kc-input text-xs"
          >
            <option value="">All Statuses</option>
            <option value="PAID">Paid</option>
            <option value="CREATED">Created</option>
            <option value="FAILED">Failed</option>
          </select>
        </div>
      </div>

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
              <th className="py-3 pl-4">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                  Loading Razorpay transactions...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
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
                  <td className="py-3.5 pl-4">
                    <StatusBadge value={tx.status} />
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
