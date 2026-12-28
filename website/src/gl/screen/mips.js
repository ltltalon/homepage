// The small copies of a texture blend parts
// that only lie side by side in the file.
// So stop before those copies are used.
export function sample(gl, last, aniso) {
  const T = gl.TEXTURE_2D
  const L = gl.TEXTURE_MAX_LOD
  const more = gl.getExtension(
    'EXT_texture_filter_anisotropic')

  gl.texParameterf(T, L, last)
  if (more) gl.texParameterf(T,
    more.TEXTURE_MAX_ANISOTROPY_EXT, aniso)
  // the sampler alone: no second upload
}
