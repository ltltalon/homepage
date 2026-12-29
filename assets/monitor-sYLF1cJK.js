import{A,D,H as n,I,Lt as H,M,Nn as o,Pr as s,_r as c,bt as O,ei as u,kn as d,kr as f,mr as p,ni as m,q,ti as T,tr as S,w,yr as y,zr as j,zt as x}from"./index-BkXzYQgG.js";import{S as ee,_,a,b,g,h,i,l,n as k,o as e,v,y as te}from"./strip-B2wPFzlG.js";var ne={tangents:12,mips:11,frame:9,matcap:9},re=25,ie=.11,ae={tangents:e+7,mips:3,frame:0,matcap:3},oe=`varying vec2 vUv; varying vec3 vN, vE; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vE = -p.xyz; gl_Position = projectionMatrix * p; }`,se=`
uniform sampler2D page, picture, strip;
uniform vec4 rect;       // the picture: left, top, width, height, in pixels of the page
uniform vec3 band;       // the strip's canvas: height of the two words, height of the strip, how far the words are from the top
uniform vec2 size;
uniform float at, grip, night, held, lit; // the last one: whether the picture is there yet
uniform vec3 room;
varying vec2 vUv;
varying vec3 vN, vE;
float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
void main() {
  vec2 q = vec2(vUv.x, 1.0 - vUv.y) * size, r = q - rect.xy;
  float px = max(fwidth(q.x), 1e-3);
  vec3 c = vec3(0.0);
  float all = band.x + band.y;
  if (r.x > 0.0) {
    float line = at * rect.z, off = r.x - line, high = rect.w;
    // both layers are looked up everywhere, so that their edges stay clean
    vec3 pic = texture2D(picture, vec2(r.x / rect.z, 1.0 - r.y / high)).rgb;
    vec4 low = texture2D(strip, vec2(r.x / rect.z, 1.0 - (r.y - high + band.x) / all), -0.6);
    vec2 w = vec2(off / rect.z + 0.5, 1.0 - (r.y - band.z) / all);
    vec4 word = texture2D(strip, w, -0.6) * step(band.z, r.y) * step(r.y, band.z + band.x - 3.0) * step(abs(w.x - 0.5), 0.5);
    c = pic;
    float shade = smoothstep(26.0, 0.0, abs(off)) * 0.28;
    c *= 1.0 - shade;
    c = c * (1.0 - word.a) + word.rgb;
    c = mix(c, vec3(1.0), smoothstep(3.0 + px, 3.0, abs(off)));
    vec2 h = vec2(off, r.y - high * 0.56);
    float d = length(h), R = grip * (1.0 + held * 0.12);
    c = mix(c, c * 0.72, smoothstep(R + 16.0, R, d) * 0.6);
    c = mix(c, vec3(1.0), smoothstep(R + px, R - px, d));
    vec2 m = vec2(abs(h.x), h.y) / R; // two arrows
    float arrow = min(seg(m, vec2(0.62, 0.0), vec2(0.36, 0.26)), seg(m, vec2(0.62, 0.0), vec2(0.36, -0.26)));
    c = mix(c, vec3(0.05, 0.13, 0.1), smoothstep(0.075 + px / R, 0.075, arrow));
    if (r.y > high) c = low.rgb + vec3(0.05, 0.13, 0.1) * (1.0 - low.a);
    c = mix(vec3(0.05, 0.13, 0.1), c, lit);
  }
  vec4 p = texture2D(page, vUv, -0.6);
  c = c * (1.0 - p.a) + p.rgb;
  // the glass: a little of the room lies on it, more when seen from the side
  float f = pow(1.0 - clamp(dot(normalize(vN), normalize(vE)), 0.0, 1.0), 4.0);
  c = mix(c, room, 0.012 + 0.75 * f);
  gl_FragColor = vec4(c * mix(1.0, 0.86, night), 1.0);
}`,ce=new T(.93,.9,.86),le=new T(.07,.08,.13),ue=(e,t,n)=>{let I=document.createElement(`canvas`);return I.width=Math.round(e*n),I.height=Math.round(t*n),I.getContext(`2d`).scale(n,n),I};function de(e,t){let n=new o(e);return n.premultiplyAlpha=!0,n.generateMipmaps=!0,n.minFilter=p,n.anisotropy=Math.min(8,t.capabilities.getMaxAnisotropy()),n}async function C({renderer:e,w:t,h:n,calm:I,lang:M,small:o=!1,turn:s,later:c}){await b(M());let O=o?_.small:_.full,[d,p,q,S]=O.pic,w=q-d,A=S-p-O.bar,C=O.tag*1.7,N=o?.5:1,P=ue(v,g,N),F=de(P,e),r=ue(w,Math.round(C+O.bar),N),L=de(r,e),R={page:{value:F},picture:{value:null},strip:{value:L},size:{value:new u(v,g)},rect:{value:new m(d,p,w,A)},band:{value:new T(C,O.bar,o?26:18)},at:{value:.5},grip:{value:O.tag},night:{value:0},held:{value:0},lit:{value:0},room:{value:new T}},z=new y(new f(t,n),new j({uniforms:R,vertexShader:oe,fragmentShader:se})),B=null,V=null,D=0,U=I?ae.tangents:0,et=-.5,W=.5,G=.5,K=0,E=0,J=!1,Y=``,X=0,Z=0,Q=!0,tt=0;function $(){Y=M(),te(P.getContext(`2d`),O,D,Y),F.needsUpdate=!0,Q=!0}function nt(e){D=(e+h.length)%h.length,U=I?ae[h[D].id]:0,$()}return $(),c([`models/robot-screen.glb`],async()=>{let t=await l(e);await t.ready,await t.warm(s);let n=a(t.map.image);await s();let H=await t.film(240,164,s);V={ball:t.ball.image,copies:n,film:H},B=t,R.picture.value=t.texture,Q=!0,I&&(R.lit.value=1)}),{object:z,uniforms:R,get now(){return h[D].id},get line(){return W},what(e){let t=e.x*v;if((1-e.y)*1152<O.tabs*(o?1.5:1)){let e=ee(O).findIndex(([e,n])=>t>=e&&t<n);return e<0?null:{tab:e}}return t>d?{picture:(t-d)/w}:null},choose(e){E=re,nt(e)},hold(e){J=!0,E=re,G=H(e,.02,.98)},let(){J=!1},update({dt:e,px:t,night:n=0}){e=Math.min(e,.1),M()!==Y&&($(),b(Y).then($));let{id:s}=h[D];if(R.night.value=n,R.room.value.lerpVectors(ce,le,n),!B)return;if(R.lit.value=x(R.lit.value,1,5,e),I||(U+=e,et+=e*.42),E=Math.max(0,E-e),!J&&!I){if(E<=0){K+=e;let t=.5+ie*Math.sin(K*.55);G=x(G,t,2,e)}else K=Math.asin(H((W-.5)/ie,-1,1))/.55;if(U>ne[s]&&E<=0)return nt(D+1),this.update({dt:0,px:t,night:n})}W=x(W,G,J?30:8,e),R.at.value=W,R.held.value=x(R.held.value,+!!J,14,e),X-=e,Z-=e;let c=H(t/v,.16,1),u=Math.round(w*c/16)*16,d=Math.round(u*A/w),f=!I||Math.abs(W-G)>1e-4||u!==tt;(Q||f&&X<=0)&&(B.draw({id:s,clock:U,turn:et,at:W,w:u,h:d,still:I,low:o}),tt=u,X=t>420||J?0:1/24),(Q||Z<=0&&(i[s]?!I:s===`matcap`&&Math.abs(W-G)>1e-4))&&(k(r.getContext(`2d`),O,w,s,{...V,clock:U,at:W,still:I,lang:Y}),L.needsUpdate=!0,Z=t>420||J?1/30:1/8),Q=!1}}}var N=[5.98,3.36],P=.075,F=.13,r=2.98,L=c.degToRad(-5),R=-.42,z=0xd9d6cf,B=0xb9b6af,V=1316890,t=async({renderer:e,calm:t,turn:H,later:o})=>{let u=new S,f=new S;f.position.set(0,r,0),f.rotation.x=L,u.add(f);let p=Math.min(innerWidth,innerHeight*1.2)<700,m=await C({renderer:e,w:N[0],h:N[1],calm:t,lang:O,small:p,turn:H,later:o}),j=m.object;j.position.z=.012,f.add(j);let x=q(0xffffff,{rough:.46,metal:.35,vertexColors:!0}),ee=q(0xffffff,{rough:.5,vertexColors:!0}),_=N[0]+P*2,a=N[1]+P+F,b=-.027500000000000004,g=(e,t)=>M(M(e,{turn:[90,0,0]}),t);f.add(D([g(I(A(_,a,.09,8),.1,{bevel:.014,color:V}),{at:[0,b,-.1]}),M(w(.018,.012,{color:0x9fd0b4},.002,12),{at:[_/2-.2,b-a/2+F/2,0],turn:[90,0,0]})],ee)),f.add(D([g(I(A(_+.02,a+.02,.1,8),.09,{bevel:.03,color:z}),{at:[0,b,-.18]}),g(I(A(3.4,1.9,.3,8),.16,{bevel:.06,color:z}),{at:[0,-.1,-.33]})],x));let h=D([I(A(2.7,1.75,.16,8),.075,{bevel:.016,at:[0,0,-.15999999999999998],color:z}),M(w(.5,2.88,{},.02,44),{at:[0,.06,R],scale:[.62,1,.3],color:z}),M(w(.5,.05,{},.02,44),{at:[0,.07,R],scale:[.78,1,.46],color:B}),n([[.12,1.6,-.62],[.16,.7,-.72],[.34,.12,-1.02],[.6,.04,-1.42],[.85,.02,-1.72],[.95,-.3,-2.04]],.032,{seg:40,sides:8,color:V})],x);u.add(h);let i=new y(new d(_,a,.18));i.position.set(0,b,-.1),i.visible=!1,f.add(i);let l=new s,k=e=>{l.setFromCamera(e.pointer,e.camera);let t=l.intersectObject(j)[0];return t?m.what(t.uv)?.picture??null:e.pointer.x<0?0:1},v=null,te=new T;return{object:u,hit:[j,i,h],press(e,t){return v?(v.more=!0,!0):(e.object===j&&m.what(e.uv))?.picture!==void 0&&(v={x:t.drag.x,y:t.drag.y,on:!1},!0)},release(){v=null,m.let()},tap(e,t){if(v?.more)return!0;if(t.focus<.88||e.object!==j)return!1;let n=m.what(e.uv);return n?.tab!==void 0&&(m.choose(n.tab),!0)},update(e){if(!e.seen)return!1;if(e.held&&v){Math.abs(e.drag.x-v.x)+Math.abs(e.drag.y-v.y)>5&&(v.on=!0);let t=v.on?k(e):null;t!==null&&m.hold(t)}let t=te.setFromMatrixPosition(j.matrixWorld).distanceTo(e.camera.position),n=N[0]/t/2/Math.tan(c.degToRad(e.camera.fov/2))*e.h*Math.min(devicePixelRatio||1,2);return m.update({dt:e.dt,px:n,night:e.night}),!1}}};export{t as default};