'use client'

import { useEffect, useRef, useState } from 'react'

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  /** `danger` styles the confirm button red (taking something down). */
  tone?: 'default' | 'danger'
  busy?: boolean
  /** When set, the confirm button stays disabled until this exact text is typed. */
  requirePhrase?: string
  onConfirm: () => void
  onCancel: () => void
}

/**
 * A modal yes/no for actions that change what the public sees. Focus starts on Cancel so a
 * stray Enter or a double-click cannot confirm; Escape cancels; the confirm button is disabled
 * while the action is running so a repeated click cannot send it twice.
 */
export function ConfirmDialog({ open, title, message, confirmLabel, tone = 'default', busy, requirePhrase, onConfirm, onCancel }: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [typed, setTyped] = useState('')
  const phraseOk = requirePhrase === undefined || typed.trim() === requirePhrase.trim()

  useEffect(() => { if (!open) setTyped('') }, [open])

  useEffect(() => {
    if (!open) return
    cancelRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[260] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel() }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message" className="w-full max-w-sm border border-rule-strong bg-[var(--bg-elevated)] p-6">
        <h2 id="confirm-title" className="mb-2 text-lg font-bold text-[var(--fg)] font-serif">{title}</h2>
        <p id="confirm-message" className={`${requirePhrase === undefined ? 'mb-6' : 'mb-3'} text-sm text-[var(--fg-muted)]`}>{message}</p>
        {requirePhrase !== undefined && (
          <div className="mb-6">
            <label htmlFor="confirm-phrase" className="mb-1 block text-xs text-[var(--fg-muted)]">
              Type <strong className="text-[var(--fg)]">{requirePhrase}</strong> to confirm
            </label>
            <input
              id="confirm-phrase"
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              disabled={busy}
              className="w-full border border-rule bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] focus:border-ink focus:outline-none"
            />
          </div>
        )}
        <div className="flex justify-end gap-3">
          <button ref={cancelRef} type="button" onClick={onCancel} disabled={busy} className="button disabled:opacity-50">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || !phraseOk}
            className={`button disabled:opacity-60 ${tone === 'danger' ? 'border-[#9b1c1c] bg-[#9b1c1c] text-white hover:bg-[#7f1616]' : 'button--primary'}`}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
