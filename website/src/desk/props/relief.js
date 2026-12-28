// The relief on the wall, hung like an exhibit: a plywood board held off the wall by four brass standoffs, the relief on top.
// From the chair it is a flat picture. When the camera comes to rest in front of it, the picture grows into a relief,
// and the pointer carries a small lamp across it. Left alone, the lamp wanders by itself.
import * as THREE from 'three'
import { clamp, compile, damp, ease, lerp } from '../../gl/engine.js'
import { REAL, carve, front, heights, picture, settings, sunOver, surface } from '../../gl/slab.js'

const H = 5.58, W = (H * REAL.w) / REAL.h // the relief
const BOARD = { w: 3.2, h: 5.88, t: 0.06, off: 0.055 } // `off`: the gap between board and wall
const RISE = 0.27, PLATE = 0.055, SHEET = 0.014 // how far it rises, the plate under it, and how thick the flat picture is
const LAMP = { reach: 2.5, lead: 2.3, up: 0.38, power: 6.2, room: 0.74, dim: 0.72, bare: 0.95 } // `lead`: how far the lamp trails behind its spot; `up`: how low it is held

/** The edge of a sheet of plywood: light and dark layers. */
function layers() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 28
  const g = c.getContext('2d'), tones = ['#e6d3b1', '#b98f5e', '#e2cda8', '#b58a58', '#e6d3b1', '#bb925f', '#e4d0ac']
  tones.forEach((t, i) => { g.fillStyle = t; g.fillRect(0, i * 4, 4, 4) })
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

export default async ({ renderer, kit, calm }) => {
  const object = new THREE.Group()
  const small = await picture('relief-far')

  /* ---------- the board and what holds it ---------- */

  const add = (g, m, x, y, z, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; object.add(o); return o }
  const ply = new THREE.MeshStandardMaterial({ color: 0xe9d8ba, roughness: 0.82 }), edge = new THREE.MeshStandardMaterial({ map: layers(), roughness: 0.9 })
  const box = new THREE.BoxGeometry(BOARD.w, BOARD.h, BOARD.t), uv = box.attributes.uv, side = box.attributes.normal, at = box.attributes.position
  for (let i = 0; i < uv.count; i++) if (!side.getZ(i)) uv.setXY(i, 0, at.getZ(i) > 0 ? 1 : 0)
  add(box, [edge, edge, edge, edge, ply, ply], 0, 0, BOARD.off + BOARD.t / 2)
  const brass = new THREE.MeshStandardMaterial({ color: 0xc79a4b, metalness: 0.9, roughness: 0.34 })
  const bolts = new THREE.InstancedMesh(new THREE.LatheGeometry([[0.026, -0.06], [0.026, 0.1], [0.043, 0.1], [0.043, 0.119], [0.036, 0.126], [0, 0.126]].map(p => new THREE.Vector2(...p)), 28), brass, 4)
  const m4 = new THREE.Matrix4(), turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2), one = new THREE.Vector3(1, 1, 1)
  let n = 0
  for (const x of [-1, 1]) for (const y of [-1, 1]) bolts.setMatrixAt(n++, m4.compose(new THREE.Vector3(x * (BOARD.w / 2 - 0.077), y * (BOARD.h / 2 - 0.077), BOARD.off), turn, one))
  bolts.castShadow = bolts.receiveShadow = true
  object.add(bolts)

  /* ---------- the picture, as it hangs there from afar ---------- */

  const top = BOARD.off + BOARD.t
  const body = add(new THREE.BoxGeometry(W, H, 1), new THREE.MeshStandardMaterial({ color: 0xe7e4dc, roughness: 0.85 }), 0, 0, top)
  body.geometry.translate(0, 0, 0.5)
  body.geometry.setIndex([...body.geometry.index.array].slice(0, 24)) // its four sides; the picture closes the front, the board the back
  const flat = add(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: small, roughness: 0.55 }), 0, 0, top, false)
  const plate = t => { body.scale.z = t; flat.position.z = top + t + 0.001 }
  plate(SHEET)

  /* ---------- the relief, once the camera gets near ---------- */

  let near = null, u = null
  async function detail() {
    const [grid, big] = await Promise.all([heights(), picture('relief')])
    const tex = await surface(renderer, grid), few = matchMedia('(pointer: coarse)').matches
    u = settings(tex, grid, [W, H, RISE]); u.uWave.value = 1; u.uReach.value = LAMP.reach; u.uFrom.value.set(0, 0.86)
    const mesh = new THREE.Mesh(front(grid, [W, H, RISE], few ? 133 : 265, few ? 256 : 512), [carve(new THREE.MeshStandardMaterial({ map: big, roughness: 0.55 }), u), carve(new THREE.MeshStandardMaterial({ color: 0xe7e4dc, roughness: 0.85 }), u)])
    mesh.receiveShadow = true
    renderer.initTexture(big); flat.material.map = big // the sharper picture is just as good from afar
    let scene = object; while (scene.parent) scene = scene.parent
    await compile(renderer, mesh, new THREE.PerspectiveCamera(), scene)
    mesh.visible = false; object.add(mesh); near = mesh
  }

  /* ---------- the lamp ---------- */

  const hit = new THREE.Mesh(new THREE.BoxGeometry(BOARD.w, BOARD.h, 0.4), new THREE.MeshBasicMaterial()); hit.position.z = 0.2; hit.visible = false
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), p = new THREE.Vector3(), back = new THREE.Matrix4()
  const aim = { x: 0, y: 0, vx: 0, vy: 0 }, torch = { x: 0, y: 0 }
  let grow = 0, still = 9, px = 9, py = 9, own = 1, clock = 0
  /** It comes in from the left edge, near the top, and that is also where the picture starts to rise. */
  function enter() { aim.x = -W * 0.95; aim.y = H * 0.34; aim.vx = aim.vy = 0; torch.x = aim.x - LAMP.lead; torch.y = aim.y + 0.8; clock = 0; own = 1; still = 9 }
  enter()

  function lamp(st) {
    // where the pointer is on the relief, or beside it: light from outside the frame is the best light of all
    const carried = st.held || (st.pointer.over && st.focus > 0.9), moved = Math.abs(st.pointer.x - px) + Math.abs(st.pointer.y - py) > 0.002
    still = carried && (st.held || moved) ? 0 : still + st.dt
    px = st.pointer.x; py = st.pointer.y
    own = damp(own, still > 2.2 ? 1 : 0, still > 2.2 ? 1.1 : 9, st.dt)
    if (!calm) clock += st.dt
    back.copy(object.matrixWorld).invert()
    ray.setFromCamera(st.pointer, st.camera); ray.ray.applyMatrix4(back)
    plane.constant = -(top + PLATE + RISE)
    const at = ray.ray.intersectPlane(plane, p) ?? p.set(0, 0, 0)
    const tx = lerp(clamp(at.x, -W, W), W * 0.62 * Math.sin(clock * 0.36 - 0.5), own), ty = lerp(clamp(at.y, -H * 0.62, H * 0.62), H * 0.4 * Math.sin(clock * 0.23 + 1), own)
    const k = 60, c = 13, dt = Math.min(st.dt, 1 / 30)
    aim.vx += ((tx - aim.x) * k - aim.vx * c) * dt; aim.vy += ((ty - aim.y) * k - aim.vy * c) * dt
    aim.x += aim.vx * dt; aim.y += aim.vy * dt
    // it hangs on the spot like a dog on a lead, so its direction, and with it every shadow, swings round as the spot moves
    const dx = torch.x - aim.x, dy = torch.y - aim.y, d = Math.hypot(dx, dy) || 1
    torch.x = aim.x + dx / d * LAMP.lead; torch.y = aim.y + dy / d * LAMP.lead
    const on = ease(clamp(grow * 1.4)) * st.focus
    u.uAim.value.set(aim.x, aim.y); u.uLamp.value.set(torch.x, torch.y, RISE + LAMP.up)
    u.uGlow.value.setRGB(1, 0.9, 0.76).multiplyScalar(LAMP.power * on); u.uBare.value = LAMP.bare * on
    u.uRoom.value = lerp(1, LAMP.room, on); u.uDim.value = LAMP.dim * on
  }

  return {
    object, hit, detail,
    press: () => true, // a finger that rests on the relief carries the lamp
    update(st) {
      if (!near) return false
      const was = grow
      if (calm) grow = st.focus > 0.5 ? 1 : 0
      else if (st.focus > 0.93 || (grow > 0 && st.focus > 0.45)) { if (!grow) enter(); grow = clamp(grow + st.dt / 1.5) } else grow = clamp(grow - st.dt / 0.5)
      if (!grow && !was) return false
      near.visible = grow > 0; flat.visible = !near.visible // the fine mesh rests while there is nothing to see on it
      u.uGrow.value = grow
      const t = lerp(SHEET, PLATE, ease(clamp(grow * 2)))
      plate(t); near.position.z = top + t
      sunOver(u, kit.day, object); lamp(st)
      return grow !== was
    },
  }
}
