// A plain box in the place of something that is not there yet: on the lab page, and while a piece is still being built.
import * as THREE from 'three'

export function standIn({ size: [w, h, d], wall }, color = 0xe6dccb) {
  const g = new THREE.BoxGeometry(w, h, d)
  g.translate(0, wall ? 0 : h / 2, wall ? d / 2 : 0)
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.9 }))
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x120806, transparent: true, opacity: 0.5 })))
  m.castShadow = m.receiveShadow = true
  return m
}
