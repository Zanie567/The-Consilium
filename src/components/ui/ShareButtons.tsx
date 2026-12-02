'use client'

import { useEffect, useRef, useState } from 'react'
// Share links are set as words, the way the FT and the Guardian set theirs
// (DIRECTION §0). The aria-labels keep the destination explicit.
interface ShareBtnProps {
  onClick: () => void
  label: string
  children: React.ReactNode
}

const linkClass =
  'min-h-11 sm:min-h-0 inline-flex items-center text-ui text-muted underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-gold'

function ShareBtn({ onClick, label, children }: ShareBtnProps) {
  return (
    <button type="button" onClick={onClick} className={linkClass} aria-label={label}>
      {children}
    </button>
  )
}

export function ShareButtons({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false)

  const [error, setError] = useState('')
  const [nativeAvailable, setNativeAvailable] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    setNativeAvailable(typeof navigator.share === 'function')
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  const share = (platform: string) => {
    const t = encodeURIComponent(title)
    const u = encodeURIComponent(url)
    const urls: Record<string, string> = {
      twitter: `https://twitter.com/intent/tweet?text=${t}&url=${u}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    }
    window.open(urls[platform], '_blank', 'noopener,noreferrer')
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setError('')
      setCopied(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 2200)
    } catch {
      setError('Copy failed. Select and copy the link below.')
    }
  }

  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span className="text-ui font-semibold text-ink select-none">Share</span>
      <ShareBtn onClick={() => share('twitter')} label="Share on X / Twitter">X</ShareBtn>
      <ShareBtn onClick={() => share('facebook')} label="Share on Facebook">Facebook</ShareBtn>
      <ShareBtn onClick={() => share('linkedin')} label="Share on LinkedIn">LinkedIn</ShareBtn>
      <a
        href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}`}
        aria-label="Share by email"
        className={linkClass}
      >
        Email
      </a>
      {nativeAvailable && (
        <ShareBtn
          label="Share article"
          onClick={() => {
            void navigator.share({ title, url }).catch((reason) => {
              if (reason?.name !== 'AbortError')
                setError('Sharing failed. Use one of the links instead.')
            })
          }}
        >
          More
        </ShareBtn>
      )}
      <button
        type="button"
        onClick={copyLink}
        className={linkClass}
        aria-label={copied ? 'Link copied!' : 'Copy link'}
      >
        {copied ? 'Copied' : 'Copy link'}
      </button>
      <span className="sr-only" role="status">
        {copied ? 'Link copied!' : ''}
      </span>
      {error && (
        <div className="w-full text-sm">
          <p role="alert">{error}</p>
          <input
            aria-label="Article link"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
            className="w-full"
          />
        </div>
      )}
    </div>
  )
}
