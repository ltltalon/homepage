// How the walls, floors and ceilings are drawn: their colour times the light that was worked out for them, minus the shadows of what moves about in the rooms.
// The floor is polished a little and mirrors the walls: not what stands in the room, only the room itself, which is known.
import * as THREE from 'three'
import { BUILT, OUT, ROOM, ROOMS } from '../layout.js'
import { ATLAS } from './shell.js'

/** The light map holds the root of the light, up to this much. bake.py has the same number. */
export const MOST = 2.4

/**
 * `made`: what shell.js gives back. `light`: the light map, `lamps`: how much of it comes from the lamps of a room, which come up when the camera is there.
 * Back: the material; its uniform `lit` has one number for every room, and one for the stairs.
 */
export function surface(made, { light, lamps }) {
  // where the back wall and the side walls of a room are on the map: pixel = a + b * unit
  const place = c => new THREE.Vector4((c.x + 0.5 - c.x0 * (c.w - 1) / c.wide) / ATLAS, (c.y + 0.5 - c.y0 * (c.h - 1) / c.high) / ATLAS, (c.w - 1) / c.wide / ATLAS, (c.h - 1) / c.high / ATLAS)
  const all = [...ROOMS.map(r => ({ x: r.at[0], y: r.at[1], c: new THREE.Color(r.c), at: made.at[r.n] })), { x: (OUT.bay[0] + OUT.bay[1]) / 2, y: 0, c: new THREE.Color('#f4f0e7'), at: made.at[4] }]
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.lights, {
    light: { value: null }, lamps: { value: null }, lit: { value: new Float32Array(9).fill(1) }, bare: { value: light ? 0 : 1 },
    rooms: { value: all.map((r, i) => new THREE.Vector3(r.x, r.y, i < 8 ? ROOM.w / 2 : (OUT.bay[1] - OUT.bay[0]) / 2)) }, paint: { value: all.map(r => r.c) },
    backs: { value: all.map(r => place(r.at.back)) }, lefts: { value: all.map(r => place(r.at.left)) }, rights: { value: all.map(r => place(r.at.right)) },
  }])
  uniforms.light.value = light; uniforms.lamps.value = lamps // after the merge, which copies what it is given
  return new THREE.ShaderMaterial({
    lights: true, toneMapped: false, uniforms, defines: { MOST: MOST.toFixed(3), HALF: (ROOM.d / 2).toFixed(1), HIGH: ROOM.h.toFixed(1), STEEP: '2.5', DEEP: (ROOM.h + BUILT.slab).toFixed(1), UP: (ROOM.h + BUILT.slab / 2).toFixed(1) }, // STEEP: how much a ray towards the lamps climbs on its way to the left
    vertexShader: /* glsl */`
      attribute vec3 color; attribute vec2 tag; uniform float lit[9];
      varying vec3 vAt, vPaint, vFace; varying vec2 vMap; varying vec3 vTag;
      #include <common>
      #include <shadowmap_pars_vertex>
      void main() {
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <project_vertex>
        #include <worldpos_vertex>
        #include <shadowmap_vertex>
        vAt = (modelMatrix * vec4(position, 1.0)).xyz; vPaint = color; vFace = normal; vMap = uv; vTag = vec3(tag, lit[int(tag.x + 0.5)]);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D light, lamps; uniform float bare; uniform vec3 rooms[9], paint[9]; uniform vec4 backs[9], lefts[9], rights[9];
      varying vec3 vAt, vPaint, vFace; varying vec2 vMap; varying vec3 vTag;
      #include <common>
      #include <bsdfs>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      // How much of the lamp gets here. Every storey has its own, the upper one first. A ray towards it that meets the wall on the left has come to its end: whatever hangs in the next room throws no shadow through that wall.
      float open() {
        float all = 1.0, wall = vAt.x - rooms[int(vTag.x + 0.5)].x + rooms[int(vTag.x + 0.5)].z; vec4 at; DirectionalLightShadow l;
        #pragma unroll_loop_start
        for (int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++) {
          if ((UNROLLED_LOOP_INDEX == 0) == (vAt.y > UP)) {
            l = directionalLightShadows[ i ]; at = vDirectionalShadowCoord[ i ];
            all = getShadow(directionalShadowMap[ i ], l.shadowMapSize, l.shadowIntensity, l.shadowBias, l.shadowRadius, at);
            if (all < 1.0 && wall < 20.0) { at.z -= max(0.0, wall) * STEEP / DEEP; all = min(1.0, all + 1.0 - getShadow(directionalShadowMap[ i ], l.shadowMapSize, l.shadowIntensity, l.shadowBias, l.shadowRadius, at)); } // depth in the map is height: light.js
          }
        }
        #pragma unroll_loop_end
        return all;
      }
      vec3 fallen(vec2 at) { vec3 e = texture2D(light, at).rgb; return e * e * MOST * (1.0 - texture2D(lamps, at).r * (1.0 - vTag.z)); }
      // The page's tone mapping (three's Neutral) without its toe, which takes a little from every channel and turns a deep green into another green. Here a wall in full light has the project's colour to the letter.
      vec3 shown(vec3 c) { float peak = max(c.r, max(c.g, c.b)), p = 1.0 - 0.0576 / (peak - 0.52); return peak < 0.76 ? c : mix(c * p / peak, vec3(p), 1.0 - 1.0 / (0.15 * (peak - p) + 1.0)); }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float mottle(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
      void main() {
        vec3 e = fallen(vMap), own = vPaint;
        if (bare > 0.5) e = vec3(0.62 + 0.3 * vFace.y + 0.2 * vFace.z - 0.12 * vFace.x);
        if (vTag.y > 1.5) { e = vec3(0.82); own *= 1.0 - 0.2 * smoothstep(0.42, 0.46, abs(fract(vAt.z / 4.2) - 0.5)); } // the roof, in sheets of zinc
        // what stands in the way of the lamp takes away its part of the light, and the rest stays
        float shade = 1.0 - open();
        e *= 1.0 - shade * (vFace.y > 0.5 ? 0.46 : 0.34) * vec3(1.0, 0.985, 0.95);
        if (vTag.y > 0.5 && vTag.y < 1.5) {
          int n = int(vTag.x + 0.5); vec3 q = rooms[n], to = normalize(vAt - cameraPosition), off = vec3(to.x, -to.y, to.z);
          // slabs of polished concrete, 1.6 m wide, with a fine joint
          vec2 g = vec2(vAt.x - q.x, vAt.z + HALF) / 16.0, near = abs(fract(g - 0.5) - 0.5) * 16.0, wide = fwidth(g) * 16.0; vec2 cut = (1.0 - smoothstep(vec2(0.05), 0.05 + wide, near)) * min(vec2(1.0), 0.11 / wide);
          own *= (1.0 - 0.3 * max(cut.x, cut.y)) * (0.975 + 0.03 * mottle(vAt.xz * 0.21) + 0.022 * mottle(vAt.xz * 1.3) + 0.012 * (hash(floor(g)) - 0.5));
          // the walls in it: the back wall or the one at the side, whichever the look meets first
          float x = vAt.x - q.x, tb = (vAt.z + HALF) / max(0.001, -off.z), ts = ((off.x > 0.0 ? q.z : -q.z) - x) / (abs(off.x) < 0.0001 ? 0.0001 : off.x), t = min(tb, ts);
          vec3 b = vAt + off * tb, s = vAt + off * ts; float up = min(HIGH - 0.5, max(0.8, t * off.y));
          vec3 far = fallen(backs[n].xy + backs[n].zw * vec2(clamp(b.x - q.x + q.z, 0.3, q.z * 2.0 - 0.3), up)), side = off.x > 0.0 ? fallen(rights[n].xy + rights[n].zw * vec2(clamp(s.z + HALF, 0.3, 49.7), up)) : fallen(lefts[n].xy + lefts[n].zw * vec2(clamp(HALF - s.z, 0.3, 49.7), up));
          if (bare > 0.5) far = side = vec3(0.8);
          vec3 seen = mix(side, far, smoothstep(-0.09, 0.09, (ts - tb) / max(1.0, t))) * paint[n];
          float grazing = pow(1.0 - clamp(-to.y, 0.0, 1.0), 5.0);
          gl_FragColor = vec4(mix(own * e, seen, 0.02 + 0.5 * grazing), 1.0);
        } else gl_FragColor = vec4(own * e, 1.0);
        gl_FragColor.rgb = shown(gl_FragColor.rgb);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (hash(gl_FragCoord.xy + 0.5) - 0.5) / 160.0; // a little grain, or the soft light would show its steps
      }`,
  })
}
