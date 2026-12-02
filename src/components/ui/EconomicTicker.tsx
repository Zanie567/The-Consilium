'use client'

/**
 * EconomicTicker - FT-style continuously scrolling bar of market and macro data.
 *
 * Data comes from two internal routes, both cached at the edge:
 *   /api/ticker/markets - delayed index, FX and gold quotes
 *   /api/ticker/macro   - latest published macroeconomic observations
 *
 * The bar renders only what those routes return. There is no placeholder data:
 * an instrument that is unavailable or stale is simply absent, so a number on
 * screen is always a real reading. Freshness is re-checked here as well as on
 * the server, so a long-lived CDN response cannot resurrect an old quote.
 *
 * Arrows: indices, FX and gold use the provider's change against the previous
 * session close; macro series compare against the preceding observation.
 */

import { useEffect, useState } from 'react'
import {
  MARKET_MAX_AGE_MS,
  isFresh,
  type MarketQuote,
} from '@/lib/marketData'
import {
  MACRO_SERIES,
  isObservationFresh,
  type MacroObservation,
} from '@/lib/macroData'

const MARKETS_REFRESH_MS = 15 * 60 * 1000

type Dir = 'up' | 'down' | 'flat'

// Theme tokens (globals.css) chosen to pass AA on the page background in both themes.
const UP_COLOR = 'var(--ticker-pos)'
const DOWN_COLOR = 'var(--ticker-neg)'
const FLAT_COLOR = 'var(--fg-faint)'

function arrowColor(d: Dir) {
  if (d === 'up') return UP_COLOR
  if (d === 'down') return DOWN_COLOR
  return FLAT_COLOR
}

function arrowSymbol(d: Dir) {
  if (d === 'up') return '▲'
  if (d === 'down') return '▼'
  return '▶'
}

function directionOf(change: number | null | undefined): Dir {
  if (change == null || change === 0) return 'flat'
  return change > 0 ? 'up' : 'down'
}

interface DisplayItem {
  key: string
  label: string
  value: string
  direction: Dir
}

const asLevel = (value: number) => Math.round(value).toLocaleString('en-GB')

export function buildDisplayItems(
  quotes: MarketQuote[],
  observations: MacroObservation[],
  now: number = Date.now(),
): DisplayItem[] {
  const items: DisplayItem[] = []

  for (const quote of quotes) {
    if (!isFresh(quote.asOf, MARKET_MAX_AGE_MS, now)) continue
    const d = directionOf(quote.changePercent)
    const arrow = arrowSymbol(d)
    // Indices carry their day's move; FX and gold show the level and direction
    // only, as they always have.
    const value = quote.kind === 'index' && quote.changePercent != null
      ? `${asLevel(quote.value)}  ${arrow} ${Math.abs(quote.changePercent).toFixed(2)}%`
      : quote.kind === 'fx'
        ? `${quote.value.toFixed(4)}  ${arrow}`
        : `${asLevel(quote.value)}  ${arrow}`
    items.push({ key: quote.label, label: quote.label, value, direction: d })
  }

  for (const observation of observations) {
    const cadence = MACRO_SERIES.find((s) => s.label === observation.label)?.cadence
    if (cadence && !isObservationFresh(observation.observationDate, cadence, now)) continue
    const d = observation.previousValue == null
      ? 'flat'
      : directionOf(observation.value - observation.previousValue)
    const formatted = observation.unit === 'YOY'
      ? `${observation.value.toFixed(1)}% YOY`
      : `${observation.value.toFixed(2)}%`
    items.push({
      key: observation.label,
      label: observation.label,
      value: `${formatted}  ${arrowSymbol(d)}`,
      direction: d,
    })
  }

  return items
}

function Item({ item }: { item: DisplayItem }) {
  const color = arrowColor(item.direction)
  const arrowIdx = item.value.lastIndexOf('  ')
  const mainText = arrowIdx >= 0 ? item.value.slice(0, arrowIdx) : item.value
  const arrowText = arrowIdx >= 0 ? item.value.slice(arrowIdx).trim() : ''
  const glyph = arrowText.slice(0, 1)
  const change = arrowText.slice(1)

  return (
    <li className="shrink-0 whitespace-nowrap">
      <span className="text-[var(--fg-muted)]">{item.label}</span>{' '}
      <span className="text-[var(--fg)] tabular-nums">{mainText}</span>
      {arrowText && (
        <>
          {' '}
          <span style={{ color }} className="tabular-nums">
            {/* The triangle is a picture of the direction; say it in words for screen readers. */}
            <span aria-hidden>{glyph}</span>
            <span className="sr-only">{item.direction === 'up' ? 'up' : item.direction === 'down' ? 'down' : 'unchanged'}</span>
            {change}
          </span>
        </>
      )}
    </li>
  )
}

export function EconomicTicker() {
  const [quotes, setQuotes] = useState<MarketQuote[]>([])
  const [observations, setObservations] = useState<MacroObservation[]>([])
  // Market quotes move through the day; macro observations are published at
  // most daily, so they are read once per page rather than polled.
  useEffect(() => {
    let cancelled = false

    async function loadMarkets() {
      try {
        const res = await fetch('/api/ticker/markets')
        if (!res.ok) return
        const body = await res.json()
        if (!cancelled && Array.isArray(body?.quotes)) setQuotes(body.quotes)
      } catch { /* leave the previous values in place */ }
    }

    async function loadMacro() {
      try {
        const res = await fetch('/api/ticker/macro')
        if (!res.ok) return
        const body = await res.json()
        if (!cancelled && Array.isArray(body?.observations)) setObservations(body.observations)
      } catch { /* leave the previous values in place */ }
    }

    loadMarkets()
    loadMacro()
    const id = setInterval(loadMarkets, MARKETS_REFRESH_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  const items = buildDisplayItems(quotes, observations)

  // A still row of figures, like a paper's markets box. It used to scroll as a marquee, which
  // keyboard and touch readers could not pause (WCAG 2.2.2) and which signalled "live" without
  // the figures being any more current. Narrow screens scroll it sideways by hand.
  return (
    <div role="region" aria-label="Economic data ticker" className="page-wrap">
      {/* `relative` makes the scroller the containing block of the items' sr-only words (which are
          absolutely positioned). Without it they escaped the scroller and widened the whole page in
          mobile WebKit (tests/e2e/wf-ticker.spec.ts, iPhone at 375px). */}
      <div data-ticker-scroller className="relative overflow-x-auto border-b border-[var(--rule)] [scrollbar-width:none]">
        <div className="flex w-max items-baseline gap-4 py-2 font-sans text-[length:var(--step--1)]">
          <span className="shrink-0 font-semibold text-[var(--fg)]">Markets</span>
          <ul className="flex items-baseline gap-5">
            {items.map((item) => <Item key={item.key} item={item} />)}
          </ul>
        </div>
      </div>
    </div>
  )
}
