const VARIANT_STYLES = {
  APPROVED: { bg: '#DCFCE7', text: '#166534', border: '#BBF7D0' },
  ACTIVE: { bg: '#DCFCE7', text: '#166534', border: '#BBF7D0' },
  VERIFIED: { bg: '#DCFCE7', text: '#166534', border: '#BBF7D0' },
  FINALIZED: { bg: '#DCFCE7', text: '#15803D', border: '#BBF7D0' },
  DRAW: { bg: '#DCFCE7', text: '#166534', border: '#BBF7D0' },
  AUCTION: { bg: '#F0FDF4', text: '#15803D', border: '#86EFAC' },
  HYBRID: { bg: '#ECFDF5', text: '#047857', border: '#A7F3D0' },
  PENDING: { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' },
  PENDING_APPROVAL: { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' },
  PENDING_REVIEW: { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' },
  PENDING_SUPER_ADMIN: { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' },
  SUSPENDED: { bg: '#FEE2E2', text: '#B91C1C', border: '#FECACA' },
  REJECTED: { bg: '#FEE2E2', text: '#B91C1C', border: '#FECACA' },
  REVOKED: { bg: '#FEE2E2', text: '#B91C1C', border: '#FECACA' },
  CANCELLED: { bg: '#FEE2E2', text: '#B91C1C', border: '#FECACA' },
  DRAFT: { bg: '#F1F5F9', text: '#475569', border: '#CBD5E1' },
};

export function StatusBadge({ value }) {
  const normalized = String(value || 'UNKNOWN').toUpperCase();
  const style = VARIANT_STYLES[normalized] || VARIANT_STYLES.DRAFT;

  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold tracking-wide"
      style={{
        backgroundColor: style.bg,
        color: style.text,
        border: `1px solid ${style.border}`,
      }}
    >
      {normalized.replaceAll('_', ' ')}
    </span>
  );
}
