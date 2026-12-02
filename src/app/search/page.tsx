'use client'

import { useState, useEffect, useRef, useCallback, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { format } from 'date-fns'
import { displayAuthorName } from '@/lib/authorUtils'
import { escapeHtml } from '@/lib/escapeHtml'

interface SearchResult {
  id: string
  title: string
  slug: string
  excerpt: string | null
  snippet: string
  coverImage: string | null
  publishedAt: string | null
  author: { id: string; name: string | null; slug: string | null }
  category: { name: string; slug: string } | null
}

function highlight(text: string, query: string): string {
  // Escape first: `text` is rendered through dangerouslySetInnerHTML, so any HTML
  // in a title/snippet must be neutralised before we inject <mark> around matches.
  const safe = escapeHtml(text)
  if (!query.trim()) return safe
  const tokens = query.trim().split(/\s+/).filter((t) => t.length >= 2)
  if (tokens.length === 0) return safe
  const pattern = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  return safe.replace(new RegExp(`(${pattern})`, 'gi'), '<mark>$1</mark>')
}


function SearchContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const initial = searchParams.get('q') ?? ''

  const [query, setQuery] = useState(initial)
  const [results, setResults] = useState<SearchResult[]>([])
  const [authors, setAuthors] = useState<{ id: string; name: string | null; slug: string | null }[]>([])
  const [topics, setTopics] = useState<{ id: string; name: string; slug: string }[]>([])
  const [error, setError] = useState('')
  const [hasMore, setHasMore] = useState(false)
  const [page, setPage] = useState(1)
  const requestRef = useRef<AbortController | null>(null)
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [resultsKey, setResultsKey] = useState(0)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const doSearch = useCallback(async (q: string, nextPage = 1) => {
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    setError('')
    setResults([]); setAuthors([]); setTopics([]); setHasMore(false)
    if (q.trim().length < 2) { setLoading(false); setSearched(false); return }
    setLoading(true); setSearched(true)
    try {
      const res = await fetch(`/api/search?scope=all&q=${encodeURIComponent(q)}&page=${nextPage}`, { signal: controller.signal })
      if (!res.ok) throw new Error('Search unavailable')
      const data = await res.json()
      if (controller.signal.aborted) return
      setResults(data.articles); setAuthors(data.authors); setTopics(data.topics)
      setHasMore(data.hasMore); setPage(nextPage); setResultsKey(k => k + 1)
    } catch {
      if (!controller.signal.aborted) setError('Search is temporarily unavailable. Please try again.')
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => { setQuery(initial); void doSearch(initial) }, 0)
    return () => { clearTimeout(timer); requestRef.current?.abort() }
  }, [initial, doSearch])

  useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current) }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setQuery(val)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      router.replace(val.trim() ? `/search?q=${encodeURIComponent(val.trim())}` : '/search', {
        scroll: false,
      })

    }, 280)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (debounceRef.current) clearTimeout(debounceRef.current)
    router.replace(query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : '/search', {
      scroll: false,
    })
    if (query.trim() === initial) void doSearch(query)
  }

  return (
    <div className="bg-[var(--bg)]">
      <header className="page-wrap page-head">
        <h1 className="page-title">Search</h1>
        <form onSubmit={handleSubmit} className="mt-5 flex max-w-[40rem] items-end gap-3" role="search">
          <input
            ref={inputRef}
            type="search"
            aria-label="Search articles, authors and topics"
            value={query}
            onChange={handleChange}
            placeholder="Search articles, authors, topics…"
            autoComplete="off"
            spellCheck="false"
            className="w-full bg-transparent border-0 border-b-2 border-[var(--fg)] px-0 py-2 font-serif text-[length:var(--step-2)] text-[var(--fg)] placeholder:text-[var(--fg-faint)] outline-none focus:border-[var(--accent)]"
          />
          <button type="submit" className="button shrink-0">Search</button>
        </form>
      </header>

      {/* Results */}
      <div className="page-wrap pt-6 pb-16">
        <div className="max-w-[48rem]">
        <div role="status" aria-live="polite" className="meta mb-4 min-h-[1.4em]">{loading ? 'Searching…' : ''}</div>
        {error && <div role="alert" className="mb-6">{error} <button type="button" onClick={() => void doSearch(query)} className="text-link">Retry search</button></div>}
        {authors.length > 0 && <section className="mb-6"><h2 className="meta mb-1 font-semibold text-[var(--fg-muted)]">Authors</h2><div className="flex flex-wrap gap-x-5 gap-y-1">{authors.map(author => <Link key={author.id} className="font-serif text-[length:var(--step-1)] underline decoration-[var(--rule-strong)] underline-offset-4 hover:decoration-[var(--accent)]" href={`/author/${author.slug ?? author.id}`}>{author.name}</Link>)}</div></section>}
        {topics.length > 0 && <section className="mb-6"><h2 className="meta mb-1 font-semibold text-[var(--fg-muted)]">Topics</h2><div className="flex flex-wrap gap-x-5 gap-y-1">{topics.map(topic => <Link key={topic.id} className="font-serif text-[length:var(--step-1)] underline decoration-[var(--rule-strong)] underline-offset-4 hover:decoration-[var(--accent)]" href={`/tag/${topic.slug}`}>{topic.name}</Link>)}</div></section>}

        {!searched && query.length < 2 && (
          <p className="text-[var(--fg-muted)] py-6">
            Enter at least two characters to search articles, authors and topics.
          </p>
        )}

        {searched && !loading && !error && results.length === 0 && authors.length === 0 && topics.length === 0 && (
          <div className="py-8">
            <p className="section-heading">
              No results for &ldquo;{query}&rdquo;
            </p>
            <p className="mt-2 text-[var(--fg-muted)]">
              Try different keywords or check your spelling, or{' '}
              <Link href="/archive" className="text-link">browse the archive</Link>.
            </p>
          </div>
        )}

        {results.length > 0 && !loading && (
          <div key={resultsKey}>
            <p className="meta mb-2">
              {results.length} result{results.length !== 1 ? 's' : ''} for &ldquo;{query}&rdquo;
            </p>
            <ol className="story-list">
              {results.map((result) => (
                <li key={result.id}>
                  <article className="flex gap-4 sm:gap-6">
                    <div className="min-w-0 flex-1">
                      {result.category && (
                        <Link href={`/category/${result.category.slug}`} className="kicker inline-block mb-1.5">
                          {result.category.name}
                        </Link>
                      )}
                      <h2 className="story-headline">
                        <Link href={`/articles/${result.slug}`}>
                          <span dangerouslySetInnerHTML={{ __html: highlight(result.title, query) }} />
                        </Link>
                      </h2>
                      <p
                        className="story-standfirst"
                        dangerouslySetInnerHTML={{ __html: highlight(result.snippet, query) }}
                      />
                      <p className="meta mt-2">
                        {result.author.name && (
                          <Link href={`/author/${result.author.slug ?? result.author.id}`} className="text-[var(--fg-muted)] hover:underline">
                            {displayAuthorName(result.author.name)}
                          </Link>
                        )}
                        {result.author.name && result.publishedAt && <span aria-hidden> · </span>}
                        {result.publishedAt && <span>{format(new Date(result.publishedAt), 'd MMMM yyyy')}</span>}
                      </p>
                    </div>
                    {result.coverImage && (
                      <Link href={`/articles/${result.slug}`} tabIndex={-1} aria-hidden className="story-picture relative block aspect-[4/3] w-24 shrink-0 self-start sm:w-36">
                        <Image src={result.coverImage} alt="" fill className="object-cover" sizes="144px" />
                      </Link>
                    )}
                  </article>
                </li>
              ))}
            </ol>
          </div>
        )}
        {!loading && (page > 1 || hasMore) && <nav aria-label="Search pagination" className="flex gap-6 mt-6 border-t border-[var(--rule)] pt-4">
          {page > 1 && <button onClick={() => void doSearch(query, page - 1)} className="text-link">Previous results</button>}
          {hasMore && <button onClick={() => void doSearch(query, page + 1)} className="text-link">Next results</button>}
        </nav>}
        </div>
      </div>
    </div>
  )
}

export default function SearchPage() {
  return (
    <Suspense>
      <SearchContent />
    </Suspense>
  )
}
