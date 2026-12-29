// The roof of In Water: eight waves and 48 fields of shades, riding on rods that come out of the heads of the columns.
// Every head is a weight on a spring. A front runs along the lines of columns, tells each where it belongs from now on, and pushes a crest along with it.
import * as THREE from 'three'
import { clamp, damp } from '../../gl/engine.js'
import { stuff } from './shelf.js'
import { BACK, M, SHADE, WAVE, X, Y, Z } from './in-water-size.js'

const NU = 9, E = [0, 10, 20, 30, 40, 50, 60, BACK], NE = E.length // the heads: lines u = 0, 10 … 80, and rows e, from the front to the back
const UP = 2.2, SWELL = 0.5 //      how high the roof ends up, and how much of a wave is left in it
const PACE = 6.4, SLANT = 0.42 //   lines the front passes in a second, and how many it is behind in each further row
const CREST = 1.35, WIDE = 1 //     the crest
const F = 1.65, DAMP = 0.4 //       of the springs: swings in a second, and how soon they come to rest
const TOUCH = 0.75 //               how high the roof comes up under the pointer
const rest = (i, j) => UP + SWELL * Math.sin(i * 0.86 + j * 0.5 + 0.4)
const bump = q => Math.exp(-q * q)
const soft = q => { const t = clamp(q / 1.1 + 0.5); return t * t * (3 - 2 * t) }

const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), n3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0)

export function createRoof() {
  const object = new THREE.Group(), n = NU * NE, y = new Float32Array(n), v = new Float32Array(n)
  const rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 8, 1, true).translate(0, 0.5, 0), stuff('metal'), NU * (NE - 1))
  rods.castShadow = true; rods.frustumCulled = false; object.add(rods)
  let fields = [] //                            [mesh, index, i, j, height of its seat]
  let front = -99, dir = 0, slant = SLANT //    where the front is, which way it runs (0: nowhere), and how it lies: whichever way it runs, it is the first row that leads
  let waves = [], still = true
  const touch = { i: 0, j: 0, h: 0 }

  const id = (i, j) => j * NU + i
  function pose() {
    for (const [mesh, k, i, j, seat] of fields) {
      const a = y[id(i, j)], b = y[id(i + 1, j)], c = y[id(i, j + 1)], d = y[id(i + 1, j + 1)], deep = (E[j + 1] - E[j]) * M
      n3.set(-(b + d - a - c) / 2 / (10 * M), 1, (c + d - a - b) / 2 / deep).normalize(); q4.setFromUnitVectors(up, n3)
      p3.set(X(i * 10 + 5), Y(seat) + (a + b + c + d) / 4, Z((E[j] + E[j + 1]) / 2)); one.z = deep / (10 * M)
      mesh.setMatrixAt(k, m4.compose(p3, q4, one)); one.z = 1; mesh.instanceMatrix.needsUpdate = true
    }
    q4.identity()
    for (let j = 0; j < NE - 1; j++) for (let i = 0; i < NU; i++) {
      p3.set(X(clamp(i * 10, 0.4, 79.6)), Y(j ? SHADE - 0.6 : WAVE - 1), Z(E[j])); one.y = y[id(i, j)] + (j ? 0.5 : 0.8) * M
      rods.setMatrixAt(id(i, j), m4.compose(p3, q4, one)); one.y = 1
    }
    rods.instanceMatrix.needsUpdate = true
  }

  const self = {
    object, rods, up: false,
    /** How far it has come up over each line of columns, 0…1, and how fast it is moving there, 0…1. */
    lift: i => clamp(y[id(i, 2)] / (UP - SWELL)),
    rush: i => { let m = 0; for (let j = 0; j < NE; j++) m = Math.max(m, Math.abs(v[id(i, j)])); return clamp(m / 9) },
    /** `next`: the building as it comes from its file, with one of each field in it. Back: what to call when it takes over. */
    wear(next) {
      const list = []
      for (const [name, rows, seat] of [['vault', [0], WAVE], ['shade', [1, 2, 3, 4, 5, 6], SHADE]]) {
        const holder = next.getObjectByName(name), tile = holder.children[0], mesh = new THREE.InstancedMesh(tile.geometry, tile.material, rows.length * (NU - 1))
        mesh.frustumCulled = false; mesh.name = name + 's'
        rows.forEach((j, r) => { for (let i = 0; i < NU - 1; i++) list.push([mesh, r * (NU - 1) + i, i, j, seat]) })
        holder.parent.add(mesh); holder.removeFromParent()
      }
      return () => { fields = list; pose() }
    },
    /** Up or down; halfway it turns round where it is. */
    go(open, calm) {
      self.up = open; still = false
      if (calm) { for (let j = 0; j < NE; j++) for (let i = 0; i < NU; i++) { y[id(i, j)] = open ? rest(i, j) : 0; v[id(i, j)] = 0 } front = open ? 99 : -99; dir = 0; pose(); return }
      const from = dir; dir = open ? 1 : -1
      if (!from) { front = open ? -1 : NU + 0.2; slant = dir * SLANT }
    },
    /** One small wave through all of it. */
    swell() { waves.push({ at: -1.5, h: 0.42 }); still = false },
    /** The pointer on the roof, in lines and rows, or null. */
    feel(at, dt) {
      const was = { ...touch }; touch.h = damp(touch.h, at ? TOUCH : 0, at ? 7 : 3, dt)
      if (at) { const k = was.h < 0.02 ? 1 : 1 - Math.exp(-11 * dt); touch.i += (at.i - touch.i) * k; touch.j += (at.j - touch.j) * k }
      if (!at && touch.h < 0.004) touch.h = 0
      if (Math.abs(touch.h - was.h) + touch.h * (Math.abs(touch.i - was.i) + Math.abs(touch.j - was.j)) > 8e-4) still = false // held still, it costs nothing
    },
    reset() { self.up = false; y.fill(0); v.fill(0); front = -99; dir = 0; waves = []; touch.h = 0; still = true; pose() },
    /** Returns whether anything moved. */
    step(dt) {
      if (still) return false
      if (dir) {
        front += dir * PACE * dt; slant = damp(slant, dir * SLANT, 6, dt)
        if (dir > 0 ? front > NU + (NE - 1) * SLANT + 1.2 : front < -(NE - 1) * SLANT - 1.2) { front = dir * 99; dir = 0 }
      }
      waves = waves.filter(w => (w.at += PACE * 1.1 * dt) < NU + NE * SLANT + 2)
      let busy = dir !== 0 || waves.length > 0
      const w = F * Math.PI * 2
      for (let j = 0; j < NE; j++) for (let i = 0; i < NU; i++) {
        const k = id(i, j), s = front - i - j * slant
        let to = rest(i, j) * soft(s) + (dir ? CREST * bump((s - 0.35) / WIDE) : 0)
        for (const o of waves) to += o.h * bump(o.at - i - j * SLANT)
        if (touch.h) to += touch.h * bump(Math.hypot(i - touch.i, j - touch.j) / 1.4)
        for (let left = Math.min(dt, 0.05); left > 0; left -= 1 / 240) {
          const h = Math.min(left, 1 / 240)
          v[k] += (w * w * (to - y[k]) - 2 * DAMP * w * v[k]) * h; y[k] += v[k] * h
          if (y[k] < 0) { y[k] = 0; v[k] *= -0.22 } // it comes down on the beams
        }
        if (Math.abs(v[k]) > 0.004 || Math.abs(to - y[k]) > 0.002) busy = true
      }
      pose(); still = !busy
      return true
    },
  }
  return self
}
