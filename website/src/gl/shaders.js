// Safari compiles a shader from the first letter to the last, a fifth of a second for each of the large ones, and the first visit to the page is made of that. But it knows a text again that it has compiled before.
// three writes another one for every material that has a picture or none, colours in its corners or none, one side or two, and lets the page show through or not. Here all of them get the same text: the corners say what applies (`vHas`). The sums are the same, and so are the pictures.
import * as THREE from 'three'

const chunks = THREE.ShaderChunk
function change(name, from, to) {
  if (!chunks[name].includes(from)) throw new Error(`three has another ${name} now`)
  chunks[name] = chunks[name].replaceAll(from, to)
}

const COLOURED = '#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )', TINTED = '#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )'
change('color_pars_vertex', COLOURED, '#if 1')
change('color_vertex', COLOURED, '#if 1')
change('color_pars_fragment', TINTED, '#if 1')
change('color_fragment', TINTED, '#if 1')

// x: there is a picture; y: nothing shines through
change('uv_pars_vertex', `#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif`, `varying vec2 vMapUv, vHas;
#ifdef USE_MAP
	uniform mat3 mapTransform;
#endif`)
change('uv_vertex', `#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif`, `vMapUv = vHas = vec2( 0.0 );
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy; vHas.x = 1.0;
#endif
#ifdef SOLID
	vHas.y = 1.0;
#endif`)
change('uv_pars_fragment', `#ifdef USE_MAP
	varying vec2 vMapUv;
#endif`, `#define HAS
varying vec2 vMapUv, vHas;`)
change('map_pars_fragment', '#ifdef USE_MAP', '#if 1')
change('map_fragment', '#ifdef USE_MAP', '#if 1')
change('map_fragment', 'diffuseColor *= sampledDiffuseColor;', 'diffuseColor *= vHas.x > 0.5 ? sampledDiffuseColor : vec4( 1.0 );')
change('opaque_fragment', `#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif`, `#ifdef OPAQUE
diffuseColor.a = 1.0;
#elif defined( HAS )
if ( vHas.y > 0.5 ) diffuseColor.a = 1.0;
#endif`)
// what has one side only shows its front, even if that is the back
change('normal_fragment_begin', '#ifdef DOUBLE_SIDED', '#if 1')

// a shadow needs the picture only where that has holes
for (const [kind, name] of [['vertexShader', 'uv_vertex'], ['fragmentShader', 'map_fragment']]) THREE.ShaderLib.depth[kind] = THREE.ShaderLib.depth[kind].replace(`#include <${name}>`, `#ifdef USE_ALPHATEST\n#include <${name}>\n#endif`)

/** For all materials that have no changes of their own. */
THREE.Material.prototype.onBeforeCompile = function (s) {
  if (!s.opaque || !s.vertexShader.includes('#include <uv_vertex>') || !s.fragmentShader.includes('#include <opaque_fragment>')) return
  s.opaque = false; s.vertexShader = '#define SOLID\n' + s.vertexShader
}
