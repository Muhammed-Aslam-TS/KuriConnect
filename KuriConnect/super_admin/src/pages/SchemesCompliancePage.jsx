import { CheckSquare, FileCheck2, Lock, Unlock, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

export function SchemesCompliancePage() {
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [complianceFilter, setComplianceFilter] = useState('');
  const [selectedScheme, setSelectedScheme] = useState(null);
  const [reviewForm, setReviewForm] = useState({
    legalPermitNumber: '',
    decision: 'APPROVED',
    notes: '',
    checklist: {
      hostKycVerified: true,
      schemeAgreementSigned: true,
      jurisdictionDrawPermitted: true,
      escrowOrSecurityDepositVerified: true,
    },
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  async function loadSchemes() {
    setLoading(true);
    try {
      const params = complianceFilter ? { complianceStatus: complianceFilter } : {};
      const res = await adminApi.listSchemes(params);
      setSchemes(res.data.schemes || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSchemes();
  }, [complianceFilter]);

  function openReviewModal(scheme) {
    setSelectedScheme(scheme);
    setError('');
    setReviewForm({
      legalPermitNumber: '',
      decision: 'APPROVED',
      notes: '',
      checklist: {
        hostKycVerified: scheme.hostId?.hostProfile?.kycStatus === 'VERIFIED',
        schemeAgreementSigned: false,
        jurisdictionDrawPermitted: false,
        escrowOrSecurityDepositVerified: false,
      },
    });
  }

  async function submitComplianceReview(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await adminApi.reviewSchemeCompliance(selectedScheme._id, reviewForm);
      setSuccessMsg(
        `Compliance review (${reviewForm.decision}) recorded for ${selectedScheme.schemeCode}.`
      );
      setSelectedScheme(null);
      await loadSchemes();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl">Schemes &amp; Legal Compliance Gates</h2>
          <p className="text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
            Live draw and auction operations remain locked until all legal and administrative checks
            are approved.
          </p>
        </div>

        <select
          value={complianceFilter}
          onChange={(e) => setComplianceFilter(e.target.value)}
          className="kc-input self-start"
        >
          <option value="">All Compliance States</option>
          <option value="PENDING_REVIEW">Pending Review</option>
          <option value="APPROVED">Approved</option>
          <option value="DRAFT">Draft</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      {successMsg && (
        <div
          className="p-3.5 rounded-xl text-xs font-semibold"
          style={{ backgroundColor: 'var(--kc-light-green)', color: 'var(--kc-primary-green)' }}
        >
          {successMsg}
        </div>
      )}

      <div className="kc-card p-5 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b text-xs uppercase tracking-wider" style={{ borderColor: 'var(--kc-border)', color: 'var(--kc-secondary-text)' }}>
              <th className="py-3 pr-4">Scheme</th>
              <th className="py-3 px-4">Host</th>
              <th className="py-3 px-4">Mode &amp; Region</th>
              <th className="py-3 px-4">Value / Cycles</th>
              <th className="py-3 px-4">Compliance</th>
              <th className="py-3 px-4">Live Gate</th>
              <th className="py-3 pl-4 text-right">Review</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                  Loading schemes...
                </td>
              </tr>
            ) : schemes.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                  No schemes found.
                </td>
              </tr>
            ) : (
              schemes.map((s) => (
                <tr key={s._id} className="border-b last:border-b-0" style={{ borderColor: 'var(--kc-border)' }}>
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
                  <td className="py-3.5 px-4">
                    <StatusBadge value={s.complianceStatus} />
                  </td>
                  <td className="py-3.5 px-4">
                    {s.liveOperationsEnabled ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                        <Unlock className="w-3.5 h-3.5" />
                        Unlocked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309]">
                        <Lock className="w-3.5 h-3.5" />
                        Locked
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 pl-4 text-right">
                    <button
                      onClick={() => openReviewModal(s)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#166534] hover:bg-[#15803D] text-white"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      <span>Review Gate</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Compliance Review Modal */}
      {selectedScheme && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="kc-card w-full max-w-lg p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-lg">Compliance Gate Review</h3>
                <p className="text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                  {selectedScheme.title} ({selectedScheme.schemeCode}) · {selectedScheme.jurisdiction}
                </p>
              </div>
              <button
                onClick={() => setSelectedScheme(null)}
                className="p-1.5 rounded-lg hover:bg-black/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium">
                {error}
              </div>
            )}

            <form onSubmit={submitComplianceReview} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Legal / Government Permit #</label>
                <input
                  type="text"
                  value={reviewForm.legalPermitNumber}
                  onChange={(e) =>
                    setReviewForm((f) => ({ ...f, legalPermitNumber: e.target.value }))
                  }
                  placeholder="e.g. KL-CHIT-PERMIT-2026-042"
                  className="kc-input w-full"
                />
              </div>

              <div className="space-y-2.5 p-3.5 rounded-xl border" style={{ borderColor: 'var(--kc-border)' }}>
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4 text-[#166534]" />
                  <span>Mandatory Legal &amp; Administrative Checklist</span>
                </div>
                {[
                  ['hostKycVerified', 'Host KYC & Identity Verified'],
                  ['schemeAgreementSigned', 'Registered Scheme Agreement Signed'],
                  ['jurisdictionDrawPermitted', 'Mode Legally Permitted in Jurisdiction'],
                  ['escrowOrSecurityDepositVerified', 'Escrow / Security Deposit Verified'],
                ].map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={reviewForm.checklist[key]}
                      onChange={(e) =>
                        setReviewForm((f) => ({
                          ...f,
                          checklist: { ...f.checklist, [key]: e.target.checked },
                        }))
                      }
                      className="accent-[#166534] w-4 h-4"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Decision</label>
                  <select
                    value={reviewForm.decision}
                    onChange={(e) => setReviewForm((f) => ({ ...f, decision: e.target.value }))}
                    className="kc-input w-full"
                  >
                    <option value="APPROVED">Approve &amp; Enable Live Ops</option>
                    <option value="REJECTED">Reject to Draft</option>
                    <option value="REVOKED">Revoke &amp; Suspend Live Ops</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Review Notes</label>
                  <input
                    type="text"
                    value={reviewForm.notes}
                    onChange={(e) => setReviewForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder="Audit notes..."
                    className="kc-input w-full"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedScheme(null)}
                  className="px-4 py-2 rounded-xl border text-xs font-semibold"
                  style={{ borderColor: 'var(--kc-border)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="kc-btn-primary px-4 py-2 text-xs"
                >
                  {submitting ? 'Saving...' : 'Submit Compliance Decision'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
