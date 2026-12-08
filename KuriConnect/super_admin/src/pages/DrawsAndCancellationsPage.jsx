import { CheckCircle2, ShieldCheck, Sparkles, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

export function DrawsAndCancellationsPage() {
  const [draws, setDraws] = useState([]);
  const [cancellations, setCancellations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [feedback, setFeedback] = useState('');

  async function loadData() {
    setLoading(true);
    try {
      const [drawsRes, cancelRes] = await Promise.all([
        adminApi.listDrawSessions(),
        adminApi.listCancellations(),
      ]);
      setDraws(drawsRes.data.drawSessions || []);
      setCancellations(cancelRes.data.cancellationRequests || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleResolve(requestId, decision) {
    setBusyId(requestId);
    setFeedback('');
    try {
      await adminApi.resolveCancellation(requestId, {
        decision,
        reviewNotes: `Reviewed via Super Admin Console (${decision})`,
      });
      setFeedback(`Cancellation request marked as ${decision}.`);
      await loadData();
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display font-bold text-2xl">Lucky Draws &amp; Cancellation Audits</h2>
        <p className="text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
          Immutable server-selected Lucky Draw results, SHA-256 verification hashes, and formal
          cancellation requests.
        </p>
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
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#166534]" />
            <span>Finalized &amp; Historical Draw Sessions</span>
          </h3>
          <span
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full"
            style={{ backgroundColor: 'var(--kc-light-green)', color: 'var(--kc-primary-green)' }}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Immutable Records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-xs uppercase tracking-wider" style={{ borderColor: 'var(--kc-border)', color: 'var(--kc-secondary-text)' }}>
                <th className="py-3 pr-4">Draw Session ID</th>
                <th className="py-3 px-4">Scheme &amp; Cycle</th>
                <th className="py-3 px-4">Winner</th>
                <th className="py-3 px-4">Prize</th>
                <th className="py-3 px-4">Verification Hash</th>
                <th className="py-3 pl-4">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                    Loading draw sessions...
                  </td>
                </tr>
              ) : draws.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                    No Lucky Draw sessions have been executed yet.
                  </td>
                </tr>
              ) : (
                draws.map((d) => (
                  <tr key={d._id} className="border-b last:border-b-0" style={{ borderColor: 'var(--kc-border)' }}>
                    <td className="py-3.5 pr-4 font-mono-num text-xs font-semibold">
                      {d.drawSessionId}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-semibold">{d.schemeId?.title || '—'}</div>
                      <div style={{ color: 'var(--kc-secondary-text)' }}>
                        {d.schemeId?.schemeCode} · Cycle #{d.cycleNumber}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-semibold">{d.winner?.fullName}</div>
                      <div className="font-mono-num" style={{ color: 'var(--kc-secondary-text)' }}>
                        {d.winner?.memberNumber}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs font-semibold">
                      ₹{Number(d.winner?.prizeAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-[11px]" style={{ color: 'var(--kc-secondary-text)' }}>
                      {d.verificationHash?.slice(0, 16)}...
                    </td>
                    <td className="py-3.5 pl-4">
                      <StatusBadge value={d.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="kc-card p-5 space-y-4">
        <h3 className="font-display font-bold text-base">Draw Cancellation &amp; Correction Requests</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-xs uppercase tracking-wider" style={{ borderColor: 'var(--kc-border)', color: 'var(--kc-secondary-text)' }}>
                <th className="py-3 pr-4">Draw Session</th>
                <th className="py-3 px-4">Scheme</th>
                <th className="py-3 px-4">Requested By</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 pl-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {cancellations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                    No cancellation requests submitted.
                  </td>
                </tr>
              ) : (
                cancellations.map((req) => (
                  <tr key={req._id} className="border-b last:border-b-0" style={{ borderColor: 'var(--kc-border)' }}>
                    <td className="py-3.5 pr-4 font-mono-num text-xs font-semibold">
                      {req.drawSessionId}
                    </td>
                    <td className="py-3.5 px-4 text-xs">{req.schemeId?.schemeCode || '—'}</td>
                    <td className="py-3.5 px-4 text-xs">{req.requestedBy?.fullName || '—'}</td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-semibold">{req.reasonCode}</div>
                      <div style={{ color: 'var(--kc-secondary-text)' }}>{req.reasonDetails}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge value={req.status} />
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      {req.status === 'PENDING_SUPER_ADMIN' ? (
                        <div className="inline-flex gap-2">
                          <button
                            disabled={busyId === req._id}
                            onClick={() => handleResolve(req._id, 'APPROVED')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#166534] hover:bg-[#15803D] text-white"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            disabled={busyId === req._id}
                            onClick={() => handleResolve(req._id, 'REJECTED')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#FEE2E2] hover:bg-[#FECACA] text-[#B91C1C]"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                          Resolved
                        </span>
                      )}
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
