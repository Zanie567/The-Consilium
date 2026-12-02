const STYLES: Record<string, string> = {
  DRAFT: 'text-muted border-rule',
  SCHEDULED: 'text-info border-rule',
  SENDING: 'text-warn border-warn',
  SENT: 'text-ok border-rule',
  FAILED: 'text-error border-rule',
  BLOCKED: 'text-error border-rule',
  CANCELLED: 'text-muted border-rule',
  SKIPPED: 'text-muted border-rule',
}

const LABELS: Record<string, string> = {
  DRAFT: 'Draft: awaiting approval',
  SCHEDULED: 'Approved and scheduled',
  SENDING: 'Sending',
  SENT: 'Sent',
  FAILED: 'Failed',
  BLOCKED: 'Blocked by safety check',
  CANCELLED: 'Cancelled',
  SKIPPED: 'Skipped',
}

export function CampaignStatus({ status, compact = false }: { status: string; compact?: boolean }) {
  return (
    <span className={`inline-flex items-center border px-2 py-0.5 text-meta font-bold whitespace-nowrap ${STYLES[status] ?? STYLES.DRAFT}`}>
      {compact ? status.charAt(0) + status.slice(1).toLowerCase() : LABELS[status] ?? status}
    </span>
  )
}

export function KindBadge({ kind }: { kind: string }) {
  return (
    <span className="button button--primary">
      {kind === 'WEEKLY' ? 'Weekly' : 'Alert'}
    </span>
  )
}
