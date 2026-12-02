/** A role as the portal shows it: a word in sentence case ("Writer"), never the raw enum. */
const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Admin',
  EDITOR: 'Editor',
  WRITER: 'Writer',
  GROWTH: 'Growth',
  READER: 'Reader',
}

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role.charAt(0) + role.slice(1).toLowerCase()
}
