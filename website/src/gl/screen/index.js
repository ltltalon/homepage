// What runs on the monitor: four problems from the 3D viewer, each before and after, with a line between the two that can be moved.
// Three layers: the page (page.js), the picture (robot.js) and the strip below it (strip.js), put together by one small shader.
import * as THREE from 'three'
import { clamp, damp } from '../engine.js'
import { FILES, H, LAYOUT, W, drawPage, fonts, tabs } from './page.js'
import { ASK, buildRobot } from './robot.js'
import { drawStrip, moving, shrink } from './strip.js'

const STAY = { tangents: 12, mips: 11, frame: 9, matcap: 9 } // seconds until the next problem comes up by itself
const QUIET = 25 // after somebody has touched it, it stays where it is for this long
const SWAY = 0.11 // how far the line wanders from the middle by itself
const STILL = { tangents: ASK + 7, mips: 3, frame: 0, matcap: 3 } // the moment shown to those who want no motion

const vertexShader = 'varying vec2 vUv; varying vec3 vN, vE; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vE = -p.xyz; gl_Position = projectionMatrix * p; }'
const fragmentShader = /* glsl */`
uniform sampler2D page, picture, strip;
uniform vec4 rect;       // the picture: left, top, width, height, in pixels of the page
uniform vec3 band;       // the strip's canvas: height of the two words, height of the strip, how far the words are from the top
uniform vec2 size;
uniform float at, grip, night, held, lit; // the last one: whether the picture is there yet
uniform vec3 room;
varying vec2 vUv;
varying vec3 vN, vE;
float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
void main() {
  vec2 q = vec2(vUv.x, 1.0 - vUv.y) * size, r = q - rect.xy;
  float px = max(fwidth(q.x), 1e-3);
  vec3 c = vec3(0.0);
  float all = band.x + band.y;
  if (r.x > 0.0) {
    float line = at * rect.z, off = r.x - line, high = rect.w;
    // both layers are looked up everywhere, so that their edges stay clean
    vec3 pic = texture2D(picture, vec2(r.x / rect.z, 1.0 - r.y / high)).rgb;
    vec4 low = texture2D(strip, vec2(r.x / rect.z, 1.0 - (r.y - high + band.x) / all), -0.6);
    vec2 w = vec2(off / rect.z + 0.5, 1.0 - (r.y - band.z) / all);
    vec4 word = texture2D(strip, w, -0.6) * step(band.z, r.y) * step(r.y, band.z + band.x - 3.0) * step(abs(w.x - 0.5), 0.5);
    c = pic;
    float shade = smoothstep(26.0, 0.0, abs(off)) * 0.28;
    c *= 1.0 - shade;
    c = c * (1.0 - word.a) + word.rgb;
    c = mix(c, vec3(1.0), smoothstep(3.0 + px, 3.0, abs(off)));
    vec2 h = vec2(off, r.y - high * 0.56);
    float d = length(h), R = grip * (1.0 + held * 0.12);
    c = mix(c, c * 0.72, smoothstep(R + 16.0, R, d) * 0.6);
    c = mix(c, vec3(1.0), smoothstep(R + px, R - px, d));
    vec2 m = vec2(abs(h.x), h.y) / R; // two arrows
    float arrow = min(seg(m, vec2(0.62, 0.0), vec2(0.36, 0.26)), seg(m, vec2(0.62, 0.0), vec2(0.36, -0.26)));
    c = mix(c, vec3(0.05, 0.13, 0.1), smoothstep(0.075 + px / R, 0.075, arrow));
    if (r.y > high) c = low.rgb + vec3(0.05, 0.13, 0.1) * (1.0 - low.a);
    c = mix(vec3(0.05, 0.13, 0.1), c, lit);
  }
  vec4 p = texture2D(page, vUv, -0.6);
  c = c * (1.0 - p.a) + p.rgb;
  // the glass: a little of the room lies on it, more when seen from the side
  float f = pow(1.0 - clamp(dot(normalize(vN), normalize(vE)), 0.0, 1.0), 4.0);
  c = mix(c, room, 0.012 + 0.75 * f);
  gl_FragColor = vec4(c * mix(1.0, 0.86, night), 1.0);
}`

const DAY = new THREE.Vector3(0.93, 0.9, 0.86), NIGHT = new THREE.Vector3(0.07, 0.08, 0.13) // what the glass mirrors

/** `fine`: how many pixels it gets for each one of the layout. */
const canvas = (w, h, fine) => { const c = document.createElement('canvas'); c.width = Math.round(w * fine); c.height = Math.round(h * fine); c.getContext('2d').scale(fine, fine); return c }
function paper(c, renderer) {
  const t = new THREE.CanvasTexture(c)
  t.premultiplyAlpha = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  return t
}

/** `w`, `h`: size of the glass. `small`: for a phone, where the monitor is only as wide as a hand. `turn`, `later`: desk/scene.js. The page is there at once, the picture comes into it later. */
export async function buildScreen({ renderer, w, h, calm, lang, small = false, turn, later }) {
  await fonts(lang())
  const l = small ? LAYOUT.small : LAYOUT.full, [x0, y0, x1, y1] = l.pic, wide = x1 - x0, high = y1 - y0 - l.bar, words = l.tag * 1.7
  const fine = small ? 0.5 : 1 // the glass is never more than 800 pixels wide on a phone, and Safari holds the page up while it hands a canvas over
  const page = canvas(W, H, fine), pageMap = paper(page, renderer), low = canvas(wide, Math.round(words + l.bar), fine), lowMap = paper(low, renderer)
  const uniforms = {
    page: { value: pageMap }, picture: { value: null }, strip: { value: lowMap }, size: { value: new THREE.Vector2(W, H) },
    rect: { value: new THREE.Vector4(x0, y0, wide, high) }, band: { value: new THREE.Vector3(words, l.bar, small ? 26 : 18) },
    at: { value: 0.5 }, grip: { value: l.tag }, night: { value: 0 }, held: { value: 0 }, lit: { value: 0 }, room: { value: new THREE.Vector3() },
  }
  const object = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader }))

  let robot = null, data = null, now = 0, clock = calm ? STILL.tangents : 0, angle = -0.5, line = 0.5, goal = 0.5, sway = 0, rest = 0, held = false, spoken = '', wait = 0, stripWait = 0, fresh = true, was = 0
  function write() {
    spoken = lang(); drawPage(page.getContext('2d'), l, now, spoken); pageMap.needsUpdate = true; fresh = true
  }
  function choose(i) { now = (i + FILES.length) % FILES.length; clock = calm ? STILL[FILES[now].id] : 0; write() }
  write()
  later(['models/robot-screen.glb'], async () => {
    const it = await buildRobot(renderer); await it.ready; await it.warm(turn)
    const copies = shrink(it.map.image); await turn(); const film = await it.film(240, 164, turn)
    data = { ball: it.ball.image, copies, film }; robot = it; uniforms.picture.value = it.texture; fresh = true; if (calm) uniforms.lit.value = 1
  })

  return {
    object, uniforms,
    get now() { return FILES[now].id },
    get line() { return line },
    /** What there is at a point of the glass, given as uv: a file name, the picture, or nothing to touch. */
    what(uv) {
      const x = uv.x * W, y = (1 - uv.y) * H
      if (y < l.tabs * (small ? 1.5 : 1)) { const i = tabs(l).findIndex(([a, b]) => x >= a && x < b); return i < 0 ? null : { tab: i } }
      return x > x0 ? { picture: (x - x0) / wide } : null
    },
    choose(i) { rest = QUIET; choose(i) },
    /** The line follows the hand. */
    hold(x) { held = true; rest = QUIET; goal = clamp(x, 0.02, 0.98) },
    let() { held = false },
    /** `px`: how many pixels of the canvas the glass is wide at the moment. */
    update({ dt, px, night = 0 }) {
      dt = Math.min(dt, 0.1)
      if (lang() !== spoken) { write(); fonts(spoken).then(write) }
      const { id } = FILES[now]; uniforms.night.value = night; uniforms.room.value.lerpVectors(DAY, NIGHT, night)
      if (!robot) return
      uniforms.lit.value = damp(uniforms.lit.value, 1, 5, dt)
      if (!calm) { clock += dt; angle += dt * 0.42 }
      rest = Math.max(0, rest - dt)
      if (!held && !calm) {
        if (rest <= 0) { sway += dt; const to = 0.5 + SWAY * Math.sin(sway * 0.55); goal = damp(goal, to, 2, dt) } else sway = Math.asin(clamp((line - 0.5) / SWAY, -1, 1)) / 0.55
        if (clock > STAY[id] && rest <= 0) { choose(now + 1); return this.update({ dt: 0, px, night }) }
      }
      line = damp(line, goal, held ? 30 : 8, dt); uniforms.at.value = line; uniforms.held.value = damp(uniforms.held.value, held ? 1 : 0, 14, dt)
      // from far away the picture is small, and fewer frames do
      wait -= dt; stripWait -= dt
      const k = clamp(px / W, 0.16, 1), pw = Math.round((wide * k) / 16) * 16, ph = Math.round((pw * high) / wide)
      const moves = !calm || Math.abs(line - goal) > 1e-4 || pw !== was // for those who want no motion there is nothing new to draw most of the time
      if (fresh || (moves && wait <= 0)) { robot.draw({ id, clock, turn: angle, at: line, w: pw, h: ph, still: calm, low: small }); was = pw; wait = px > 420 || held ? 0 : 1 / 24 }
      if (fresh || (stripWait <= 0 && (moving[id] ? !calm : id === 'matcap' && Math.abs(line - goal) > 1e-4))) {
        drawStrip(low.getContext('2d'), l, wide, id, { ...data, clock, at: line, still: calm, lang: spoken }); lowMap.needsUpdate = true; stripWait = px > 420 || held ? 1 / 30 : 1 / 8
      }
      fresh = false
    },
  }
}
