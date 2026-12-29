// Scrolling puts the toy together part by part; once it is whole it runs on its own.
import * as THREE from 'three'
import { calm, clamp, damp, ease, fit, lerp, model, shadowPlane, shadows, span, stand, sun, turntable, watch } from './engine.js'

export const buildRushmore = () => async ({ env }) => {
  const { scene, camera, need, aim } = stand(env, { fov: 22, w: 11.5, h: 10, power: 0.8 })
  const light = sun(scene, { power: 2.6, pos: [-5, 9, 6], area: 9, radius: 5 }), moved = watch(light)
  const gltf = await model('rushmore')
  const toy = gltf.scene.clone() // ours to move and scale: the loaded one is shared, and this page can be opened again
  const mixer = new THREE.AnimationMixer(toy)
  const clip = n => gltf.animations.find(a => a.name === n)
  const build = mixer.clipAction(clip('assembly')), run = mixer.clipAction(clip('motion'))
  build.setLoop(THREE.LoopOnce); build.clampWhenFinished = true
  build.play(); run.play()
  const T = clip('assembly').duration

  // measure it assembled
  build.time = T; build.weight = 1; run.weight = 0; mixer.update(0)
  toy.updateMatrixWorld(true)
  const holder = fit(toy, 9.4, 'x'); shadows(holder)
  const table = new THREE.Group(); table.add(holder); scene.add(table)
  const ground = shadowPlane(60, 0.26, 0x04122e)
  ground.rotation.x = -Math.PI / 2; ground.position.y = -holder.userData.size.y / 2
  scene.add(ground)

  const hand = turntable({ yaw: 0.007, pitch: 0.003, maxPitch: 0.3 })
  let shown = 0, going = 0, phase = 0
  return {
    scene, camera, info: { T, size: holder.userData.size, names: gltf.animations.map(a => a.name) },
    update(st) {
      const p = st.p, s = hand.step(st)
      const goal = span(p, 0.02, 0.62)
      if (st.show?.fresh || st.show?.dive === 1) { shown = goal; going = phase = 0 } // on the home page it is put together anew each time: work/stage.js
      const quick = 1 + 3 * (st.show?.dive ?? 0) // and taken apart fast, on the way to this page
      shown = damp(shown, goal, 6 * quick, st.dt)
      going = damp(going, goal > 0.995 ? 1 : 0, 3 * quick, st.dt)
      phase = calm ? ease(span(p, 0.66, 1)) * run.getClip().duration : phase + st.dt * going // with reduced motion only scrolling turns the crank
      if (st.show && going < 0.01) phase = 0 // from any other angle the wheels would come through the front
      build.enabled = run.enabled = true
      build.paused = run.paused = true
      build.time = clamp(shown) * (T - 0.001); run.time = phase % run.getClip().duration
      build.setEffectiveWeight(1 - going); run.setEffectiveWeight(going)
      mixer.update(0)
      const show = st.show ? ease(span(p, 0, 0.5)) : 0, near = st.portrait ? show : 0 // there it is seen from the side of the crank, and on a phone from closer up
      table.rotation.y = -0.42 + ease(span(p, 0, 0.62)) * 0.72 - ease(span(p, 0.7, 1)) * 0.5 + s.yaw - (show * 0.8 + near * 0.15)
      moved(shown, going, phase, table.rotation.y)
      need.el = 0.3 + s.pitch - ease(span(p, 0.62, 0.85)) * 0.12 + near * 0.08
      need.w = 11.5 - near * 2.5
      need.zoom = lerp(0.86, 1, ease(span(p, 0.3, 0.65)))
      need.y = lerp(1.1, 0.25, ease(span(p, 0.3, 0.65)))
      aim(st)
    },
    dispose() { mixer.stopAllAction(); mixer.uncacheRoot(toy); light.dispose(); ground.geometry.dispose(); ground.material.dispose() },
  }
}
