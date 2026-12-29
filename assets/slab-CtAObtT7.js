import{$n as e,An as t,Bn as n,Cn as r,Fr as i,In as a,Kr as o,Mn as s,Mr as c,On as l,Rt as u,Yn as d,ei as f,gn as p,jn as m,kr as h,mr as g,nr as _,pr as v,ri as y,rt as b,ti as x,un as S,vn as C,vr as w,yr as T}from"./index-BkXzYQgG.js";var E={w:31.012,h:60,rise:2.9952,plate:1},D=C(),O=(e=`relief`)=>D(e,()=>b(`models/${e}.webp`)),k=()=>D(`heights`,async()=>{let e=await(await p(`./models/relief.bin`)).arrayBuffer(),[t,n,r]=new Uint16Array(e,4,3),i=S(),a=new Uint8Array(await new Response(new Blob([new Uint8Array(e,12)]).stream().pipeThrough(new DecompressionStream(`deflate-raw`))).arrayBuffer()),o=t*n,s=new Uint16Array(o),c=new Float32Array(o),l=2**r-1;for(let e=0,r=0;e<n;e++){for(let i=0;i<t;i++,r++){let u=i?s[r-1]:e?s[r-t]:0,d=e?s[r-t]:u,f=i&&e?s[r-t-1]:d,p=u<d?u:d,m=u<d?d:u,h=a[r]|a[o+r]<<8;s[r]=(f>=m?p:f<=p?m:u+d-f)+(h>>1^-(h&1)),c[(n-1-e)*t+i]=s[r]/l}await i()}return{w:t,h:n,z:c}}),A=`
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
}`,j,M=(e,t)=>j??=N(e,t);async function N(t,{w:r,h:a,z:o}){let l=new n(o,r,a,i,d);l.needsUpdate=!0;let p=new y(r,a,{type:_,depthBuffer:!1,generateMipmaps:!0,minFilter:g,magFilter:v,anisotropy:8}),m=new T(new h(2,2),new c({glslVersion:e,depthTest:!1,depthWrite:!1,uniforms:{uZ:{value:l},uGrid:{value:new f(r,a)},uSize:{value:new x(E.w,E.h,E.rise)}},vertexShader:`in vec3 position; in vec2 uv; out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,fragmentShader:`precision highp float; precision highp int; precision highp sampler2D;`+A}));m.frustumCulled=!1;let b=new s;await u(t,m,b);let S=t.getRenderTarget();return t.setRenderTarget(p),t.render(m,b),t.setRenderTarget(S),m.geometry.dispose(),m.material.dispose(),l.dispose(),p.texture}async function P({w:e,h:n,z:r},[i,a,s],c,u,d=S()){let f=(t,i)=>{let a=t*(e-1),o=i*(n-1),s=Math.min(e-2,a|0),c=Math.min(n-2,o|0),l=a-s,u=o-c,d=c*e+s;return(r[d]*(1-l)+r[d+1]*l)*(1-u)+(r[d+e]*(1-l)+r[d+e+1]*l)*u},p=2*(c+u),h=c*u+p*2,g=new Float32Array(h*3),_=new Int8Array(h*4),v=new Float32Array(h*2),y=new Uint32Array(((c-1)*(u-1)+p)*6),b=0,C=0,w=(e,t,n,r,o,s)=>{let c=b*3,l=b*4,u=b*2;return g[c]=(e-.5)*i,g[c+1]=(t-.5)*a,g[c+2]=n,_[l]=r*127,_[l+1]=o*127,_[l+2]=s*127,v[u]=e,v[u+1]=t,b++},T=(e,t,n)=>{y[C]=e,y[C+1]=t,y[C+2]=n,C+=3};for(let e=0;e<u;e++){for(let t=0;t<c;t++)w(t/(c-1),e/(u-1),f(t/(c-1),e/(u-1))*s,0,0,1);await d()}for(let e=0;e<u-1;e++){for(let t=0;t<c-1;t++){let n=e*c+t,r=n+1,i=n+c,a=i+1;T(n,r,a),T(n,a,i)}await d()}let E=C,D=(e,t,n,r)=>{for(let i=0;i<e;i++){let[a,o]=t(i/(e-1)),c=w(a,o,f(a,o)*s,n,r,0);w(a,o,0,n,r,0),i&&(T(c-2,c-1,c+1),T(c-2,c+1,c))}};D(c,e=>[e,0],0,-1),D(u,e=>[1,e],1,0),D(c,e=>[1-e,1],0,1),D(u,e=>[0,1-e],-1,0);let O=new m;return O.setAttribute(`position`,new t(g.subarray(0,b*3),3)),O.setAttribute(`normal`,new t(_.subarray(0,b*4),4,!0)),O.setAttribute(`uv`,new t(v.subarray(0,b*2),2)),O.setIndex(new t(y.subarray(0,C),1)),O.addGroup(0,E,0),O.addGroup(E,C-E,1),O.boundingBox=new l(new x(-i/2,-a/2,0),new x(i/2,a/2,s)),O.boundingSphere=O.boundingBox.getBoundingSphere(new o),O}function F(e,t){return e.onBeforeCompile=e=>{Object.assign(e.uniforms,t),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>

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
  if (vFront > .5) normal = normalize(vBasis * vec3(carved.xy * vRise, sqrt(max(.0004, 1. - dot(carved.xy, carved.xy)))));`).replace(`#include <lights_fragment_begin>`,r.lights_fragment_begin.replace(`getDirectionalLightInfo( directionalLight, directLight );`,`getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= other * lit(uSun, 1e3, .05);`).replace(`getSpotLightInfo( spotLight, geometryPosition, directLight );`,`getSpotLightInfo( spotLight, geometryPosition, directLight ); directLight.color *= other; if (NUM_DIR_LIGHTS + UNROLLED_LOOP_INDEX == 0) directLight.color *= lit(uSun, 1e3, .05);`)).replace(`#include <lights_fragment_end>`,`#include <lights_fragment_end>
  if (dot(uGlow, vec3(1.)) > .001 && beam > 0.) {
    vec3 l = uLamp - vLocal; float away = length(l); l /= away; IncidentLight lamp;
    lamp.color = uGlow * beam * lit(l, away, .08); lamp.direction = normalize(vBasis * l); lamp.visible = true;
    RE_Direct(lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
  float open = mix(1., max(.2, carved.w * carved.w), vRise * step(.5, vFront)) * other;
  reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open;`)},e.customProgramCacheKey=()=>`relief`,e}var I=new w,L=new x;function R(e,t,n){t.isDirectionalLight?L.setFromMatrixPosition(t.target.matrixWorld):L.setFromMatrixPosition(n.matrixWorld),e.uSun.value.setFromMatrixPosition(t.matrixWorld).sub(L).transformDirection(I.copy(n.matrixWorld).invert())}var z=(e,{w:t,h:n},r)=>({uRelief:{value:e},uGrid:{value:new f(t,n)},uSize:{value:new x(...r)},uGrow:{value:0},uWave:{value:0},uFrom:{value:new f(.5,.5)},uSun:{value:new x(0,0,1)},uLamp:{value:new x},uAim:{value:new f},uGlow:{value:new a(0,0,0)},uReach:{value:1},uRoom:{value:1},uDim:{value:0},uBare:{value:0}});export{O as a,M as c,k as i,F as n,z as o,P as r,R as s,E as t};