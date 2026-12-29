// Pictures for the graphics card. As a bitmap one is unpacked beside the page; as an <img> it would be at the moment it is first drawn, and the page would stand still for that.
import * as THREE from 'three'
import { insist, take } from '../lib/keep.js'
import { small } from '../lib/small.js'

// Before version 17 Safari gets the colours of such a bitmap wrong; three's own loader for models makes the same exception.
const old = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) && +(navigator.userAgent.match(/Version\/(\d+)/)?.[1] ?? 99) < 17

/** `path`: in public/, or a whole address. `flip`: the first row of the texture is the last one of the picture, as three has it for everything but models. */
export async function picture(path, { srgb = true, flip = true, anisotropy = 8 } = {}) {
  const load = how => (/^(\w+:|\/|\.)/.test(path) ? insist(() => how(path)) : take(small(path), how)), t = new THREE.Texture()
  const bitmap = url => new THREE.ImageBitmapLoader().setOptions({ premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: flip ? 'flipY' : 'none' }).loadAsync(url)
  t.image = await (old ? Promise.reject() : load(bitmap)).then(i => { flip = false; return i }).catch(() => load(url => new THREE.ImageLoader().loadAsync(url)))
  t.flipY = flip; t.anisotropy = anisotropy
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
}
