import { Plus, Scale } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

export function RulesAndTemplatesPage() {
  const [jurisdictions, setJurisdictions] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showTplForm, setShowTplForm] = useState(false);
  const [tplForm, setTplForm] = useState({
    templateCode: '',
    name: '',
    version: '1.0.0',
    supportedModes: ['DRAW'],
    agreementSummary: '',
  });
  const [msg, setMsg] = useState('');

  async function loadAll() {
    setLoading(true);
    try {
      const [jRes, tRes] = await Promise.all([
        adminApi.listJurisdictions(),
        adminApi.listTemplates(),
      ]);
      setJurisdictions(jRes.data.jurisdictions || []);
      setTemplates(tRes.data.templates || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreateTemplate(e) {
    e.preventDefault();
    setMsg('');
    try {
      await adminApi.createTemplate(tplForm);
      setMsg(`Template ${tplForm.templateCode.toUpperCase()} created.`);
      setShowTplForm(false);
      setTplForm({
        templateCode: '',
        name: '',
        version: '1.0.0',
        supportedModes: ['DRAW'],
        agreementSummary: '',
      });
      await loadAll();
    } catch (err) {
      setMsg(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display font-bold text-2xl">Jurisdiction Rules &amp; Scheme Templates</h2>
        <p className="text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
          Configure legal mode permissions (Auction, Draw, Hybrid), commission caps, and reusable
          scheme agreements.
        </p>
      </div>

      {msg && (
        <div
          className="p-3.5 rounded-xl text-xs font-semibold"
          style={{ backgroundColor: 'var(--kc-light-green)', color: 'var(--kc-primary-green)' }}
        >
          {msg}
        </div>
      )}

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
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-base">Configurable Scheme Templates</h3>
          <button
            onClick={() => setShowTplForm((s) => !s)}
            className="kc-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Template</span>
          </button>
        </div>

        {showTplForm && (
          <form
            onSubmit={handleCreateTemplate}
            className="p-4 rounded-xl border space-y-3"
            style={{ borderColor: 'var(--kc-border)', backgroundColor: 'var(--kc-card-muted)' }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Template Code (e.g. KURI-HYBRID-V2)"
                value={tplForm.templateCode}
                onChange={(e) => setTplForm((f) => ({ ...f, templateCode: e.target.value }))}
                className="kc-input"
              />
              <input
                type="text"
                required
                placeholder="Template Name"
                value={tplForm.name}
                onChange={(e) => setTplForm((f) => ({ ...f, name: e.target.value }))}
                className="kc-input"
              />
              <select
                value={tplForm.supportedModes[0]}
                onChange={(e) => setTplForm((f) => ({ ...f, supportedModes: [e.target.value] }))}
                className="kc-input"
              >
                <option value="DRAW">Draw-Based</option>
                <option value="AUCTION">Auction-Based</option>
                <option value="HYBRID">Hybrid</option>
              </select>
            </div>
            <textarea
              required
              rows={2}
              placeholder="Agreement & payout formula summary..."
              value={tplForm.agreementSummary}
              onChange={(e) => setTplForm((f) => ({ ...f, agreementSummary: e.target.value }))}
              className="kc-input w-full"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTplForm(false)}
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold"
                style={{ borderColor: 'var(--kc-border)' }}
              >
                Cancel
              </button>
              <button type="submit" className="kc-btn-primary px-3 py-1.5 text-xs">
                Create Template
              </button>
            </div>
          </form>
        )}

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
