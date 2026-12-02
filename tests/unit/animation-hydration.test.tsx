// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { renderToString } from 'react-dom/server'
import { hydrateRoot } from 'react-dom/client'
import { BlurImage } from '@/components/ui/BlurImage'
// The mock isolates real React hydration from Next's image preload/loader behavior.
// eslint-disable-next-line @next/next/no-img-element
vi.mock('next/image', () => ({ default: ({ src, alt, ref }: { src: string; alt: string; ref: React.Ref<HTMLImageElement> }) => <img ref={ref} src={src} alt={alt} /> }))
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })
it('a reduced-motion image keeps its server overlay node during hydration', async () => {
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
 const view = <div><BlurImage src="/controlled.png" alt="Representative image" /><p>After the image</p></div>
 const host = document.createElement('div'); document.body.append(host)
 host.innerHTML = renderToString(view)
 const errors: unknown[][] = []
 vi.spyOn(console, 'error').mockImplementation((...args) => errors.push(args))
 const recoverable: Error[] = []
 let root!: ReturnType<typeof hydrateRoot>
 await act(async () => { root = hydrateRoot(host, view, { onRecoverableError: error => recoverable.push(error as Error) }) })
 try { expect(recoverable).toEqual([]); expect(errors).toEqual([]) }
 finally { await act(async () => root.unmount()); host.remove() }
})
