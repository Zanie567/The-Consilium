export const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  PENDING_REVIEW: 'Pending Review',
  PUBLISHED: 'Published',
  SCHEDULED: 'Scheduled',
  ARCHIVED: 'Archived',
  REJECTED: 'Revisions requested',
}

export const STATUS_COLOURS: Record<string, string> = {
  DRAFT: 'text-[var(--fg-muted)] border-rule',
  PENDING_REVIEW: 'text-warn border-rule',
  PUBLISHED: 'text-ok border-rule',
  SCHEDULED: 'text-info border-rule',
  ARCHIVED: 'text-[var(--fg-faint)] border-rule',
  REJECTED: 'text-warn border-rule',
}
