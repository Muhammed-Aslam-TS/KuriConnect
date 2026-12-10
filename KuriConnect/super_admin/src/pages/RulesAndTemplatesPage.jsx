import { Eye, Scale } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

export function RulesAndTemplatesPage() {
  const [jurisdictions, setJurisdictions] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([adminApi.listJurisdictions(), adminApi.listTemplates()])
      .then(([jRes, tRes]) => {
        setJurisdictions(jRes.data.jurisdictions || []);
        setTemplates(tRes.data.templates || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl">
            Jurisdiction Rules &amp; Scheme Templates
          </h2>
          <p className="text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
            Read-only reference of regional mode permissions and scheme rule templates.
          </p>
        </div>

        <span
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold self-start"
          style={{ backgroundColor: 'var(--kc-light-green)', color: 'var(--kc-primary-green)' }}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Read-Only Access</span>
        </span>
      </div>

      {/* Jurisdiction Legal Rules */}
      <div className="kc-card p-5 space-y-4">
        <h3 className="font-display font-bold text-base flex items-center gap-2">
          <Scale className="w-4 h-4 text-[#166534]" />
          <span>Regional Jurisdiction Permissions</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {loading ? (
            <div className="text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
              Loading rules...
            </div>
          ) : (
            jurisdictions.map((j) => (
              <div
                key={j._id}
                className="p-4 rounded-xl border space-y-3"
                style={{ borderColor: 'var(--kc-border)', backgroundColor: 'var(--kc-card-muted)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-num font-bold text-sm text-[#166534]">
                    {j.jurisdictionCode}
                  </span>
                  <StatusBadge value={j.isActive ? 'ACTIVE' : 'SUSPENDED'} />
                </div>
                <div className="font-semibold text-sm">{j.name}</div>
                <div className="flex flex-wrap gap-1.5">
                  {(j.permittedModes || []).map((m) => (
                    <StatusBadge key={m} value={m} />
                  ))}
                </div>
                <div className="text-xs space-y-1" style={{ color: 'var(--kc-secondary-text)' }}>
                  <div>Max Commission: {j.maxCommissionPercent}%</div>
                  <div>Permit Required: {j.requiresGovernmentPermit ? 'Yes' : 'No'}</div>
                  <div>Security Deposit: {j.requiresSecurityDeposit ? 'Yes' : 'No'}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Scheme Templates */}
      <div className="kc-card p-5 space-y-4">
        <h3 className="font-display font-bold text-base">Configurable Scheme Templates</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((tpl) => (
            <div
              key={tpl._id}
              className="p-4 rounded-xl border space-y-2"
              style={{ borderColor: 'var(--kc-border)' }}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-xs font-bold text-[#166534]">
                  {tpl.templateCode} · v{tpl.version}
                </span>
                <div className="flex gap-1.5">
                  {tpl.supportedModes.map((m) => (
                    <StatusBadge key={m} value={m} />
                  ))}
                </div>
              </div>
              <div className="font-semibold text-sm">{tpl.name}</div>
              <p className="text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                {tpl.agreementSummary}
              </p>
              <div className="text-[11px] font-mono-num pt-1" style={{ color: 'var(--kc-secondary-text)' }}>
                Formula: {tpl.defaultRules?.prizeCalculationFormula} · Duplicate Winners:{' '}
                {tpl.defaultRules?.allowDuplicateWinners ? 'Allowed' : 'Blocked'}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
