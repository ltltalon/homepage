import{$n as e,Bn as t,Cr as n,Fr as r,Hr as i,Ln as a,Lt as o,Mr as s,Nn as c,Vr as l,Wr as u,ar as d,bn as f,en as p,er as m,fn as h,gn as g,hn as _,hr as v,ir as y,mn as b,nn as x,sn as S,tn as C,vr as w,wn as T,xr as E}from"./index-zogx0Pgl.js";var D=e=>`./models/${e}`,O={w:31.012,h:60,rise:2.9952,plate:1},k=x(),A=(e=`relief`)=>k(e,async()=>{let t=await C(()=>new r().loadAsync(D(e+`.webp`)));return t.colorSpace=n,t.anisotropy=8,t}),j=()=>k(`heights`,async()=>{let e=await(await p(D(`relief.bin`))).arrayBuffer(),[t,n,r]=new Uint16Array(e,4,3),i=new Uint8Array(await new Response(new Blob([new Uint8Array(e,12)]).stream().pipeThrough(new DecompressionStream(`deflate-raw`))).arrayBuffer()),a=t*n,o=new Uint16Array(a),s=new Float32Array(a),c=2**r-1;for(let e=0,r=0;e<n;e++)for(let l=0;l<t;l++,r++){let u=l?o[r-1]:e?o[r-t]:0,d=e?o[r-t]:u,f=l&&e?o[r-t-1]:d,p=u<d?u:d,m=u<d?d:u,h=i[r]|i[a+r]<<8;o[r]=(f>=m?p:f<=p?m:u+d-f)+(h>>1^-(h&1)),s[(n-1-e)*t+l]=o[r]/c}return{w:t,h:n,z:s}}),M=`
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
}`,N,P=(e,t)=>N??=F(e,t);async function F(n,{w:r,h:s,z:f}){let p=new T(f,r,s,E,c);p.needsUpdate=!0;let h=new u(r,s,{type:t,depthBuffer:!1,generateMipmaps:!0,minFilter:m,magFilter:e,anisotropy:8}),_=new d(new v(2,2),new w({glslVersion:a,depthTest:!1,depthWrite:!1,uniforms:{uZ:{value:p},uGrid:{value:new l(r,s)},uSize:{value:new i(O.w,O.h,O.rise)}},vertexShader:`in vec3 position; in vec2 uv; out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,fragmentShader:`precision highp float; precision highp int; precision highp sampler2D;`+M}));_.frustumCulled=!1;let y=new g;await o(n,_,y);let b=n.getRenderTarget();return n.setRenderTarget(h),n.render(_,y),n.setRenderTarget(b),_.geometry.dispose(),_.material.dispose(),p.dispose(),h.texture}function I({w:e,h:t,z:n},[r,a,o],c,l){let u=(r,i)=>{let a=r*(e-1),o=i*(t-1),s=Math.min(e-2,a|0),c=Math.min(t-2,o|0),l=a-s,u=o-c,d=c*e+s;return(n[d]*(1-l)+n[d+1]*l)*(1-u)+(n[d+e]*(1-l)+n[d+e+1]*l)*u},d=2*(c+l),f=c*l+d*2,p=new Float32Array(f*3),m=new Int8Array(f*4),g=new Float32Array(f*2),v=new Uint32Array(((c-1)*(l-1)+d)*6),y=0,x=0,S=(e,t,n,i,o,s)=>(p.set([(e-.5)*r,(t-.5)*a,n],y*3),m.set([i*127,o*127,s*127],y*4),g.set([e,t],y*2),y++);for(let e=0;e<l;e++)for(let t=0;t<c;t++)S(t/(c-1),e/(l-1),u(t/(c-1),e/(l-1))*o,0,0,1);for(let e=0;e<l-1;e++)for(let t=0;t<c-1;t++){let n=e*c+t,r=n+1,i=n+c,a=i+1;v.set([n,r,a,n,a,i],x),x+=6}let C=x,w=(e,t,n,r)=>{for(let i=0;i<e;i++){let[a,s]=t(i/(e-1)),c=S(a,s,u(a,s)*o,n,r,0);S(a,s,0,n,r,0),i&&(v.set([c-2,c-1,c+1,c-2,c+1,c],x),x+=6)}};w(c,e=>[e,0],0,-1),w(l,e=>[1,e],1,0),w(c,e=>[1-e,1],0,1),w(l,e=>[0,1-e],-1,0);let T=new _;return T.setAttribute(`position`,new b(p.subarray(0,y*3),3)),T.setAttribute(`normal`,new b(m.subarray(0,y*4),4,!0)),T.setAttribute(`uv`,new b(g.subarray(0,y*2),2)),T.setIndex(new b(v.subarray(0,x),1)),T.addGroup(0,C,0),T.addGroup(C,x-C,1),T.boundingBox=new h(new i(-r/2,-a/2,0),new i(r/2,a/2,o)),T.boundingSphere=T.boundingBox.getBoundingSphere(new s),T}function L(e,t){return e.onBeforeCompile=e=>{Object.assign(e.uniforms,t),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>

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
  if (vFront > .5) normal = normalize(vBasis * vec3(carved.xy * vRise, sqrt(max(.0004, 1. - dot(carved.xy, carved.xy)))));`).replace(`#include <lights_fragment_begin>`,S.lights_fragment_begin.replace(`getDirectionalLightInfo( directionalLight, directLight );`,`getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= other * lit(uSun, 1e3, .05);`).replace(`getSpotLightInfo( spotLight, geometryPosition, directLight );`,`getSpotLightInfo( spotLight, geometryPosition, directLight ); directLight.color *= other; if (NUM_DIR_LIGHTS + UNROLLED_LOOP_INDEX == 0) directLight.color *= lit(uSun, 1e3, .05);`)).replace(`#include <lights_fragment_end>`,`#include <lights_fragment_end>
  if (dot(uGlow, vec3(1.)) > .001 && beam > 0.) {
    vec3 l = uLamp - vLocal; float away = length(l); l /= away; IncidentLight lamp;
    lamp.color = uGlow * beam * lit(l, away, .08); lamp.direction = normalize(vBasis * l); lamp.visible = true;
    RE_Direct(lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
  float open = mix(1., max(.2, carved.w * carved.w), vRise * step(.5, vFront)) * other;
  reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open;`)},e.customProgramCacheKey=()=>`relief`,e}var R=new y,z=new i;function B(e,t,n){t.isDirectionalLight?z.setFromMatrixPosition(t.target.matrixWorld):z.setFromMatrixPosition(n.matrixWorld),e.uSun.value.setFromMatrixPosition(t.matrixWorld).sub(z).transformDirection(R.copy(n.matrixWorld).invert())}var V=(e,{w:t,h:n},r)=>({uRelief:{value:e},uGrid:{value:new l(t,n)},uSize:{value:new i(...r)},uGrow:{value:0},uWave:{value:0},uFrom:{value:new l(.5,.5)},uSun:{value:new i(0,0,1)},uLamp:{value:new i},uAim:{value:new l},uGlow:{value:new f(0,0,0)},uReach:{value:1},uRoom:{value:1},uDim:{value:0},uBare:{value:0}});export{A as a,P as c,j as i,L as n,V as o,I as r,B as s,O as t};