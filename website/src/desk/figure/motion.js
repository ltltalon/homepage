// How Talon moves: he turns round in his chair to say hello, looks where the pointer is, and goes back to typing when the visitor comes closer.
// Everything is a goal and a spring, so it can be interrupted at any point.
import * as THREE from 'three'
import { clamp, damp, ease, lerp } from '../../gl/engine.js'
import { createRig } from './rig.js'
import { gestures } from './gestures.js'

const V = (...a) => new THREE.Vector3(...a)
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))

/** A weight on a spring: `k` how stiff, `c` how damped (1 = comes to rest without swinging). */
export function spring(x = 0, k = 60, c = 1) {
  const s = { x, v: 0, k, c }
  s.to = (goal, dt) => { for (let n = Math.ceil(dt / 0.012), h = dt / n; n--;) { s.v += ((goal - s.x) * s.k - s.v * 2 * s.c * Math.sqrt(s.k)) * h; s.x += s.v * h } return s.x }
  return s
}

// Input +x is anatomical right. Convert palm orientation from hand T to fingers forward.
const clock = (start, t, end, attack, release) => ease(clamp((t - start) / attack)) * ease(clamp((end - t) / release))
const half = Math.PI / 2
const point = V(), pole = V(), palm = new THREE.Quaternion(), rot = new THREE.Quaternion()
const zAxis = V(0, 0, 1), xAxis = V(1, 0, 0), yAxis = V(0, 1, 0)
export function facePalm(out, k, pitch = 0, yaw = 0, roll = 0) {
  return out.setFromAxisAngle(zAxis, roll).multiply(rot.setFromAxisAngle(yAxis, k * half + yaw))
    .premultiply(rot.setFromAxisAngle(xAxis, pitch))
}

// The input curves are the wrist paths from the two motion clips, sampled
// relative to the shoulder. Refit the arc and height around the oversized head.
function sample(curve, t, channel) {
  const i = clamp(Math.floor(t * 10), 0, curve.length - 2), a = curve[i], b = curve[i + 1]
  return lerp(a[channel], b[channel], clamp((t - a[0]) / (b[0] - a[0])))
}

// The little finger is shorter, the middle finger rests over the taller row.
const flexAtRest = [.348, .74, .75, .826, .863]
const keyTravel = [.085, .103, .074, .148, .174]
export function typeFingers(t, k, strength, out, rest = flexAtRest) {
  const beat = t * (k > 0 ? 6.15 : 5.39) + (k > 0 ? 0 : 2.2)
  for (let i = 0; i < 5; i++) {
    const hit = Math.max(0, Math.sin(beat + i * 2.37)) ** 7
    out[i] = rest[i] + strength * hit * keyTravel[i]
  }
}

export function createMotion(object, joints, meshes, express) {
  const rig = createRig(object, joints)
  const chair = spring(0, 26, .84), yaw = spring(0, 46, .82), pitch = spring(0, 50, .85), roll = spring(0, 36, .78), lean = spring(0, 40, .8)
  const raise = spring(0, 91, .81), rest = spring(0, 63, .94), hop = spring(0, 190, .38)
  const gx = spring(0, 135, .88), gy = spring(0, 135, .88)
  let greetAt = -9, blinkAt = 2.1, blinkStart = -9, burst = 0, way = 1, laps = 0, joy = 0
  let lastTap = -30, taps = 0, dizzyAt = -30, stretchAt = -30, nextStretch = 12, paused = false
  let oldTurn = 0, oldYaw = 0, oldRest = 0, oldPitch = 0, sweeping = false
  const at = V(), bend = V(), hand = new THREE.Quaternion(), swivel = new THREE.Quaternion(), flex = new Float32Array(5)
  const reset = (s, x) => { s.x = x; s.v = 0 }
  const sink = () => Math.max(-.28, Math.min(0, hop.x)) * .91
  function settle() {
    for (const s of [chair, yaw, raise, rest, hop, roll, gx, gy]) reset(s, 0)
    reset(pitch, .16); reset(lean, .08)
    laps = taps = burst = joy = 0
    greetAt = dizzyAt = stretchAt = -30
    paused = true
  }
  const result = {
    rig, get turn() { return chair.x }, get sink() { return sink() },
    poke(t, spin = true) {
      taps = t - lastTap < 1.35 ? taps + 1 : 1
      lastTap = t; stretchAt = -30; nextStretch = t + 12
      if (spin) {
        if (!laps) way *= -1
        laps = Math.min(4, laps + 1)
      }
      hop.v = Math.min(6, hop.v + (spin ? 4.6 : 2.9))
      joy = 1.56; greetAt = t + .46
    },
    land() { hop.v = -6.2 },
    settle,
    greet(t) { greetAt = t; nextStretch = t + 11.5 },
    update({ t, dt, side = 0, face = 0, up = 0, gaze, hello = 0, night = 0, quiet = false, react = false }) {
      if (paused) { paused = false; nextStretch = t + 12; blinkAt = t + 1.6 }
      if (quiet) {
        reset(chair, side); reset(raise, 0); reset(rest, hello); reset(hop, 0)
        reset(yaw, hello * (face - side)); reset(pitch, hello ? -up : .14); reset(roll, 0); reset(lean, hello ? 0 : .093)
      }
      const before = laps * way * Math.PI * 2
      chair.k = laps ? 15 + laps * 1.5 : 29
      if (!quiet) chair.to(side + before, dt)
      if (laps && Math.abs(chair.x - side - before) < .025 && Math.abs(chair.v) < 1.22) {
        chair.x -= before
        if (taps >= 3) dizzyAt = t
        laps = 0
      }
      const spin = Math.abs(chair.v), dizzy = quiet ? 0 : clock(dizzyAt, t, dizzyAt + 2.45, .16, .92)
      object.rotation.y = chair.x
      const look = hello && !laps
      if (!quiet && t > nextStretch && !laps && !night && hello && t > greetAt + 5) {
        stretchAt = t; nextStretch = t + 22
      }
      if (!hello && t > stretchAt && t < stretchAt + 4.5) stretchAt = -30
      const stretchTime = t - stretchAt, stretch = quiet ? 0 : clock(.26, stretchTime, 3.69, .67, .61)
      const age = t - greetAt, wave = !quiet && look && !dizzy ? clock(.25, age, 3.19, .52, .51) : 0
      const breathe = quiet ? 0 : Math.sin(t * 1.95)
      if (!quiet) {
        gx.to(look ? (gaze?.x || 0) : 0, dt)
        gy.to(look ? (gaze?.y || 0) : 0, dt)
        yaw.to(look ? clamp(wrap(face - chair.x), -1.12, 1.12) - gx.x * .21 : .025 * Math.sin(t), dt)
        pitch.to((look ? -up - gy.x * .159 : .184) - stretch * .255 + .014 * breathe, dt)
        roll.to(.223 * wave + .049 * hello + .041 * stretch + .012 * breathe + dizzy * .37 * Math.sin(t * 7.2), dt)
        lean.to(hello ? -.029 - stretch * .124 : .106, dt)
        raise.to(wave, dt); rest.to(+!!(hello || laps), dt); hop.to(0, dt)
      }
      const w = clamp(raise.x)
      const step = quiet ? 0 : .075 * Math.sin(t * 5.4) * (.66 + .33 * Math.sin(t * 1.5))
      rig.seated(sink() + Math.max(0, hop.x) * .35, clamp(spin * .073, 0, .43), step)
      // Lean towards the left column. The warm wall shows through the lenses.
      const read = night * (1 - clamp(rest.x))
      rig.turn('body', lean.x + breathe * .009, yaw.x * .18, -.021 * yaw.x - .151 * read)
      rig.turn('head', pitch.x - lean.x, yaw.x * .82, roll.x)
      burst = quiet ? 0 : damp(burst, !hello && !laps && Math.sin(t * .55) + Math.sin(t * .23 + 1) > (night ? -.14 : -.55) ? 1 : 0, 8, dt)
      for (const s of ['L', 'R']) {
        const k = s === 'R' ? 1 : -1, lifted = k === 1 ? w : 0
        const phase = t * (k === 1 ? 11.3 : 9.7)
        at.set(1.235 * k - .14 + burst * .074 * Math.sin(phase * .32), 3.389 + burst * .009 * Math.sin(phase), -3.968)
        bend.set(k * .58, -1, .2)
        facePalm(hand, k, -.577, -k * .021)
        point.set(k * 1.63, 2.05, -2.23)
        at.lerp(point, rest.x); bend.lerp(pole.set(k, -.43, .47), rest.x)
        hand.slerp(facePalm(palm, k, .21, k * .28), rest.x)
        if (lifted > .002) {
          const x = sample(gestures.wave, age, 1), height = sample(gestures.wave, age, 2), depth = sample(gestures.wave, age, 3)
          const arc = clamp(sample(gestures.wave, age, 4), -.5, .78) - .41
          at.lerp(point.set(4.078 - 1.22 * x, 4.59 + height * 1.59, -2.53 - depth * .74), lifted)
          bend.lerp(pole.set(1, -1, .15), lifted)
          facePalm(palm, k, -1.455, arc * .72 + .245, -.118)
          palm.premultiply(swivel.setFromAxisAngle(yAxis, clamp(face - side, .23, .77)))
          hand.slerp(palm, lifted)
        }
        if (stretch > 0) {
          const i = k === 1 ? 1 : 5
          const x = Math.abs(sample(gestures.reach, stretchTime, i)), y = sample(gestures.reach, stretchTime, i + 1)
          const z = sample(gestures.reach, stretchTime, i + 2)
          at.lerp(point.set(k * (2.92 + x * .95), 5.79 + y * 1.26, -.98 - z * .72), stretch)
          bend.lerp(pole.set(k, -.51, 1.1), stretch)
          hand.slerp(facePalm(palm, k, -1.25, -k * .75), stretch)
        }
        rig.reach(s, at, bend, hand)
        typeFingers(t, k, burst, flex)
        const open = Math.max(lifted, stretch)
        for (let i = 0; i < 5; i++) flex[i] = lerp(lerp(flex[i], i ? .104 + i * .026 : .129, rest.x), i ? -.022 : .035, open)
        rig.fingers(s, flex, open * .045 - rest.x * (1 - open) * .089)
      }
      if (t > blinkAt) { blinkStart = t; blinkAt = t + 2.95 + 1.18 * Math.sin(t * 2.1) }
      const blink = quiet ? 0 : clock(blinkStart, t, blinkStart + .2, .083, .102)
      joy = Math.max(0, joy - dt)
      const wink = quiet ? +react : Math.max(clock(.89, age, 1.62, .113, .181) * w, clock(2.25, age, 2.67, .14, .15) * w)
      const tired = clock(.95, stretchTime, 3.01, .35, .57)
      const shut = Math.max(tired, blink * (1 - w))
      const dx = gx.x * .81 + dizzy * Math.sin(t * 12) - .44 * wink
      const dy = gy.x * .93 + dizzy * Math.cos(t * 12)
      express?.({
        blinkL: shut, blinkR: Math.max(shut, wink), browL: .4 * w + .55 * dizzy, browR: .4 * stretch,
        lookL: clamp(-dx), lookR: clamp(dx), lookUp: clamp(dy), lookDown: clamp(-dy),
        smile: hello, laugh: quiet ? +react : clamp(Math.max(w, joy, .6 * dizzy, tired * .72)),
      })
      if (quiet) return false
      // Only the shadow maps use this flag. Hold them for breathing, blinks,
      // fingers and the foot tapping. Compare against the last shadow pose.
      const sweepingNow = spin > .08 || w > .016 || stretch > .002 || dizzy > .03 || Math.abs(hop.x) > .025
      const refresh = sweepingNow || sweeping || Math.abs(chair.x - oldTurn) > .024 ||
        Math.abs(rest.x - oldRest) > .036 || Math.abs(yaw.x - oldYaw) > .061 || Math.abs(pitch.x - oldPitch) > .042
      sweeping = sweepingNow
      if (refresh) {
        oldTurn = chair.x; oldYaw = yaw.x
        oldRest = rest.x; oldPitch = pitch.x
      }
      return refresh
    },
  }
  return result
}
