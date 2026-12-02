import { describe, expect, it } from 'vitest'
import { articleStatusLabel } from '@/lib/articleStatusLabel'

describe('article status presentation', () => {
  it('calls a returned draft revisions requested rather than rejected', () => {
    expect(articleStatusLabel('REJECTED')).toBe('Revisions requested')
  })

  it('does not change the meaning of existing states', () => {
    expect(articleStatusLabel('DRAFT')).toBe('Draft')
    expect(articleStatusLabel('PENDING_REVIEW')).toBe('Pending review')
    expect(articleStatusLabel('PUBLISHED')).toBe('Published')
  })

  it('sets an unknown status in sentence case rather than capitals', () => {
    expect(articleStatusLabel('SOME_NEW_STATE')).toBe('Some new state')
  })
})
