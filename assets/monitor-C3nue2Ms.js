import{Br as A,F,Ft as n,In as r,L,M,Nt as o,Rr as s,Sr as c,V,Zn as u,_r as d,er as f,fr as p,k,mn as E,nr as T,pt as ee,q,un as j,y,zr as w}from"./index-D1x_lyFl.js";import{S,_,a,b,g,h,i,l,n as m,o as e,v,y as te}from"./strip--RHkx-Sp.js";var ne={tangents:12,mips:11,frame:9,matcap:9},re=25,ie=.11,ae={tangents:e+7,mips:3,frame:0,matcap:3},oe=`varying vec2 vUv; varying vec3 vN, vE; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vE = -p.xyz; gl_Position = projectionMatrix * p; }`,se=`
uniform sampler2D page, picture, strip;
uniform vec4 rect;       // the picture: left, top, width, height, in pixels of the page
uniform vec3 band;       // the strip's canvas: height of the two words, height of the strip, how far the words are from the top
uniform vec2 size;
uniform float at, grip, night, held;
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
  }
  vec4 p = texture2D(page, vUv, -0.6);
  c = c * (1.0 - p.a) + p.rgb;
  // the glass: a little of the room lies on it, more when seen from the side
  float f = pow(1.0 - clamp(dot(normalize(vN), normalize(vE)), 0.0, 1.0), 4.0);
  c = mix(c, room, 0.012 + 0.75 * f);
  gl_FragColor = vec4(c * mix(1.0, 0.86, night), 1.0);
}`,ce=new w(.93,.9,.86),le=new w(.07,.08,.13),C=(e,t)=>{let n=document.createElement(`canvas`);return n.width=e,n.height=t,n};function N(e,t){let n=new E(e);return n.premultiplyAlpha=!0,n.generateMipmaps=!0,n.minFilter=u,n.anisotropy=Math.min(8,t.capabilities.getMaxAnisotropy()),n}async function P({renderer:e,w:t,h:r,calm:L,lang:M,small:V=!1}){let u=await l(e);await Promise.all([b(M()),u.ready]);let d=V?_.small:_.full,[f,k,E,ee]=d.pic,q=E-f,j=ee-k-d.bar,y=d.tag*1.7,P=C(v,g),W=N(P,e),I=C(q,Math.round(y+d.bar)),D=N(I,e),R={page:{value:W},picture:{value:u.texture},strip:{value:D},size:{value:new s(v,g)},rect:{value:new A(f,k,q,j)},band:{value:new w(y,d.bar,V?26:18)},at:{value:.5},grip:{value:d.tag},night:{value:0},held:{value:0},room:{value:new w}},z=new T(new p(t,r),new c({uniforms:R,vertexShader:oe,fragmentShader:se})),B={ball:u.ball.image,copies:a(u.map.image),film:u.film(240,164)},O=0,H=L?ae.tangents:0,U=-.5,F=.5,G=.5,K=0,x=0,J=!1,Y=``,X=0,Z=0,Q=!0,ue=0;function $(){Y=M(),te(P.getContext(`2d`),d,O,Y),W.needsUpdate=!0,Q=!0}function de(e){O=(e+h.length)%h.length,H=L?ae[h[O].id]:0,$()}return $(),{object:z,uniforms:R,get now(){return h[O].id},get line(){return F},what(e){let t=e.x*v;if((1-e.y)*1152<d.tabs*(V?1.5:1)){let e=S(d).findIndex(([e,n])=>t>=e&&t<n);return e<0?null:{tab:e}}return t>f?{picture:(t-f)/q}:null},choose(e){x=re,de(e)},hold(e){J=!0,x=re,G=o(e,.02,.98)},let(){J=!1},update({dt:e,px:t,night:r=0}){e=Math.min(e,.1),M()!==Y&&($(),b(Y).then($));let{id:s}=h[O];if(L||(H+=e,U+=e*.42),x=Math.max(0,x-e),!J&&!L){if(x<=0){K+=e;let t=.5+ie*Math.sin(K*.55);G=n(G,t,2,e)}else K=Math.asin(o((F-.5)/ie,-1,1))/.55;if(H>ne[s]&&x<=0)return de(O+1),this.update({dt:0,px:t,night:r})}F=n(F,G,J?30:8,e),R.at.value=F,R.night.value=r,R.room.value.lerpVectors(ce,le,r),R.held.value=n(R.held.value,+!!J,14,e),X-=e,Z-=e;let c=o(t/v,.16,1),f=Math.round(q*c/16)*16,p=Math.round(f*j/q),k=!L||Math.abs(F-G)>1e-4||f!==ue;(Q||k&&X<=0)&&(u.draw({id:s,clock:H,turn:U,at:F,w:f,h:p,still:L,low:V}),ue=f,X=t>420||J?0:1/24),(Q||Z<=0&&(i[s]?!L:s===`matcap`&&Math.abs(F-G)>1e-4))&&(m(I.getContext(`2d`),d,q,s,{...B,clock:H,at:F,still:L,lang:Y}),D.needsUpdate=!0,Z=1/30),Q=!1}}}var W=[5.98,3.36],I=.075,D=.13,R=2.98,z=f.degToRad(-5),B=-.42,O=0xd9d6cf,H=0xb9b6af,U=1316890,t=async({renderer:e,calm:t})=>{let n=new r,o=new r;o.position.set(0,R,0),o.rotation.x=z,n.add(o);let s=Math.min(innerWidth,innerHeight*1.2)<700,c=await P({renderer:e,w:W[0],h:W[1],calm:t,lang:ee,small:s}),u=c.object;u.position.z=.012,o.add(u);let p=y(0xffffff,{rough:.46,metal:.35,vertexColors:!0}),E=y(0xffffff,{rough:.5,vertexColors:!0}),S=W[0]+I*2,_=W[1]+I+D,a=-.027500000000000004,b=(e,t)=>L(L(e,{turn:[90,0,0]}),t);o.add(M([b(V(F(S,_,.09,8),.1,{bevel:.014,color:U}),{at:[0,a,-.1]}),L(k(.018,.012,{color:0x9fd0b4},.002,12),{at:[S/2-.2,a-_/2+D/2,0],turn:[90,0,0]})],E)),o.add(M([b(V(F(S+.02,_+.02,.1,8),.09,{bevel:.03,color:O}),{at:[0,a,-.18]}),b(V(F(3.4,1.9,.3,8),.16,{bevel:.06,color:O}),{at:[0,-.1,-.33]})],p));let g=M([V(F(2.7,1.75,.16,8),.075,{bevel:.016,at:[0,0,-.15999999999999998],color:O}),L(k(.5,2.88,{},.02,44),{at:[0,.06,B],scale:[.62,1,.3],color:O}),L(k(.5,.05,{},.02,44),{at:[0,.07,B],scale:[.78,1,.46],color:H}),q([[.12,1.6,-.62],[.16,.7,-.72],[.34,.12,-1.02],[.6,.04,-1.42],[.85,.02,-1.72],[.95,-.3,-2.04]],.032,{seg:40,sides:8,color:U})],p);n.add(g);let h=new T(new j(S,_,.18));h.position.set(0,a,-.1),h.visible=!1,o.add(h);let i=new d,l=e=>{i.setFromCamera(e.pointer,e.camera);let t=i.intersectObject(u)[0];return t?c.what(t.uv)?.picture??null:e.pointer.x<0?0:1},m=null,A=new w;return{object:n,hit:[u,h,g],press(e,t){return m?(m.more=!0,!0):(e.object===u&&c.what(e.uv))?.picture!==void 0&&(m={x:t.drag.x,y:t.drag.y,on:!1},!0)},release(){m=null,c.let()},tap(e,t){if(m?.more)return!0;if(t.focus<.88||e.object!==u)return!1;let n=c.what(e.uv);return n?.tab!==void 0&&(c.choose(n.tab),!0)},update(e){if(!e.seen)return!1;if(e.held&&m){Math.abs(e.drag.x-m.x)+Math.abs(e.drag.y-m.y)>5&&(m.on=!0);let t=m.on?l(e):null;t!==null&&c.hold(t)}let t=A.setFromMatrixPosition(u.matrixWorld).distanceTo(e.camera.position),n=W[0]/t/2/Math.tan(f.degToRad(e.camera.fov/2))*e.h*Math.min(devicePixelRatio||1,2);return c.update({dt:e.dt,px:n,night:e.night}),!1}}};export{t as default};