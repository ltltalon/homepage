// On a phone the largest pictures are half as wide and half as high: a quarter of the memory and much less to load, and on a screen that small nobody can tell.
// The smaller copies are made by tools/small.mjs. Each lies beside the original, in a folder `small`.
import { HANDHELD } from './screen.js'

/** What there is a smaller copy of, as a path in public/. */
export const HALF = new Set([
  'models/figure.glb', 'models/host.glb', 'models/robot.glb', 'models/keys/golden.glb',
  'models/relief.webp', 'models/desk/pages.webp',
  'models/hall/building-light.webp', 'models/hall/sandbox.webp', 'models/hall/sihui-tracks.webp', 'models/hall/meet-me-in-the-middle.webp', 'models/hall/crack-trees-and-komorebi.webp', 'models/hall/in-water.webp',
])

/** The path to load: the one given, or that of its smaller copy. */
export const small = path => (HANDHELD && HALF.has(path) ? path.replace(/[^/]+$/, 'small/$&') : path)
