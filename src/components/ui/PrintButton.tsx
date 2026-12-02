'use client'

import { Tooltip } from '@/components/ui/Tooltip'

export function PrintButton() {
  return (
    <Tooltip content="Print or save this article as a PDF">
      <button
        onClick={() => window.print()}
        aria-label="Print article"
        className="no-print min-h-6 font-sans text-[length:var(--step--1)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:underline underline-offset-2"
      >
        <span>Print</span>
      </button>
    </Tooltip>
  )
}
