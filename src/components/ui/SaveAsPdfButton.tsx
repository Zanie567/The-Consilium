'use client'

import { Tooltip } from '@/components/ui/Tooltip'

interface SaveAsPdfButtonProps {
  title: string
}

export function SaveAsPdfButton({ title }: SaveAsPdfButtonProps) {
  const handleSave = () => {
    const prev = document.title
    document.title = title
    window.print()
    // Restore after a tick (print dialog is sync-blocking in most browsers)
    setTimeout(() => { document.title = prev }, 500)
  }

  return (
    <Tooltip content="Save this article as a PDF file">
      <button
        onClick={handleSave}
        aria-label="Save article as PDF"
        className="no-print min-h-6 font-sans text-[length:var(--step--1)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:underline underline-offset-2"
      >
        <span>Save PDF</span>
      </button>
    </Tooltip>
  )
}
