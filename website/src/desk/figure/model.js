// The two characters use the same rest axes (+z forward, +x anatomical left).
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { shadows } from '../../gl/engine.js'
import { insist, take } from '../../lib/keep.js'
import { small } from '../../lib/small.js'
import { loadSheet, makeFace } from './face.js'
import armsUrl from './arms.glb?url'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
export const DESK_SCALE = 1.735

// A glancing view from behind can put a dark object exactly inside the rims.
// Reflect a thin sliver of screen light and leave the rest of the pane clear.
function optics(glass) {
  const { material, geometry } = glass
  const p = geometry.attributes.position, uv = new Float32Array(2 * p.count)
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox
  for (let i = 0; i < p.count; i++) {
    uv[2 * i] = 2 * (p.getX(i) - min.x) / (max.x - min.x) - 1
    uv[2 * i + 1] = (p.getY(i) - min.y) / (max.y - min.y)
  }
  geometry.setAttribute('optic', new THREE.BufferAttribute(uv, 2))
  const light = { value: 0 }
  material.side = THREE.DoubleSide
  material.forceSinglePass = true
  material.depthWrite = false
  material.onBeforeCompile = shader => {
    shader.uniforms.evening = light
    shader.vertexShader = 'attribute vec2 optic; varying vec2 vOptic;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOptic=optic;')
    shader.fragmentShader = 'uniform float evening; varying vec2 vOptic;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        float graze = 1. - abs(dot(normalize(vViewPosition), normal));
        float pane = abs(vOptic.x);
        float line = vOptic.y + .24 * pane + .065 * normal.x - .851;
        float glint = (1.-smoothstep(.006,.037,abs(line))) * smoothstep(.16,.33,pane)
                     * (1.-smoothstep(.704,.948,pane));
        float gleam = .009 + glint * (.091 + .13 * graze);
        diffuseColor.a = mix(diffuseColor.a,gleam,evening);
        outgoingLight = mix(outgoingLight,vec3(.37,.61,1.),evening);
        #include <opaque_fragment>`)
  }
  return n => { light.value = n }
}

/** `gltf`: the address of the file, or a promise of what is in it. */
export async function character(gltf, id) {
  if (id) loadSheet().catch(() => {}) // not only when the figure is here
  const { scene } = await (typeof gltf === 'string' ? insist(() => loader.loadAsync(gltf)) : gltf)
  const joints = {}, meshes = {}
  shadows(scene)
  scene.traverse(o => {
    if (o.isBone) joints[o.name] = o
    if (o.isMesh) {
      meshes[o.name] = o
      o.frustumCulled = false
      if (o.name === 'Glass' || o.name === 'Frame') o.castShadow = false
    }
  })
  if (!joints.head || !joints.handR) throw new Error('Missing character joints')
  const express = id && await makeFace(scene, id)
  const reflect = meshes.Glass && optics(meshes.Glass)
  const dusk = n => { express?.dusk?.(n); reflect?.(n) }
  const object = new THREE.Group()
  object.name = id ? (id === 5 ? 'Sitter' : 'Host') : 'Sleeves'
  scene.rotation.y = Math.PI
  scene.scale.setScalar(DESK_SCALE)
  object.add(scene)
  return { object, joints, meshes, express, dusk }
}

/** `came`: hears how much of the file is here, 0–1. */
export async function loadFigure(came) {
  const f = await character(take(small('models/figure.glb'), url => loader.loadAsync(url, came && (e => came(e.loaded / (e.total || 1e6)))), came).finally(() => came?.(1)), 5)
  f.meshes.Shell.boundingSphere = new THREE.Sphere(new THREE.Vector3(-0.38, 4.31, -0.27), 5.8) // or three would move each of his 35,000 corners with its bones, right before his first picture, to find out where he is
  return f
}
export const loadArms = () => character(armsUrl, 0)
/** Talon in the exhibition. */
export const loadHost = () => character(take(small('models/host.glb'), url => loader.loadAsync(url)), 2)

