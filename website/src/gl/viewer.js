// The dolly zoom behind a field-of-view slider: the subject keeps its size, everything behind it moves.
import * as THREE from 'three'
import { damp, ease, fit, lerp, model, shadowPlane, shadows, span, stand, sun, turntable, watch } from './engine.js'

const FOV = [20, 70]

export const buildViewer = () => async ({ env, stage }) => {
  const { scene, camera, need, aim } = stand(env, { fov: 20, w: 7, h: 10, power: 0.9 })
  camera.far = 600
  const light = sun(scene, { power: 2.6, pos: [-6, 9, 7], area: 8, radius: 4 }), moved = watch(light)
  const bg = new THREE.Color('#9fd0b4'), ink = new THREE.Color('#16352a')
  scene.fog = new THREE.Fog(bg, 30, 120)

  const o = fit((await model('robot')).scene.clone(true), 7.2, 'y'); shadows(o)
  const robot = new THREE.Group(); robot.add(o); scene.add(robot)
  const floorY = -o.userData.size.y / 2
  const floor = shadowPlane(60, 0.3, 0x05211a); floor.rotation.x = -Math.PI / 2; floor.position.y = floorY; scene.add(floor)

  // a colonnade and a tiled floor, so the change of perspective has something to act on
  const grid = new THREE.GridHelper(240, 80, ink, ink); grid.position.y = floorY - 0.01
  grid.material.transparent = true; grid.material.opacity = 0.55; scene.add(grid)
  // the lines fade out towards the bottom of the picture, where the caption sits
  const tall = { value: 1 }
  grid.material.onBeforeCompile = s => {
    s.uniforms.tall = tall
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float tall;\nvoid main() {').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n\tgl_FragColor.a *= smoothstep(0.1, 0.32, gl_FragCoord.y / tall);')
  }
  const post = new THREE.BoxGeometry(0.55, 7, 0.55), wood = new THREE.MeshBasicMaterial({ color: ink })
  const posts = new THREE.InstancedMesh(post, wood, 40), m = new THREE.Matrix4()
  for (let i = 0; i < 20; i++) for (const s of [0, 1]) posts.setMatrixAt(i * 2 + s, m.makeTranslation(s ? 6 : -6, floorY + 3.5, -6 - i * 6))
  scene.add(posts)

  const hand = turntable({ yaw: 0.007, pitch: 0.003, maxPitch: 0.25 })
  const word = stage.section.querySelector('.word')
  let fov = FOV[0], shown = ''
  return {
    scene, camera,
    update(st) {
      tall.value = stage.canvas.height
      const p = st.p, s = hand.step(st)
      fov = damp(fov, lerp(...FOV, ease(span(p, 0.06, 0.88))), st.show?.fresh ? 1e3 : 9, st.dt)
      camera.fov = fov
      const text = Math.round(fov) + '°'
      if (text !== shown) shown = word.dataset.word = word.textContent = text
      robot.rotation.y = -0.5 + p * 0.9 + s.yaw; moved(robot.rotation.y)
      need.el = 0.07 + s.pitch; need.az = st.pointer.over ? st.pointer.x * 0.08 : 0
      need.y = 0.35
      const d = aim(st)
      scene.fog.near = d + 4; scene.fog.far = d + 120
    },
    dispose() { light.dispose(); posts.dispose(); for (const x of [floor.geometry, floor.material, grid.geometry, grid.material, post, wood]) x.dispose() },
  }
}
