/** How an article's status reads in the portal: a word in sentence case, never the raw enum. */
const LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  PENDING_REVIEW: 'Pending review',
  PUBLISHED: 'Published',
  SCHEDULED: 'Scheduled',
  ARCHIVED: 'Archived',
  REJECTED: 'Revisions requested',
}

export function articleStatusLabel(status: string): string {
  if (LABELS[status]) return LABELS[status]
  const words = status.replaceAll('_', ' ').toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}
