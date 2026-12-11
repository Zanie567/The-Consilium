import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import nextConfig from '../../next.config'
import { coverImageSource } from '@/lib/coverImageSource'

// Vercel bills every cache MISS and STALE of /_next/image as a transformation plus a cache write.
// These settings keep the number of variants small and each one cached for a long time.

const read = (file: string) => readFileSync(path.join(process.cwd(), file), 'utf8')

describe('image optimiser cost settings', () => {
  it('keeps an optimised image for 31 days, not the 4 hour default', () => {
    expect(nextConfig.images?.minimumCacheTTL).toBe(2678400)
  })

  it('offers 9 widths in total', () => {
    expect(nextConfig.images?.deviceSizes).toEqual([640, 828, 1200, 1920, 2560])
    expect(nextConfig.images?.imageSizes).toEqual([64, 128, 256, 384])
  })

  it('lets the optimiser fetch only public Storage objects from Supabase', () => {
    expect(nextConfig.images?.remotePatterns).toContainEqual({
      protocol: 'https',
      hostname: '*.supabase.co',
      pathname: '/storage/v1/object/public/**',
    })
  })

  // The component must agree with remotePatterns, or the optimiser answers 400.
  it('loads any other Supabase address directly instead of sending it to the optimiser', () => {
    const signed = 'https://project.supabase.co/storage/v1/object/sign/article-images/a.jpg?token=x'
    expect(coverImageSource(signed)).toEqual({ kind: 'direct', src: signed })
    const stored = 'https://project.supabase.co/storage/v1/object/public/article-images/a.jpg'
    expect(coverImageSource(stored)).toEqual({ kind: 'optimised', src: stored })
    const avatar = 'https://lh3.googleusercontent.com/a/photo'
    expect(coverImageSource(avatar)).toEqual({ kind: 'optimised', src: avatar })
  })
})

describe('uploads', () => {
  // Safe only because every upload writes a new, unique path and never overwrites.
  it.each(['src/app/api/upload/route.ts', 'src/lib/teamPhotoStorage.ts'])(
    '%s stores files for a year and never overwrites them',
    (file) => {
      const source = read(file)
      const calls = source.match(/\.upload\([^)]*\{[^}]*\}/g) ?? []
      expect(calls).toHaveLength(1)
      expect(calls[0]).toContain("cacheControl: '31536000'")
      expect(calls[0]).toContain('upsert: false')
    },
  )
})

describe('sizes', () => {
  // A `fill` image without `sizes` is treated as full screen width and downloads 640px or more.
  it.each([
    'src/components/author/AuthorView.tsx',
    'src/app/tag/[slug]/page.tsx',
    'src/app/articles/[slug]/page.tsx',
    'src/app/search/page.tsx',
    'src/components/ui/ContinueReading.tsx',
  ])('every fill image in %s says how wide it is drawn', (file) => {
    const images = read(file).match(/<(?:Image|BlurImage)\b[\s\S]*?\/>/g) ?? []
    const filled = images.filter((tag) => /\sfill\b/.test(tag))
    expect(filled.length).toBeGreaterThan(0)
    for (const tag of filled) expect(tag).toMatch(/\ssizes=/)
  })
})
