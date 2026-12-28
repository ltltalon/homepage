// The Academy: how its storeys come apart. Every corner of the model knows its layer: 0 is the ground, 1 to 4 are the floors with what stands on them and the walls that hang from them, 5 is the roof.
// The red stairs and the two cores reach from one layer to the next. Their corners carry the numbers in between, so they are drawn out when the gaps open, and nothing has to be cut.
import * as THREE from 'three'
import { spring } from '../../desk/craft.js'

export const LAYERS = 6
const DROP = 0.16 // seconds from one layer to the next on the way down
const HEAD = /* glsl */`
  attribute float _part; uniform float uUp[${LAYERS}];
  float lifted() { float p = _part * 8.0, a = floor(p + 0.01); int i = int(a); return mix(uUp[i], uUp[min(i + 1, ${LAYERS - 1})], clamp(p - a, 0.0, 1.0)); }`
const lift = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += lifted();') }

/** A material from the shelf whose corners go up with their layer. `up`: the uniform with the height of every layer above its place. */
export function lifting(base, up) {
  const m = base.clone(), dress = base.onBeforeCompile
  m.defines = { ...base.defines }
  m.onBeforeCompile = sh => { dress.call(m, sh); sh.uniforms.uUp = up; lift(sh) }
  m.customProgramCacheKey = () => `${base.customProgramCacheKey()} layers`
  return m
}
/** The same for its shadow. */
export function liftingShadow(up) {
  const m = new THREE.MeshDepthMaterial()
  m.onBeforeCompile = sh => { sh.uniforms.uUp = up; lift(sh) }
  m.customProgramCacheKey = () => 'layers shadow'
  return m
}

/**
 * The five gaps between the layers, each on a spring of its own.
 * Opening starts at the roof, and every layer is taken along by the one above it. Closing starts at the ground, so that they come to rest one on the other, and the roof is last.
 */
export function gaps(wide) {
  const up = { value: new Float32Array(LAYERS) }, list = Array.from({ length: LAYERS - 1 }, (_, i) => { const ways = [spring(1.15, 1), spring(0.7, 0.8)]; return { ways, s: ways[0], to: 0, after: 0, i } })
  let since = 0, open = false
  const add = () => { let y = 0; for (const { s, i } of list) up.value[i + 1] = y += s.x }
  return {
    up, get open() { return open }, get high() { return up.value[LAYERS - 1] },
    go(want) { open = want; since = 0; for (const g of list) { g.after = want ? (LAYERS - 2 - g.i) * 0.27 : g.i * DROP; g.to = want ? wide : 0 } },
    /** All of them a little apart, for a greeting or under the pointer, as long as the model is closed. */
    ajar(much) { if (!open && since >= (LAYERS - 2) * DROP) for (const g of list) g.to = much },
    jump(want) { open = want; for (const g of list) { g.after = 0; g.to = g.s.to = g.s.x = want ? wide : 0; g.s.v = 0 } add() },
    /** Returns whether anything has moved. */
    step(dt) {
      since += dt; let moved = false
      for (const g of list) {
        if (since >= g.after && g.s.to !== g.to) { const was = g.s, s = g.s = g.ways[g.to === wide ? 1 : 0]; s.x = was.x; s.v = was.v; s.to = g.to }
        const { s } = g
        if (s.still) { if (s.x === s.to) continue; s.x = s.to; s.v = 0 } else s.step(dt)
        if (s.x < 0) { s.x = 0; s.v = Math.max(0, s.v) }
        moved = true
      }
      if (moved) add()
      return moved
    },
  }
}
