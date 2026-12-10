import { Check, Crown, Edit3, Plus, Power, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { adminApi } from '../services/api.js';

const EMPTY_FORM = {
  planCode: '',
  name: '',
  description: '',
  price: '0',
  currency: 'INR',
  billingCycle: 'MONTHLY',
  maxActiveSchemes: '5',
  maxMembersPerScheme: '50',
  luckyDrawEnabled: true,
  pdfReportsEnabled: true,
  featuresText: '',
  isPopular: false,
  isActive: true,
};

export function PremiumPlansPage() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  async function loadPlans() {
    setLoading(true);
    try {
      const res = await adminApi.listPlans();
      setPlans(res.data.plans || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPlans();
  }, []);

  function openCreateModal() {
    setEditingPlan(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setErrorMsg('');
    setModalOpen(true);
  }

  function openEditModal(plan) {
    setEditingPlan(plan);
    setForm({
      planCode: plan.planCode,
      name: plan.name,
      description: plan.description || '',
      price: String(plan.price ?? '0'),
      currency: plan.currency || 'INR',
      billingCycle: plan.billingCycle || 'MONTHLY',
      maxActiveSchemes: String(plan.maxActiveSchemes ?? 5),
      maxMembersPerScheme: String(plan.maxMembersPerScheme ?? 50),
      luckyDrawEnabled: plan.luckyDrawEnabled !== false,
      pdfReportsEnabled: plan.pdfReportsEnabled !== false,
      featuresText: (plan.features || []).join('\n'),
      isPopular: Boolean(plan.isPopular),
      isActive: plan.isActive !== false,
    });
    setFormErrors({});
    setErrorMsg('');
    setModalOpen(true);
  }

  function validateForm() {
    const errs = {};
    if (!editingPlan && (!form.planCode.trim() || form.planCode.trim().length < 2)) {
      errs.planCode = 'Plan code must be at least 2 characters';
    }
    if (!form.name.trim() || form.name.trim().length < 2) {
      errs.name = 'Plan name must be at least 2 characters';
    }
    const priceNum = Number(form.price);
    if (Number.isNaN(priceNum) || priceNum < 0) {
      errs.price = 'Price must be 0 or greater';
    }
    const schemesNum = Number(form.maxActiveSchemes);
    if (!Number.isInteger(schemesNum) || schemesNum < -1) {
      errs.maxActiveSchemes = 'Enter integer >= 1 (or -1 for unlimited)';
    }
    const membersNum = Number(form.maxMembersPerScheme);
    if (!Number.isInteger(membersNum) || membersNum < -1) {
      errs.maxMembersPerScheme = 'Enter integer >= 2 (or -1 for unlimited)';
    }
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    const errs = validateForm();
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    const payload = {
      ...(editingPlan ? {} : { planCode: form.planCode.trim().toUpperCase() }),
      name: form.name.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      currency: form.currency.trim().toUpperCase() || 'INR',
      billingCycle: form.billingCycle,
      maxActiveSchemes: Number(form.maxActiveSchemes),
      maxMembersPerScheme: Number(form.maxMembersPerScheme),
      luckyDrawEnabled: form.luckyDrawEnabled,
      pdfReportsEnabled: form.pdfReportsEnabled,
      features: form.featuresText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      isPopular: form.isPopular,
      isActive: form.isActive,
    };

    try {
      if (editingPlan) {
        await adminApi.updatePlan(editingPlan._id, payload);
        setFeedback(`Updated premium plan "${payload.name}".`);
      } else {
        await adminApi.createPlan(payload);
        setFeedback(`Created premium plan "${payload.name}".`);
      }
      setModalOpen(false);
      await loadPlans();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(plan) {
    setFeedback('');
    try {
      await adminApi.updatePlan(plan._id, { isActive: !plan.isActive });
      setFeedback(
        `Plan "${plan.name}" is now ${!plan.isActive ? 'ACTIVE' : 'INACTIVE'}.`
      );
      await loadPlans();
    } catch (err) {
      setFeedback(err.message);
    }
  }

  async function handleDelete(plan) {
    setFeedback('');
    try {
      await adminApi.deletePlan(plan._id);
      setFeedback(`Deleted premium plan "${plan.name}".`);
      await loadPlans();
    } catch (err) {
      setFeedback(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl flex items-center gap-2">
            <Crown className="w-6 h-6 text-[#166534]" />
            <span>Premium Plans Management</span>
          </h2>
          <p className="text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
            Create, configure, activate, or remove subscription tiers for Chitty Hosts.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="kc-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs self-start"
        >
          <Plus className="w-4 h-4" />
          <span>New Premium Plan</span>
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

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="kc-card p-6 h-64 animate-pulse" />
          ))}
        </div>
      ) : plans.length === 0 ? (
        <div className="kc-card p-8 text-center text-sm" style={{ color: 'var(--kc-secondary-text)' }}>
          No premium plans configured yet. Click &ldquo;New Premium Plan&rdquo; to create one.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {plans.map((plan) => (
            <div
              key={plan._id}
              className="kc-card p-6 flex flex-col justify-between gap-5"
              style={
                plan.isPopular
                  ? { borderColor: '#22C55E', boxShadow: '0 8px 28px rgba(22, 101, 52, 0.12)' }
                  : undefined
              }
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono-num text-[11px] font-bold text-[#15803D]">
                      {plan.planCode}
                    </div>
                    <h3 className="font-display font-bold text-lg mt-0.5">{plan.name}</h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {plan.isPopular && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#BEF264] text-[#14452F]">
                        POPULAR
                      </span>
                    )}
                    <StatusBadge value={plan.isActive ? 'ACTIVE' : 'SUSPENDED'} />
                  </div>
                </div>

                <div>
                  <span className="font-display font-extrabold text-3xl font-mono-num">
                    ₹{Number(plan.price || 0).toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs ml-1.5" style={{ color: 'var(--kc-secondary-text)' }}>
                    / {plan.billingCycle}
                  </span>
                </div>

                {plan.description && (
                  <p className="text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                    {plan.description}
                  </p>
                )}

                <div
                  className="p-3 rounded-xl border text-xs space-y-1 font-mono-num"
                  style={{ borderColor: 'var(--kc-border)', backgroundColor: 'var(--kc-card-muted)' }}
                >
                  <div>
                    Max Schemes:{' '}
                    <strong>{plan.maxActiveSchemes === -1 ? 'Unlimited' : plan.maxActiveSchemes}</strong>
                  </div>
                  <div>
                    Max Members / Scheme:{' '}
                    <strong>
                      {plan.maxMembersPerScheme === -1 ? 'Unlimited' : plan.maxMembersPerScheme}
                    </strong>
                  </div>
                </div>

                <ul className="space-y-1.5 text-xs">
                  {(plan.features || []).map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#166534] shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--kc-border)' }}>
                <button
                  onClick={() => openEditModal(plan)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold"
                  style={{ borderColor: 'var(--kc-border)' }}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleToggleActive(plan)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold"
                    style={{ borderColor: 'var(--kc-border)' }}
                    title={plan.isActive ? 'Deactivate plan' : 'Activate plan'}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{plan.isActive ? 'Disable' : 'Enable'}</span>
                  </button>
                  <button
                    onClick={() => handleDelete(plan)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FEE2E2] hover:bg-[#FECACA] text-[#B91C1C] text-xs font-semibold"
                    title="Delete plan"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="kc-card w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">
                {editingPlan ? `Edit ${editingPlan.planCode}` : 'Create Premium Plan'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Plan Code</label>
                  <input
                    type="text"
                    disabled={Boolean(editingPlan)}
                    value={form.planCode}
                    onChange={(e) => setForm((f) => ({ ...f, planCode: e.target.value }))}
                    placeholder="GROWTH_PRO"
                    className="kc-input w-full disabled:opacity-60"
                  />
                  {formErrors.planCode && (
                    <p className="text-[11px] text-[#DC2626] mt-1">{formErrors.planCode}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Plan Name</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Growth Pro"
                    className="kc-input w-full"
                  />
                  {formErrors.name && (
                    <p className="text-[11px] text-[#DC2626] mt-1">{formErrors.name}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Short plan summary..."
                  className="kc-input w-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                    className="kc-input w-full"
                  />
                  {formErrors.price && (
                    <p className="text-[11px] text-[#DC2626] mt-1">{formErrors.price}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Billing Cycle</label>
                  <select
                    value={form.billingCycle}
                    onChange={(e) => setForm((f) => ({ ...f, billingCycle: e.target.value }))}
                    className="kc-input w-full"
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="QUARTERLY">Quarterly</option>
                    <option value="YEARLY">Yearly</option>
                    <option value="LIFETIME">Lifetime</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Max Active Schemes (-1 = Unlimited)
                  </label>
                  <input
                    type="number"
                    value={form.maxActiveSchemes}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, maxActiveSchemes: e.target.value }))
                    }
                    className="kc-input w-full"
                  />
                  {formErrors.maxActiveSchemes && (
                    <p className="text-[11px] text-[#DC2626] mt-1">
                      {formErrors.maxActiveSchemes}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Max Members / Scheme (-1 = Unlimited)
                  </label>
                  <input
                    type="number"
                    value={form.maxMembersPerScheme}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, maxMembersPerScheme: e.target.value }))
                    }
                    className="kc-input w-full"
                  />
                  {formErrors.maxMembersPerScheme && (
                    <p className="text-[11px] text-[#DC2626] mt-1">
                      {formErrors.maxMembersPerScheme}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Features (one per line)
                </label>
                <textarea
                  rows={3}
                  value={form.featuresText}
                  onChange={(e) => setForm((f) => ({ ...f, featuresText: e.target.value }))}
                  placeholder={'Up to 25 active schemes\nServer-side Lucky Draw\nPDF & CSV Reports'}
                  className="kc-input w-full"
                />
              </div>

              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.luckyDrawEnabled}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, luckyDrawEnabled: e.target.checked }))
                    }
                    className="accent-[#166534] w-4 h-4"
                  />
                  <span>Lucky Draw Enabled</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.pdfReportsEnabled}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, pdfReportsEnabled: e.target.checked }))
                    }
                    className="accent-[#166534] w-4 h-4"
                  />
                  <span>PDF Certificates Enabled</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isPopular}
                    onChange={(e) => setForm((f) => ({ ...f, isPopular: e.target.checked }))}
                    className="accent-[#166534] w-4 h-4"
                  />
                  <span>Mark as Popular</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                    className="accent-[#166534] w-4 h-4"
                  />
                  <span>Plan Active</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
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
                  {submitting
                    ? 'Saving...'
                    : editingPlan
                    ? 'Save Plan Changes'
                    : 'Create Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
