// Convert the review's full-page PNG screenshots to WebP so the local comparison page loads quickly.
// Usage (from the repo root): node docs/design-review/evidence/to-webp.mjs design-review-output/before
// Writes <name>.webp beside each <name>.png, then reports the totals. Everything under
// design-review-output/ is git-ignored.
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const dir = process.argv[2]
if (!dir) throw new Error('Pass the screenshot folder.')
let before = 0
let after = 0
for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort()) {
  const src = path.join(dir, name)
  const out = src.replace(/\.png$/, '.webp')
  // WebP's maximum dimension is 16383px; very long pages are shown to that height.
  const meta = await sharp(src).metadata()
  let img = sharp(src, { limitInputPixels: false })
  if ((meta.height ?? 0) > 16383) img = img.extract({ left: 0, top: 0, width: meta.width, height: 16383 })
  await img.webp({ quality: 72, effort: 5 }).toFile(out)
  before += fs.statSync(src).size
  after += fs.statSync(out).size
}
process.stdout.write(`${dir}: PNG ${(before / 1e6).toFixed(1)} MB, WebP ${(after / 1e6).toFixed(1)} MB\n`)
