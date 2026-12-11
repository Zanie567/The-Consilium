/**
 * A page cached at the CDN is one copy served to everybody, so a signed-out request can only receive
 * a signed-in render if the render was able to see who was asking. This walks every server module
 * each cached page pulls in and fails if any of them can: the session, cookies or request headers.
 * Client components are skipped: they run in the visitor's own browser.
 *
 * tests/cached-pages/ checks the same promise against a running production build.
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(process.cwd(), 'src')

const CACHED_PAGES = [
  'src/app/(home)/home-section/[category]/page.tsx',
  'src/app/articles/[slug]/page.tsx',
  'src/app/category/[slug]/page.tsx',
  'src/app/tag/[slug]/page.tsx',
  'src/app/team/[[...view]]/page.tsx',
  'src/app/archive/[[...view]]/page.tsx',
  'src/app/author/[slug]/page.tsx',
]

const VIEWER_MODULES = ['next/headers', 'next-auth', 'next-auth/next', 'next-auth/jwt', '@/lib/auth']
const VIEWER_CALLS = [/\bgetServerSession\s*\(/, /\bcookies\s*\(\)/, /\bheaders\s*\(\)/, /\bdraftMode\s*\(/, /\bgetToken\s*\(/]

const stripComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

function resolveLocal(from: string, specifier: string): string | null {
  const base = specifier.startsWith('@/') ? join(SRC, specifier.slice(2))
    : specifier.startsWith('.') ? resolve(dirname(from), specifier)
    : null
  if (!base) return null
  return [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')]
    .find((path) => existsSync(path) && statSync(path).isFile() && /\.tsx?$/.test(path)) ?? null
}

/** Value imports only: `import type` never runs. */
function importsOf(code: string): string[] {
  const found: string[] = []
  const statements = /^\s*(?:import|export)\s+(?!type\b)(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]/gm
  for (const match of code.matchAll(statements)) found.push(match[1])
  for (const match of code.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) found.push(match[1])
  return found
}

function viewerAccess(entry: string): { problems: string[]; visited: number } {
  const problems: string[] = []
  const seen = new Set<string>()
  const queue = [join(process.cwd(), entry)]
  while (queue.length) {
    const file = queue.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    const text = readFileSync(file, 'utf8')
    const code = stripComments(text)
    if (/^\s*['"]use client['"]/.test(code)) continue
    const name = relative(process.cwd(), file)
    for (const call of VIEWER_CALLS) if (call.test(code)) problems.push(`${name} calls ${call.source}`)
    for (const specifier of importsOf(code)) {
      if (VIEWER_MODULES.includes(specifier)) problems.push(`${name} imports ${specifier}`)
      const next = resolveLocal(file, specifier)
      if (next) queue.push(next)
    }
  }
  return { problems, visited: seen.size }
}

describe('cached pages cannot see who is asking', () => {
  it.each(CACHED_PAGES)('%s and everything it renders on the server', (page) => {
    const { problems, visited } = viewerAccess(page)
    expect(visited, 'the import walk found nothing to check').toBeGreaterThan(1)
    expect(problems).toEqual([])
  })

  it('the walk does detect a page that reads the session', () => {
    expect(viewerAccess('src/app/opinion-debate/page.tsx').problems.length).toBeGreaterThan(0)
  })

  it('the root layout around them only reads the session in the testing workspace, which never caches', () => {
    const layout = stripComments(readFileSync(join(SRC, 'app/layout.tsx'), 'utf8'))
    expect(layout).toMatch(/const session = testWorkspace \? await getServerSession\(authOptions\) : undefined/)
    expect(layout.match(/getServerSession\(/g)).toHaveLength(1)
  })
})
