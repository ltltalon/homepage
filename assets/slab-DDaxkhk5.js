import{Ar as e,Ir as t,Ln as n,Mn as r,Nn as i,Nr as a,Rt as o,Vn as s,Xn as c,_n as l,br as u,er as d,hr as f,ii as p,jn as m,kn as h,mr as g,ni as _,qr as v,rr as y,rt as b,ti as x,un as S,wn as C,yn as w,yr as T}from"./index-Ly43f_C_.js";var E={w:31.012,h:60,rise:2.9952,plate:1},D=w(),O=(e=`relief`)=>D(e,()=>b(`models/${e}.webp`)),k=()=>D(`heights`,async()=>{let e=await(await l(`./models/relief.bin`)).arrayBuffer(),[t,n,r]=new Uint16Array(e,4,3),i=S(),a=new Uint8Array(await new Response(new Blob([new Uint8Array(e,12)]).stream().pipeThrough(new DecompressionStream(`deflate-raw`))).arrayBuffer()),o=t*n,s=new Uint16Array(o),c=new Float32Array(o),u=2**r-1;for(let e=0,r=0;e<n;e++){for(let i=0;i<t;i++,r++){let l=i?s[r-1]:e?s[r-t]:0,d=e?s[r-t]:l,f=i&&e?s[r-t-1]:d,p=l<d?l:d,m=l<d?d:l,h=a[r]|a[o+r]<<8;s[r]=(f>=m?p:f<=p?m:l+d-f)+(h>>1^-(h&1)),c[(n-1-e)*t+i]=s[r]/u}await i()}return{w:t,h:n,z:c}}),A=`
in vec2 vUv; out vec4 o; uniform sampler2D uZ; uniform vec2 uGrid; uniform vec3 uSize;
float z(ivec2 p) { return texelFetch(uZ, clamp(p, ivec2(0), ivec2(uGrid) - 1), 0).r * uSize.z; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); vec2 cell = uSize.xy / (uGrid - 1.);
  float here = z(p);
  ivec2 a = max(p - 1, ivec2(0)), b = min(p + 1, ivec2(uGrid) - 1);
  vec2 slope = vec2(z(ivec2(b.x, p.y)) - z(ivec2(a.x, p.y)), z(ivec2(p.x, b.y)) - z(ivec2(p.x, a.y))) / (vec2(b - a) * cell);
  // how much of the sky each spot sees: the highest horizon in sixteen directions
  float open = 0.;
  for (int d = 0; d < 16; d++) {
    float g = (float(d) + .5) * .3926991; vec2 dir = vec2(cos(g), sin(g)); float horizon = 0.;
    for (int s = 1; s <= 11; s++) { float r = .9 * pow(1.52, float(s)); horizon = max(horizon, (z(p + ivec2(round(dir * r))) - here) / (r * cell.x)); }
    open += 1. - horizon / sqrt(1. + horizon * horizon);
  }
  o = vec4(normalize(vec3(-slope, 1.)).xy, here / uSize.z, open / 16.);
}`,j,M=(e,t)=>j??=N(e,t);async function N(n,{w:r,h:l,z:m}){let h=new s(m,r,l,t,c);h.needsUpdate=!0;let v=new p(r,l,{type:y,depthBuffer:!1,generateMipmaps:!0,minFilter:f,magFilter:g,anisotropy:8}),b=new u(new e(2,2),new a({glslVersion:d,depthTest:!1,depthWrite:!1,uniforms:{uZ:{value:h},uGrid:{value:new x(r,l)},uSize:{value:new _(E.w,E.h,E.rise)}},vertexShader:`in vec3 position; in vec2 uv; out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,fragmentShader:`precision highp float; precision highp int; precision highp sampler2D;`+A}));b.frustumCulled=!1;let S=new i;await o(n,b,S);let C=n.getRenderTarget();return n.setRenderTarget(v),n.render(b,S),n.setRenderTarget(C),b.geometry.dispose(),b.material.dispose(),h.dispose(),v.texture}async function P({w:e,h:t,z:n},[i,a,o],s,c,l=S()){let u=(r,i)=>{let a=r*(e-1),o=i*(t-1),s=Math.min(e-2,a|0),c=Math.min(t-2,o|0),l=a-s,u=o-c,d=c*e+s;return(n[d]*(1-l)+n[d+1]*l)*(1-u)+(n[d+e]*(1-l)+n[d+e+1]*l)*u},d=2*(s+c),f=s*c+d*2,p=new Float32Array(f*3),g=new Int8Array(f*4),y=new Float32Array(f*2),b=new Uint32Array(((s-1)*(c-1)+d)*6),x=0,C=0,w=(e,t,n,r,o,s)=>{let c=x*3,l=x*4,u=x*2;return p[c]=(e-.5)*i,p[c+1]=(t-.5)*a,p[c+2]=n,g[l]=r*127,g[l+1]=o*127,g[l+2]=s*127,y[u]=e,y[u+1]=t,x++},T=(e,t,n)=>{b[C]=e,b[C+1]=t,b[C+2]=n,C+=3};for(let e=0;e<c;e++){for(let t=0;t<s;t++)w(t/(s-1),e/(c-1),u(t/(s-1),e/(c-1))*o,0,0,1);await l()}for(let e=0;e<c-1;e++){for(let t=0;t<s-1;t++){let n=e*s+t,r=n+1,i=n+s,a=i+1;T(n,r,a),T(n,a,i)}await l()}let E=C,D=(e,t,n,r)=>{for(let i=0;i<e;i++){let[a,s]=t(i/(e-1)),c=w(a,s,u(a,s)*o,n,r,0);w(a,s,0,n,r,0),i&&(T(c-2,c-1,c+1),T(c-2,c+1,c))}};D(s,e=>[e,0],0,-1),D(c,e=>[1,e],1,0),D(s,e=>[1-e,1],0,1),D(c,e=>[0,1-e],-1,0);let O=new r;return O.setAttribute(`position`,new m(p.subarray(0,x*3),3)),O.setAttribute(`normal`,new m(g.subarray(0,x*4),4,!0)),O.setAttribute(`uv`,new m(y.subarray(0,x*2),2)),O.setIndex(new m(b.subarray(0,C),1)),O.addGroup(0,E,0),O.addGroup(E,C-E,1),O.boundingBox=new h(new _(-i/2,-a/2,0),new _(i/2,a/2,o)),O.boundingSphere=O.boundingBox.getBoundingSphere(new v),O}function F(e,t){return e.onBeforeCompile=e=>{Object.assign(e.uniforms,t),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>

uniform float uGrow, uWave; uniform vec2 uFrom; uniform vec3 uSize;
float rise(vec2 p) {
  float t = clamp(uGrow * (1. + uWave * 1.1) - uWave * 1.1 * distance(p * uSize.xy, uFrom * uSize.xy) / length(uSize.xy), 0., 1.);
  return mix(t, 1. - exp(-5.2 * t) * cos(5.4 * t) * (1. - t), uWave);
}
varying vec2 vAt; varying vec3 vLocal; varying float vRise, vFront; flat varying mat3 vBasis;`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
  vAt = uv; vFront = normal.z; vRise = rise(uv); transformed.z *= vRise; vLocal = transformed; vBasis = mat3(modelViewMatrix);`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
uniform sampler2D uRelief; uniform vec2 uGrid; uniform vec3 uSize, uSun, uLamp, uGlow; uniform vec2 uAim; uniform float uReach, uRoom, uDim, uBare;
varying vec2 vAt; varying vec3 vLocal; varying float vRise, vFront; flat varying mat3 vBasis; // vFront is 0 on the four sides: they are simply flat
vec2 cell(vec2 p) { return (p * (uGrid - 1.) + .5) / uGrid; } // the samples sit on the edges of the slab, texels do not
/** Follows the light from a spot on the surface over the heights: 1 in the open, 0 behind a ridge. */
float lit(vec3 l, float far, float soft) {
  if (vFront < .5) return 1.;
  if (l.z < .01) return 0.;
  float top = uSize.z * vRise, from = vLocal.z, reach = min(far, (top - from) / l.z);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 1.;
  for (int i = 0; i < 26; i++) {
    float t = reach * pow((float(i) + .35 + jitter * .65) / 26., 1.35) + .004 * uSize.x;
    float over = textureLod(uRelief, cell(vAt + l.xy * t / uSize.xy), 0.).z * top - (from + l.z * t);
    s = min(s, 1. - over / (soft * t + .004 * uSize.x));
  }
  return smoothstep(0., 1., s);
}`).replace(`#include <map_fragment>`,`#include <map_fragment>
  vec4 carved = texture2D(uRelief, cell(vAt)); // the slopes, the height and the openness of this spot
  float beam = distance(vLocal.xy, uAim) / uReach; beam = beam < 1. ? pow(1. - beam * beam, 1.6) : 0.;
  float bare = uBare * smoothstep(.04, .62, beam) * vRise * step(.5, vFront), other = uRoom * (1. - uDim * beam);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .845, .81), bare);`).replace(`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, .92, bare);`).replace(`#include <normal_fragment_maps>`,`
  if (vFront > .5) normal = normalize(vBasis * vec3(carved.xy * vRise, sqrt(max(.0004, 1. - dot(carved.xy, carved.xy)))));`).replace(`#include <lights_fragment_begin>`,C.lights_fragment_begin.replace(`getDirectionalLightInfo( directionalLight, directLight );`,`getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= other * lit(uSun, 1e3, .05);`).replace(`getSpotLightInfo( spotLight, geometryPosition, directLight );`,`getSpotLightInfo( spotLight, geometryPosition, directLight ); directLight.color *= other; if (NUM_DIR_LIGHTS + UNROLLED_LOOP_INDEX == 0) directLight.color *= lit(uSun, 1e3, .05);`)).replace(`#include <lights_fragment_end>`,`#include <lights_fragment_end>
  if (dot(uGlow, vec3(1.)) > .001 && beam > 0.) {
    vec3 l = uLamp - vLocal; float away = length(l); l /= away; IncidentLight lamp;
    lamp.color = uGlow * beam * lit(l, away, .08); lamp.direction = normalize(vBasis * l); lamp.visible = true;
    RE_Direct(lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
  float open = mix(1., max(.2, carved.w * carved.w), vRise * step(.5, vFront)) * other;
  reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open;`)},e.customProgramCacheKey=()=>`relief`,e}var I=new T,L=new _;function R(e,t,n){t.isDirectionalLight?L.setFromMatrixPosition(t.target.matrixWorld):L.setFromMatrixPosition(n.matrixWorld),e.uSun.value.setFromMatrixPosition(t.matrixWorld).sub(L).transformDirection(I.copy(n.matrixWorld).invert())}var z=(e,{w:t,h:r},i)=>({uRelief:{value:e},uGrid:{value:new x(t,r)},uSize:{value:new _(...i)},uGrow:{value:0},uWave:{value:0},uFrom:{value:new x(.5,.5)},uSun:{value:new _(0,0,1)},uLamp:{value:new _},uAim:{value:new x},uGlow:{value:new n(0,0,0)},uReach:{value:1},uRoom:{value:1},uDim:{value:0},uBare:{value:0}});export{O as a,M as c,k as i,F as n,z as o,P as r,R as s,E as t};