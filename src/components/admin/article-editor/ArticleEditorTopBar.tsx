'use client'

import Link from 'next/link'
import { Moon, Sun } from 'lucide-react'
import { STATUS_COLOURS, STATUS_LABELS } from './constants'
import type { ArticleEditorController } from './types'

interface ArticleEditorTopBarProps {
  editor: ArticleEditorController
}

export function ArticleEditorTopBar({ editor }: ArticleEditorTopBarProps) {
  const { actions } = editor

  return (
    <div style={{ top: 'var(--testing-banner-height, 0px)' }} className="fixed top-0 left-0 md:left-12 lg:left-[220px] right-0 z-50 h-12 bg-[var(--bg-elevated)] border-b border-rule flex items-center pl-[52px] md:pl-3 pr-3 gap-2">
      <button
        onClick={() => void actions.handleBack()}
        className="p-1.5 text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] hover:text-ink transition-colors shrink-0"
        aria-label="Back to articles"
      >Articles</button>

      <input
        type="text"
        value={editor.title}
        onChange={(event) => actions.updateTitle(event.target.value)}
        disabled={!editor.canEdit}
        placeholder="Untitled document"
        className="flex-1 min-w-0 bg-transparent border-none outline-none placeholder:text-[var(--fg-faint)] disabled:opacity-60 text-[var(--fg)] text-base"
      />

      <span className={`hidden sm:inline-flex shrink-0 items-center text-meta font-semibold ${STATUS_COLOURS[editor.status] ?? STATUS_COLOURS.DRAFT}`}>
        {STATUS_LABELS[editor.status] ?? editor.status}
      </span>

      <div className="shrink-0 flex items-center gap-1 min-w-[70px] justify-end">
        {editor.saveStatus === 'saving' && (
          <span className="text-meta text-[var(--fg-faint)]">Saving...</span>
        )}
        {editor.saveStatus === 'saved' && (
          <span
            className={`flex items-center gap-1 text-meta text-[var(--fg-faint)] transition-opacity duration-1000 ${editor.savedVisible ? 'opacity-100' : 'opacity-0'}`}
          >
            Saved
          </span>
        )}
        {editor.saveStatus === 'error' && (
          <span
            className="text-meta text-error max-w-[110px] sm:max-w-[150px] truncate"
            title={editor.error?.message}
          >
            {editor.error?.label ?? 'Save failed'}
          </span>
        )}
      </div>

      {editor.articleId && editor.status === 'PUBLISHED' && (
        <a
          href={`/articles/${editor.savedSlug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden md:inline-flex shrink-0 items-center gap-1 text-[var(--fg-muted)] text-meta px-2.5 h-8 border border-rule hover:border-ink hover:text-ink transition-colors"
        >
          
          View live
        </a>
      )}

      {editor.themeMounted && (
        <button
          onClick={() => actions.setTheme(editor.isDark ? 'light' : 'dark')}
          aria-label={editor.isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="shrink-0 p-1.5 text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] hover:text-ink transition-colors"
        >
          {editor.isDark ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      )}

      <button
        onClick={() => actions.setTutorialOpen(true)}
        aria-label="Open editor tutorial"
        className="shrink-0 w-7 h-7 rounded-full border border-rule bg-transparent flex items-center justify-center text-meta font-medium text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] hover:text-ink transition-colors"
      >
        ?
      </button>

      {editor.isLive && editor.canPublish && editor.articleId && (
        <Link
          href={`/editorial/articles/${editor.articleId}/corrections`}
          className="hidden md:inline-flex shrink-0 items-center gap-1 text-[var(--fg-muted)] text-meta px-2.5 h-8 border border-rule hover:border-ink hover:text-ink transition-colors"
        >
          
          Manage corrections
        </Link>
      )}

      {editor.canEdit && (
        <button
          onClick={() => void actions.handleSave()}
          disabled={editor.saveStatus === 'saving' || editor.copyEditPending}
          className={`${editor.isLive ? 'inline-flex' : 'hidden sm:inline-flex'} shrink-0 items-center gap-1 text-[var(--fg-muted)] text-meta px-3 h-8 border border-rule hover:border-ink hover:text-ink transition-colors disabled:opacity-50`}
        >
          
          {editor.isLive ? 'Save changes' : 'Save draft'}
        </button>
      )}

      {editor.statusAction && (
        <button
          onClick={() => actions.requestStatusChange(editor.statusAction!.target)}
          disabled={editor.saveStatus === 'saving' || editor.pendingStatus !== null}
          className={`shrink-0 inline-flex items-center gap-1 text-meta font-semibold px-3 h-8 transition-colors disabled:opacity-50 ${
            editor.statusAction.tone === 'schedule'
              ? 'bg-[#1f4f8a] text-white hover:bg-[#183f6e]'
              : editor.statusAction.tone === 'set'
                ? 'border border-rule text-[var(--fg-muted)] hover:border-gold hover:text-gold'
                : 'bg-ink text-paper'
          }`}
        >
          
          {editor.statusAction.label}
        </button>
      )}
      {editor.isWriter && (editor.currentStatus === 'DRAFT' || editor.currentStatus === 'REJECTED') && (
        <button
          onClick={() => void actions.handleSave('PENDING_REVIEW')}
          disabled={editor.saveStatus === 'saving'}
          className="shrink-0 inline-flex items-center gap-1 bg-[#8a5300] text-white text-meta font-semibold px-3 h-8 hover:bg-[#6e4200] transition-colors disabled:opacity-50"
        >
          
          {editor.currentStatus === 'REJECTED' ? 'Resubmit for review' : 'Submit'}
        </button>
      )}

      <button
        onClick={() => actions.setSettingsOpen((current) => !current)}
        className="min-[1100px]:hidden shrink-0 p-1.5 text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] hover:text-ink transition-colors"
        aria-label="Document settings"
      >Settings</button>
    </div>
  )
}
