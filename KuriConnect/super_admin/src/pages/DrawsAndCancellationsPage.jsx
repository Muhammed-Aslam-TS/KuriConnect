import {
  CheckCircle2,
  Download,
  FileText,
  Search,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

export function DrawsAndCancellationsPage() {
  const [draws, setDraws] = useState([]);
  const [cancellations, setCancellations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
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

  async function handleVerify(drawSessionId) {
    setBusyId(drawSessionId);
    setFeedback('');
    try {
      const res = await adminApi.verifyDraw(drawSessionId);
      const ok = res.data?.verified;
      setFeedback(
        ok
          ? `Verified ${drawSessionId}: seed commitment, SHA-256 hash, and audit chain are valid.`
          : `Integrity check failed for ${drawSessionId}!`
      );
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setBusyId('');
    }
  }

  const filteredDraws = draws.filter((d) => {
    if (statusFilter && d.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      d.drawSessionId?.toLowerCase().includes(q) ||
      d.schemeId?.schemeCode?.toLowerCase().includes(q) ||
      d.winner?.fullName?.toLowerCase().includes(q) ||
      d.winner?.memberNumber?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl">
            Lucky Draws, Reports &amp; Cancellations
          </h2>
          <p className="text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
            Immutable server-selected Lucky Draw history, SHA-256 verification, PDF/CSV report
            exports, and cancellation audits.
          </p>
        </div>

        <button
          onClick={() => adminApi.exportAllDrawsCsv()}
          className="kc-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs self-start"
        >
          <Download className="w-4 h-4" />
          <span>Export All Draws (CSV)</span>
        </button>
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display font-bold text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#166534]" />
            <span>Finalized &amp; Historical Draw Sessions</span>
          </h3>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--kc-secondary-text)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search session, scheme, winner..."
                className="kc-input pl-8 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="kc-input text-xs"
            >
              <option value="">All Statuses</option>
              <option value="FINALIZED">Finalized</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr
                className="border-b text-xs uppercase tracking-wider"
                style={{ borderColor: 'var(--kc-border)', color: 'var(--kc-secondary-text)' }}
              >
                <th className="py-3 pr-4">Draw Session ID</th>
                <th className="py-3 px-4">Scheme &amp; Cycle</th>
                <th className="py-3 px-4">Winner</th>
                <th className="py-3 px-4">Prize</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 pl-4 text-right">Verify &amp; Reports</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-xs"
                    style={{ color: 'var(--kc-secondary-text)' }}
                  >
                    Loading draw sessions...
                  </td>
                </tr>
              ) : filteredDraws.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-xs"
                    style={{ color: 'var(--kc-secondary-text)' }}
                  >
                    No Lucky Draw sessions match your filter.
                  </td>
                </tr>
              ) : (
                filteredDraws.map((d) => (
                  <tr
                    key={d._id}
                    className="border-b last:border-b-0"
                    style={{ borderColor: 'var(--kc-border)' }}
                  >
                    <td className="py-3.5 pr-4 font-mono-num text-xs font-semibold">
                      <div>{d.drawSessionId}</div>
                      <div
                        className="text-[10px]"
                        style={{ color: 'var(--kc-secondary-text)' }}
                      >
                        {new Date(d.finalizedAt).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-semibold">{d.schemeId?.title || '—'}</div>
                      <div style={{ color: 'var(--kc-secondary-text)' }}>
                        {d.schemeId?.schemeCode} · Cycle #{d.cycleNumber}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-semibold">{d.winner?.fullName}</div>
                      <div
                        className="font-mono-num"
                        style={{ color: 'var(--kc-secondary-text)' }}
                      >
                        {d.winner?.memberNumber}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs font-semibold">
                      ₹{Number(d.winner?.prizeAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge value={d.status} />
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          disabled={busyId === d.drawSessionId}
                          onClick={() => handleVerify(d.drawSessionId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border"
                          style={{ borderColor: 'var(--kc-border)' }}
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-[#166534]" />
                          <span>Verify</span>
                        </button>
                        <button
                          onClick={() => adminApi.downloadDrawPdf(d.drawSessionId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#166534] hover:bg-[#15803D] text-white"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                        <button
                          onClick={() => adminApi.downloadDrawCsv(d.drawSessionId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border"
                          style={{ borderColor: 'var(--kc-border)' }}
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>CSV</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="kc-card p-5 space-y-4">
        <h3 className="font-display font-bold text-base">
          Draw Cancellation &amp; Correction Requests
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr
                className="border-b text-xs uppercase tracking-wider"
                style={{ borderColor: 'var(--kc-border)', color: 'var(--kc-secondary-text)' }}
              >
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
                  <td
                    colSpan={6}
                    className="py-8 text-center text-xs"
                    style={{ color: 'var(--kc-secondary-text)' }}
                  >
                    No cancellation requests submitted.
                  </td>
                </tr>
              ) : (
                cancellations.map((req) => (
                  <tr
                    key={req._id}
                    className="border-b last:border-b-0"
                    style={{ borderColor: 'var(--kc-border)' }}
                  >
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
