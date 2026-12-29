// A flat picture grows into a relief, splits into the browser's copy and the server's copy, and becomes one again.
// The slab is the one that hangs on the wall (slab.js): the same heights, the same picture, already loaded when the page opens.
import * as THREE from 'three'
import { clamp, damp, ease, easeIO, lerp, span, stand, sun, turntable } from './engine.js'
import { REAL, carve, front, heights, picture, settings, sunOver, surface } from './slab.js'

const H = 7.7, W = (H * REAL.w) / REAL.h, RISE = (H * REAL.rise) / REAL.h, PLATE = (H * REAL.plate) / REAL.h

/** On the home page (`st.show`, work/stage.js) the rise runs across the picture, as it does on the wall of the room; what it has not reached is still only a picture. */
export const buildRelief = () => async ({ renderer, env, stage }) => {
  const { scene, camera, need, aim } = stand(env, { fov: 22, w: 5.2, h: 10, power: 0.55 })
  const light = sun(scene, { power: 3.1, pos: [-7, 5, 6] })
  light.castShadow = false // every ridge finds its own shadow in the heights
  light.updateMatrixWorld()

  const [grid, map] = await Promise.all([heights(), picture()]), tex = await surface(renderer, grid), few = matchMedia('(pointer: coarse)').matches
  const skin = await front(grid, [W, H, RISE], few ? 133 : 265, few ? 256 : 512), box = new THREE.BoxGeometry(W, H, 1).translate(0, 0, 0.5)
  box.setIndex([...box.index.array].filter((_, i) => i < 24 || i >= 30)) // no front: that is where the relief sits
  const uFlat = { value: 1 }, made = [skin, box]
  const make = plaster => {
    const u = Object.assign(settings(tex, grid, [W, H, RISE]), stage.state.show && { uWave: { value: 1 }, uFrom: { value: new THREE.Vector2(0, 0.86) } }), rough = plaster ? 0.86 : 0.62, rim = plaster ? 0xf4f2ee : 0xe9edf2
    const face = carve(new THREE.MeshStandardMaterial(plaster ? { color: rim, roughness: rough } : { map, roughness: rough }), u), side = carve(new THREE.MeshStandardMaterial({ color: rim, roughness: rough }), u), back = new THREE.MeshStandardMaterial({ color: rim, roughness: rough })
    if (!plaster) { // at first it is only a picture: no light on it, just its colours
      const relief = face.onBeforeCompile
      face.onBeforeCompile = sh => {
        relief(sh); sh.uniforms.uFlat = uFlat
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uFlat, uWave;')
          .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb, uFlat * (1. - uWave * smoothstep(0., .6, vRise)));\n#include <opaque_fragment>')
      }
      face.customProgramCacheKey = () => 'relief-flat'
    }
    const slab = new THREE.Mesh(skin, [face, side]), plate = new THREE.Mesh(box, back), turn = new THREE.Group()
    turn.add(slab, plate); scene.add(turn); made.push(face, side, back)
    return { turn, slab, plate, u }
  }
  const colour = make(false), plain = make(true)
  const hand = turntable({ yaw: 0.007, pitch: 0.004, home: true })
  let sway = 0

  return {
    scene, camera,
    update(st) {
      const p = st.p, s = hand.step(st), { show } = st
      const grow = show ? clamp((show.t - 0.1) / 1.4) * (1 - show.dive) : easeIO(span(p, 0.1, 0.4))
      const depth = lerp(0.012, 1, show ? ease(clamp(grow * 2)) : grow)
      uFlat.value = show ? 1 : 1 - ease(span(p, 0.08, 0.26))
      // turn to show the profile, come back, part, meet
      const side = ease(span(p, 0.1, 0.36)) * (1 - ease(span(p, 0.46, 0.64)))
      const apart = ease(span(p, 0.58, 0.7)) * (1 - easeIO(span(p, 0.8, 0.95)))
      sway = damp(sway, st.pointer.over ? st.pointer.x * 0.12 : 0, 3, st.dt)
      const yaw = -1.02 * side - 0.34 * ease(span(p, 0.8, 1)) + s.yaw + sway + (1 - st.enter) * 0.5
      const gap = st.portrait ? 1.35 : 2.35
      for (const [o, dir] of [[colour, -1], [plain, 1]]) {
        o.plate.scale.z = PLATE * depth; o.plate.position.z = -(PLATE + RISE) / 2 * depth // it thickens around its middle
        o.slab.position.z = o.plate.position.z + PLATE * depth; o.u.uGrow.value = show ? grow : depth
        o.turn.rotation.set(s.pitch, yaw + dir * apart * 0.2, 0)
        o.turn.position.x = dir * apart * gap
        const small = lerp(1, st.portrait ? 0.62 : 0.84, apart)
        o.turn.scale.setScalar(small)
        o.turn.updateMatrixWorld(); sunOver(o.u, light, o.turn)
      }
      plain.turn.visible = apart > 0.004
      need.y = -0.45 * apart
      aim(st)
    },
    dispose() { for (const x of made) x.dispose() },
  }
}
