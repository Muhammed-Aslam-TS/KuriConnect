import { Edit3, Plus, Scale, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

const ALL_MODES = ['AUCTION', 'DRAW', 'HYBRID'];

const EMPTY_JURISDICTION = {
  jurisdictionCode: '',
  name: '',
  permittedModes: ['AUCTION', 'DRAW', 'HYBRID'],
  maxCommissionPercent: '5',
  regulatoryNotes: '',
  isActive: true,
};

const EMPTY_TEMPLATE = {
  templateCode: '',
  name: '',
  version: '1.0.0',
  supportedModes: ['DRAW'],
  agreementSummary: '',
  prizeCalculationFormula: 'FIXED_POOL',
  requireZeroArrears: true,
  allowDuplicateWinners: false,
  minAuctionDiscountPercent: '5',
  maxAuctionDiscountPercent: '30',
  isActive: true,
};

export function RulesAndTemplatesPage() {
  const [jurisdictions, setJurisdictions] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  // Jurisdiction modal state
  const [jModalOpen, setJModalOpen] = useState(false);
  const [editingJurisdiction, setEditingJurisdiction] = useState(null);
  const [jForm, setJForm] = useState(EMPTY_JURISDICTION);
  const [jError, setJError] = useState('');
  const [jSaving, setJSaving] = useState(false);

  // Template modal state
  const [tModalOpen, setTModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [tForm, setTForm] = useState(EMPTY_TEMPLATE);
  const [tError, setTError] = useState('');
  const [tSaving, setTSaving] = useState(false);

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

  function openNewJurisdiction() {
    setEditingJurisdiction(null);
    setJForm(EMPTY_JURISDICTION);
    setJError('');
    setJModalOpen(true);
  }

  function openEditJurisdiction(j) {
    setEditingJurisdiction(j);
    setJForm({
      jurisdictionCode: j.jurisdictionCode,
      name: j.name || '',
      permittedModes: j.permittedModes?.length ? [...j.permittedModes] : ['AUCTION'],
      maxCommissionPercent: String(j.maxCommissionPercent ?? '5'),
      regulatoryNotes: j.regulatoryNotes || '',
      isActive: j.isActive !== false,
    });
    setJError('');
    setJModalOpen(true);
  }

  function toggleJMode(mode) {
    setJForm((prev) => {
      const exists = prev.permittedModes.includes(mode);
      const next = exists
        ? prev.permittedModes.filter((m) => m !== mode)
        : [...prev.permittedModes, mode];
      return { ...prev, permittedModes: next };
    });
  }

  async function handleSaveJurisdiction(e) {
    e.preventDefault();
    setJError('');
    if (!editingJurisdiction && jForm.jurisdictionCode.trim().length < 2) {
      setJError('Jurisdiction code must be at least 2 characters.');
      return;
    }
    if (jForm.name.trim().length < 2) {
      setJError('Region name is required.');
      return;
    }
    if (jForm.permittedModes.length === 0) {
      setJError('Select at least one permitted scheme mode.');
      return;
    }
    const maxComm = Number(jForm.maxCommissionPercent);
    if (Number.isNaN(maxComm) || maxComm < 0 || maxComm > 20) {
      setJError('Max commission must be between 0 and 20%.');
      return;
    }

    setJSaving(true);
    const payload = {
      ...(editingJurisdiction
        ? {}
        : { jurisdictionCode: jForm.jurisdictionCode.trim().toUpperCase() }),
      name: jForm.name.trim(),
      permittedModes: jForm.permittedModes,
      maxCommissionPercent: maxComm,
      regulatoryNotes: jForm.regulatoryNotes.trim(),
      isActive: jForm.isActive,
    };

    try {
      if (editingJurisdiction) {
        await adminApi.updateJurisdiction(editingJurisdiction.jurisdictionCode, payload);
        setFeedback(`Updated jurisdiction rule "${editingJurisdiction.jurisdictionCode}".`);
      } else {
        await adminApi.createJurisdiction(payload);
        setFeedback(`Created jurisdiction rule "${payload.jurisdictionCode}".`);
      }
      setJModalOpen(false);
      await loadAll();
    } catch (err) {
      setJError(err.message);
    } finally {
      setJSaving(false);
    }
  }

  function openNewTemplate() {
    setEditingTemplate(null);
    setTForm(EMPTY_TEMPLATE);
    setTError('');
    setTModalOpen(true);
  }

  function openEditTemplate(tpl) {
    setEditingTemplate(tpl);
    setTForm({
      templateCode: tpl.templateCode,
      name: tpl.name || '',
      version: tpl.version || '1.0.0',
      supportedModes: tpl.supportedModes?.length ? [...tpl.supportedModes] : ['DRAW'],
      agreementSummary: tpl.agreementSummary || '',
      prizeCalculationFormula: tpl.defaultRules?.prizeCalculationFormula || 'FIXED_POOL',
      requireZeroArrears: tpl.defaultRules?.requireZeroArrears !== false,
      allowDuplicateWinners: Boolean(tpl.defaultRules?.allowDuplicateWinners),
      minAuctionDiscountPercent: String(tpl.defaultRules?.minAuctionDiscountPercent ?? '5'),
      maxAuctionDiscountPercent: String(tpl.defaultRules?.maxAuctionDiscountPercent ?? '30'),
      isActive: tpl.isActive !== false,
    });
    setTError('');
    setTModalOpen(true);
  }

  function toggleTMode(mode) {
    setTForm((prev) => {
      const exists = prev.supportedModes.includes(mode);
      const next = exists
        ? prev.supportedModes.filter((m) => m !== mode)
        : [...prev.supportedModes, mode];
      return { ...prev, supportedModes: next };
    });
  }

  async function handleSaveTemplate(e) {
    e.preventDefault();
    setTError('');
    if (!editingTemplate && tForm.templateCode.trim().length < 2) {
      setTError('Template code must be at least 2 characters.');
      return;
    }
    if (tForm.name.trim().length < 2) {
      setTError('Template name is required.');
      return;
    }
    if (tForm.supportedModes.length === 0) {
      setTError('Select at least one supported mode.');
      return;
    }
    if (tForm.agreementSummary.trim().length < 5) {
      setTError('Agreement summary must be at least 5 characters.');
      return;
    }

    setTSaving(true);
    const payload = {
      ...(editingTemplate
        ? {}
        : { templateCode: tForm.templateCode.trim().toUpperCase() }),
      name: tForm.name.trim(),
      version: tForm.version.trim() || '1.0.0',
      supportedModes: tForm.supportedModes,
      agreementSummary: tForm.agreementSummary.trim(),
      isActive: tForm.isActive,
      defaultRules: {
        prizeCalculationFormula: tForm.prizeCalculationFormula,
        requireZeroArrears: tForm.requireZeroArrears,
        allowDuplicateWinners: tForm.allowDuplicateWinners,
        minAuctionDiscountPercent: Number(tForm.minAuctionDiscountPercent || 5),
        maxAuctionDiscountPercent: Number(tForm.maxAuctionDiscountPercent || 30),
      },
    };

    try {
      if (editingTemplate) {
        await adminApi.updateTemplate(editingTemplate._id, payload);
        setFeedback(`Updated scheme template "${payload.name}".`);
      } else {
        await adminApi.createTemplate(payload);
        setFeedback(`Created scheme template "${payload.name}".`);
      }
      setTModalOpen(false);
      await loadAll();
    } catch (err) {
      setTError(err.message);
    } finally {
      setTSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl">
            Jurisdiction Rules &amp; Scheme Templates
          </h2>
          <p className="text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
            Configure regional mode permissions, commission caps, and reusable scheme rule templates.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 self-start">
          <button
            onClick={openNewJurisdiction}
            className="kc-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            <Plus className="w-4 h-4" />
            <span>New Jurisdiction</span>
          </button>
          <button
            onClick={openNewTemplate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-semibold"
            style={{
              borderColor: 'var(--kc-primary-green)',
              color: 'var(--kc-primary-green)',
              backgroundColor: 'var(--kc-light-green)',
            }}
          >
            <Plus className="w-4 h-4" />
            <span>New Template</span>
          </button>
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
                className="p-4 rounded-xl border space-y-3 flex flex-col justify-between"
                style={{ borderColor: 'var(--kc-border)', backgroundColor: 'var(--kc-card-muted)' }}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num font-bold text-sm text-[#166534]">
                      {j.jurisdictionCode}
                    </span>
                    <div className="flex items-center gap-2">
                      <StatusBadge value={j.isActive ? 'ACTIVE' : 'SUSPENDED'} />
                      <button
                        onClick={() => openEditJurisdiction(j)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-semibold hover:opacity-85"
                        style={{
                          borderColor: 'var(--kc-border)',
                          backgroundColor: 'var(--kc-card)',
                        }}
                        title={`Edit ${j.jurisdictionCode}`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    </div>
                  </div>
                  <div className="font-semibold text-sm">{j.name}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(j.permittedModes || []).map((m) => (
                      <StatusBadge key={m} value={m} />
                    ))}
                  </div>
                </div>
                <div className="text-xs space-y-1 pt-2 border-t" style={{ borderColor: 'var(--kc-border)', color: 'var(--kc-secondary-text)' }}>
                  <div>Max Commission: {j.maxCommissionPercent}%</div>
                  {j.regulatoryNotes && <div>{j.regulatoryNotes}</div>}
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
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-xs font-bold text-[#166534]">
                  {tpl.templateCode} · v{tpl.version}
                </span>
                <div className="flex items-center gap-1.5">
                  {tpl.supportedModes.map((m) => (
                    <StatusBadge key={m} value={m} />
                  ))}
                  <button
                    onClick={() => openEditTemplate(tpl)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-semibold hover:opacity-85 ml-1"
                    style={{
                      borderColor: 'var(--kc-border)',
                      backgroundColor: 'var(--kc-card-muted)',
                    }}
                    title={`Edit ${tpl.templateCode}`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm">{tpl.name}</span>
                {tpl.isActive === false && <StatusBadge value="SUSPENDED" />}
              </div>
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

      {/* Jurisdiction Edit / Create Modal */}
      {jModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="kc-card w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">
                {editingJurisdiction
                  ? `Edit Jurisdiction ${editingJurisdiction.jurisdictionCode}`
                  : 'Create Jurisdiction Rule'}
              </h3>
              <button onClick={() => setJModalOpen(false)} className="p-1.5 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            {jError && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium">
                {jError}
              </div>
            )}

            <form onSubmit={handleSaveJurisdiction} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Jurisdiction Code</label>
                  <input
                    type="text"
                    disabled={Boolean(editingJurisdiction)}
                    value={jForm.jurisdictionCode}
                    onChange={(e) =>
                      setJForm((f) => ({ ...f, jurisdictionCode: e.target.value }))
                    }
                    placeholder="IN-MH"
                    className="kc-input w-full disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Max Commission (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="20"
                    value={jForm.maxCommissionPercent}
                    onChange={(e) =>
                      setJForm((f) => ({ ...f, maxCommissionPercent: e.target.value }))
                    }
                    className="kc-input w-full"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Region Name</label>
                <input
                  type="text"
                  value={jForm.name}
                  onChange={(e) => setJForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Kerala (Chit / Kuri Regulated)"
                  className="kc-input w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Permitted Modes</label>
                <div className="flex flex-wrap gap-3">
                  {ALL_MODES.map((mode) => (
                    <label
                      key={mode}
                      className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer px-3 py-1.5 rounded-lg border"
                      style={{ borderColor: 'var(--kc-border)' }}
                    >
                      <input
                        type="checkbox"
                        checked={jForm.permittedModes.includes(mode)}
                        onChange={() => toggleJMode(mode)}
                      />
                      <span>{mode}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Regulatory Notes</label>
                <textarea
                  rows={2}
                  value={jForm.regulatoryNotes}
                  onChange={(e) => setJForm((f) => ({ ...f, regulatoryNotes: e.target.value }))}
                  className="kc-input w-full"
                />
              </div>

              <div className="flex flex-wrap gap-4 text-xs font-semibold">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={jForm.isActive}
                    onChange={(e) => setJForm((f) => ({ ...f, isActive: e.target.checked }))}
                  />
                  <span>Active Region</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setJModalOpen(false)}
                  className="px-4 py-2 rounded-xl border text-xs font-semibold"
                  style={{ borderColor: 'var(--kc-border)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={jSaving}
                  className="kc-btn-primary px-5 py-2 text-xs"
                >
                  {jSaving ? 'Saving...' : 'Save Jurisdiction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Template Edit / Create Modal */}
      {tModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="kc-card w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">
                {editingTemplate
                  ? `Edit Template ${editingTemplate.templateCode}`
                  : 'Create Scheme Template'}
              </h3>
              <button onClick={() => setTModalOpen(false)} className="p-1.5 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            {tError && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium">
                {tError}
              </div>
            )}

            <form onSubmit={handleSaveTemplate} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Template Code</label>
                  <input
                    type="text"
                    disabled={Boolean(editingTemplate)}
                    value={tForm.templateCode}
                    onChange={(e) => setTForm((f) => ({ ...f, templateCode: e.target.value }))}
                    placeholder="KURI-CUSTOM-V1"
                    className="kc-input w-full disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Version</label>
                  <input
                    type="text"
                    value={tForm.version}
                    onChange={(e) => setTForm((f) => ({ ...f, version: e.target.value }))}
                    placeholder="1.0.0"
                    className="kc-input w-full"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Template Name</label>
                <input
                  type="text"
                  value={tForm.name}
                  onChange={(e) => setTForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Standard Monthly Lucky Draw Kuri"
                  className="kc-input w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Supported Modes</label>
                <div className="flex flex-wrap gap-3">
                  {ALL_MODES.map((mode) => (
                    <label
                      key={mode}
                      className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer px-3 py-1.5 rounded-lg border"
                      style={{ borderColor: 'var(--kc-border)' }}
                    >
                      <input
                        type="checkbox"
                        checked={tForm.supportedModes.includes(mode)}
                        onChange={() => toggleTMode(mode)}
                      />
                      <span>{mode}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Agreement Summary</label>
                <textarea
                  rows={2}
                  value={tForm.agreementSummary}
                  onChange={(e) => setTForm((f) => ({ ...f, agreementSummary: e.target.value }))}
                  className="kc-input w-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Prize Formula</label>
                  <select
                    value={tForm.prizeCalculationFormula}
                    onChange={(e) =>
                      setTForm((f) => ({ ...f, prizeCalculationFormula: e.target.value }))
                    }
                    className="kc-input w-full"
                  >
                    <option value="FIXED_POOL">FIXED_POOL</option>
                    <option value="DISCOUNT_DIVIDEND">DISCOUNT_DIVIDEND</option>
                    <option value="FIXED_DEDUCTION_DIVIDEND">FIXED_DEDUCTION_DIVIDEND</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Min Discount (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={tForm.minAuctionDiscountPercent}
                    onChange={(e) =>
                      setTForm((f) => ({ ...f, minAuctionDiscountPercent: e.target.value }))
                    }
                    className="kc-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Max Discount (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={tForm.maxAuctionDiscountPercent}
                    onChange={(e) =>
                      setTForm((f) => ({ ...f, maxAuctionDiscountPercent: e.target.value }))
                    }
                    className="kc-input w-full"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs font-semibold">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tForm.requireZeroArrears}
                    onChange={(e) =>
                      setTForm((f) => ({ ...f, requireZeroArrears: e.target.checked }))
                    }
                  />
                  <span>Require Zero Arrears</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tForm.allowDuplicateWinners}
                    onChange={(e) =>
                      setTForm((f) => ({ ...f, allowDuplicateWinners: e.target.checked }))
                    }
                  />
                  <span>Allow Duplicate Winners</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tForm.isActive}
                    onChange={(e) => setTForm((f) => ({ ...f, isActive: e.target.checked }))}
                  />
                  <span>Active Template</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTModalOpen(false)}
                  className="px-4 py-2 rounded-xl border text-xs font-semibold"
                  style={{ borderColor: 'var(--kc-border)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={tSaving}
                  className="kc-btn-primary px-5 py-2 text-xs"
                >
                  {tSaving ? 'Saving...' : 'Save Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
