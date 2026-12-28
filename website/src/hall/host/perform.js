// Choreography at the boards. Wrist positions are relative to the level of
// the shoulders. The same two-link solver and finger joints drive the desk.
import * as THREE from 'three'
import { clamp, damp, ease, lerp, span } from '../../gl/engine.js'
import { createRig } from '../../desk/figure/rig.js'
import { DESK_SCALE } from '../../desk/figure/model.js'
import { facePalm } from '../../desk/figure/motion.js'

const { PI, sin, cos, abs, max } = Math
const smooth = (t, a, b) => ease(span(t, a, b))
const pulse = (t, a, b, ramp) => smooth(t, a, a + ramp) * (1 - smooth(t, b - ramp, b))
const size = DESK_SCALE / 1.7

// One recurring beat for each project, returning to the pointing pose.
// show(x, y, z, pitch, yaw, roll, point) controls the wrist and index.
function explain(n, k, f, show) {
  const right = k === 1, wave = sin(PI * f), out = ease(f)
  switch (n) {
    case 0: // Hail one of the four couriers. Follow it down the street.
      if (right) show(-4.2 + 2.05 * out, 1.13 - 2 * out, 2.08 + 1.66 * out, -.97 + 1.55 * out, .09 + out * .55, 0, 1)
      else show(3.35, -.9 + .55 * sin(f * PI * 3), 2.5, .08, 1.1, PI)
      break
    case 1: // Raise the track deck with one palm; a train slips under it.
      if (right) show(-3.74 + 4.45 * out, -1.29, 3.3, .06, .92, .29, 1)
      else show(3.8, -.31 + 2 * smooth(f, 0, .55), 2, -.14, .87, PI)
      break
    case 2: // Walker and cyclist start at opposite ends and meet.
      show(-k * (4.03 - 2.2 * out), k * (.49 - .41 * out), 2.17 + out * 1.34, -.09, k * 1.39, k * .04, 1)
      break
    case 3: { // Bend over the fault, then open the lawn in two leaves.
      const open = smooth(f, right ? .02 : .24, right ? .77 : 1)
      show(-k * (1.53 + 2.52 * open), -1.07 + 2.25 * open, 3.52 - 1.33 * open, -.09 - .82 * open, -.26 * k, k * .47)
      break
    }
    case 4: { // Successive crests travel from hand to hand across the pools.
      const phase = 3 * PI * f - k * 1.15
      show(-k * 3.42, .16 + 1.08 * sin(phase), 2.84, -.45 * cos(phase), -k * .55, .08)
      break
    }
    case 5: // Pull the five floors apart vertically to expose the stairs.
      show(-k * (1.92 + 1.42 * out), k * (.14 + 1.93 * out), 3.26 - out, -.14, k * .65, right ? 0 : PI)
      break
    case 6: { // Three stepped peaks rise out of the flat court.
      const h = smooth(f, 0, .23) + smooth(f, .34, .56) + smooth(f, .69, .91)
      show(-k * (2.16 + wave), -1.5 + h * (right ? .71 : 1.04), 2.85, .04, k * .32, PI)
      break
    }
    case 7: // Trace the perimeter of the common courtyard with both hands.
      show(-k * (1.41 + 1.94 * wave), -.49 + .53 * cos(PI * f), 1.96 + 1.63 * out, .15, k * (out * 2.54 - 1.27), .25 * k)
  }
}

export function createPerformer({ object, joints, express }, calm) {
  const rig = createRig(object, joints), { turn, rest } = rig
  const at = new THREE.Vector3(), goal = new THREE.Vector3(), elbow = new THREE.Vector3()
  const palm = new THREE.Quaternion(), towards = new THREE.Quaternion()
  const moods = {}
  let age = 0, stop = -1, clicked = 9, gx = 0, gy = 0
  let last = -10, changed = true
  return {
    tap() { clicked = 0; changed = true },
    update(st, trip) {
      const { n, p, step, fly, sit, walk, hold, present, grip, arch, bye, land, kick, lift } = trip
      const { dt, pointer, drag, u } = st
      const here = p === 1 ? n : u === 0 ? -2 : -1
      if (here !== stop) { stop = here; age = 0; clicked = 9; changed = true }
      const ready = here !== -1 && !calm
      age += ready ? dt : 0
      clicked += dt
      const live = ready && pointer.over && !drag.on
      gx = ready ? damp(gx, live ? pointer.x : 0, 7, dt) : 0
      gy = ready ? damp(gy, live ? pointer.y : 0, 7, dt) : 0
      const t = age % 6.85, part = span(t, 1.14, 3.44)
      const act = bye || !ready ? 0 : pulse(t, .62, 4.23, .69) * present
      const pop = calm ? 0 : pulse(clicked, 0, 1.13, .28)
      const laugh = calm ? +(clicked < .45) : pulse(clicked, .05, 1.35, .18)
      const wave = bye ? smooth(st.leave, 0, .074) : arch
      const hello = sin(ready ? age * 9 : u * 13)
      const breath = sin(age * 3.31)
      const tilt = sin(PI * part) * act
      const squat = .41 * land + act * (n === 3 ? .72 * (1 - part) : n === 0 ? .51 * part : n === 6 ? .54 * (1 - part) : 0)
      const load = .17 * present + squat
      const shoulder = 9.57 - .214 * present - sit * 5.48 - (1 - cos(load)) * 4.67
      const loose = .22 * fly + .47 * walk
      const lean = -.113 * sit + .16 * present + .31 * squat + .125 * loose - .23 * pop + .013 * breath
      const roll = -.075 * present + .039 * breath + .066 * tilt
      const root = joints.root.position
      root.y = lerp(rest.root.p.y - (1 - cos(load)) * 2.73 - .072 * present + .06 * land + .079 * squat + .095 * walk + .013 * (1 - present), .59, sit)
      root.z = lerp(rest.root.p.z - .2 * squat, .128, sit)
      for (const s of ['R', 'L']) {
        const k = s === 'R' ? 1 : -1
        const bend = .48 * max(0, -step * k) + fly * (.59 + .25 * k)
        turn('leg' + s, lerp(-load + .54 * k * step - bend, -1.475, sit), -k * (.18 * present + .054 * sit), -k * (.192 * present + .054 * sit + .08 * fly))
        turn('shin' + s, lerp(2 * load + bend, 1.362 - .024 * lift + k * kick * (1 - lift), sit))
        turn('foot' + s, lerp(-load - .19 * k * step + .27 * fly, .148 + .346 * lift - .36 * k * kick * (1 - lift), sit), 0, k * .186 * present)
      }
      turn('body', lean, .125 * sit + .16 * tilt + .11 * present, roll)
      const look = clamp(.19 * gx + .39 * tilt + .21 * arch, -.45, .62)
      turn('head', -lean - .227 * present - .1 * gy + .071 * tilt + .084 * pop, look - .185 * present - .09 * sit, -.125 * present - .1 * wave - .17 * pop + .045 * breath)
      // The lower half trails the knot, then drops back on the shirt.
      const flip = calm ? 0 : pulse(clicked, .06, 1, .33)
      turn('tie', -.19 * present - .62 * sit - .32 * fly - .46 * flip, 0, -.18 * present - .86 * sit + 1.43 * flip)
      turn('tail', -.06 - .31 * sit - .51 * flip, 0, -.11 * present - .5 * sit - .15 * kick + 1.08 * flip)

      for (const s of ['R', 'L']) {
        const right = s === 'R', k = right ? 1 : -1
        let index = 0, fan = 0, curl = .19
        // Tuck the arm in on the ride, open it for balance as he jumps.
        at.set(k * (2.19 + fly * (st.portrait ? .57 : 1.64)), shoulder - 2.98 + fly * 2.42 + sit * .87, -1.22 - sit * 1.02 + step * k * 1.78)
        elbow.set(k * .58, -1, .51)
        facePalm(palm, k, 1.17 - sit * 1.08 - fly * 1.04, -k * .1, .28 * k)
        function aim(w, x, y, z, pitch, yaw, roll, point = 0, spread = .076) {
          if (!w) return
          at.lerp(goal.set(-x, shoulder + y, -z), w)
          palm.slerp(facePalm(towards, k, pitch, yaw, roll), w)
          index = lerp(index, point, w); fan = lerp(fan, spread, w); curl = lerp(curl, .054, w)
        }
        if (right && hold) {
          at.lerp(goal.set(-grip.x * size - 1.18, Math.max(1.29, grip.y) * size, -grip.z * size + .45), hold)
          at.y += 1.8 * hold * (1 - hold)
          palm.slerp(facePalm(towards, k, -1.57, -1.57), hold)
          elbow.lerp(goal.set(1, .01, .55), hold)
        }
        const narrow = st.portrait && (n === 3 || n === 7)
        if (right) aim(present, narrow ? -3.07 : -4.11, .68 + .142 * breath, narrow ? 2.74 : 2.36, -1.49, narrow ? .04 : -.13, -.11, 1, 0)
        else aim(present, 3.81, -1.16 + .17 * breath, 2.29, -.015, -.96, PI - .13, 0, .065)
        if (act) explain(n, k, part, (...args) => aim(act, ...args))
        // Leave the wave on the aisle side, clear of the courtyard model.
        if (bye ? right : !right) {
          const reach = narrow ? 3.17 : 4.69
          aim(wave, -k * reach, .96 + .16 * hello, narrow ? 3.41 : 2.13, -1.53, -k * (.19 + .38 * hello), k * .068, 0, .176)
        }
        if (right) aim(pop, narrow ? -3.33 : -3.91, 1.39, 2.48, -1.37, .24, -.11, 0, .177)
        rig.reach(s, at, elbow, palm)
        rig.poseHand(s, curl, index, right ? hold * (1 - pop) : 0, fan)
      }
      const blink = ready ? pulse(age % 3.54, 2.11, 2.3, .082) : 0
      const x = gx * .69 + tilt * .44, y = gy * .6 + .13 * present
      Object.assign(moods, {
        lookL: max(0, -x), lookR: max(0, x), lookUp: max(0, y), lookDown: max(0, -y),
        smile: .84, laugh: max(lerp(.14, .98, max(present, wave)), laugh) - .207 * tilt,
        blinkR: max(blink, laugh), blinkL: blink, browL: .21 + .5 * pop, browR: .34 + .34 * tilt,
      })
      express(moods)
      const mark = wave * hello + act * (1 + part * 4) + pop * 2 + flip + gx * .35 + gy * .18
      const moved = changed || abs(mark - last) > .18
      if (moved) last = mark
      changed = false
      return moved
    },
  }
}

