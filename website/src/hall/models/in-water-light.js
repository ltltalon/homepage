// Card that knows how light it is under the roof, and how light when the roof is up, and goes from one to the other line by line as the wave passes overhead.
// Both come from models/hall/in-water/build.py: for what is large in one picture (red: up, green: on), for bars and columns in the colours of their corners.
import * as THREE from 'three'
import { shade, stuff } from './shelf.js'
import { HIGH, M, X, Y, Z } from './in-water-size.js'

const TALL = 2.3, LONG = 5 //  metres: the pieces the concrete is cast in, by the rings on the columns, and the stones of the square
const DEEP = 0.72 // how much of the light that is worked out is put into the colour of the card itself; the rest is up to the lamps

/** `lift`: how far the roof has come up over each of the nine lines of columns, 0…1. */
export async function lit(lift) {
  const uLift = { value: lift }, ao = await shade('in-water')
  const make = (name, corners) => {
    const m = stuff(name, { ao: corners ? null : ao, shaded: corners, name: 'in-water ' + name + (corners ? ' thin' : '') })
    if (m.userData.lit) { m.userData.lit.value = lift; return m }
    const before = m.onBeforeCompile, key = m.customProgramCacheKey()
    m.userData.lit = uLift
    m.onBeforeCompile = sh => {
      before(sh)
      sh.uniforms.uLift = m.userData.lit
      sh.fragmentShader = sh.fragmentShader.replace('uniform float uScale;', `uniform float uScale; uniform float uLift[9];
        float score(float x, float every) { float d = abs(fract(x / every + .5) - .5) * every, w = max(fwidth(x), 1e-4); return clamp((.022 - d) / w + .5, 0., 1.) * min(1., .044 / w); }
        float open(vec2 light) { float k = clamp((vAt.x - ${X(0).toFixed(3)}) / ${(10 * M).toFixed(3)}, 0., 8.); int i = int(min(k, 7.)); return mix(light.g, light.r, mix(uLift[i], uLift[i + 1], k - float(i))); }`)
        .replace('pow(texture2D(aoMap, vAoMapUv).r, 0.55)', `pow(open(texture2D(aoMap, vAoMapUv).rg), ${DEEP})`)
        .replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', 'open(texture2D(aoMap, vAoMapUv).rg)'))
        .replace('#include <roughnessmap_fragment>', corners ? '#include <roughnessmap_fragment>' : `{ // scored with a blunt knife
          vec3 n = abs(vFace); vec2 at = vec2(vAt.x - ${X(0).toFixed(3)}, vAt.z - ${Z(0).toFixed(3)}); float deep = 0.;
          if (vAt.y > ${Y(0.2).toFixed(3)} && n.y < .3) deep = max(score(vAt.y - ${Y(0).toFixed(3)}, ${(TALL * M).toFixed(3)}), score(n.x > n.z ? at.y : at.x, ${(LONG * M).toFixed(3)}));
          else if (n.y > .9 && abs(vAt.y - ${Y(0).toFixed(3)}) < .01) deep = max(score(at.x, ${(LONG * M).toFixed(3)}), score(at.y, ${(LONG * M).toFixed(3)}));
          else if (n.y > .9 && at.x < 0. && abs(vAt.y - ${Y(HIGH - 0.35).toFixed(3)}) < .01) deep = score(at.y, ${(10 * M).toFixed(3)});
          diffuseColor.rgb *= 1. - .16 * deep;
        }
        #include <roughnessmap_fragment>`)
        .replace('#include <color_fragment>', corners ? `diffuseColor.rgb *= pow(open(vColor.rg), ${DEEP});` : '#include <color_fragment>')
    }
    m.customProgramCacheKey = () => key + ' in-water' + (corners ? ' thin' : '')
    return m
  }
  return { card: make('card'), grey: make('grey'), 'card.thin': make('card', true) }
}
