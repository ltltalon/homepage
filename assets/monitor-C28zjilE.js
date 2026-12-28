import{F,Hr as W,It as n,L,M,Rt as w,Tr as o,Ur as s,V,Vr as D,_n as u,ar as d,br as f,er as p,hr as m,k,pn as E,q,rr as j,y,yt as T,zn as x}from"./index-zogx0Pgl.js";import{S,_,a,b,g,h,i,l,n as ee,o as e,v,y as te}from"./strip-BjWTaKyJ.js";var ne={tangents:12,mips:11,frame:9,matcap:9},re=25,ie=.11,ae={tangents:e+7,mips:3,frame:0,matcap:3},oe=`varying vec2 vUv; varying vec3 vN, vE; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vE = -p.xyz; gl_Position = projectionMatrix * p; }`,se=`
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
}`,ce=new W(.93,.9,.86),le=new W(.07,.08,.13),O=(e,t)=>{let n=document.createElement(`canvas`);return n.width=e,n.height=t,n};function N(e,t){let n=new u(e);return n.premultiplyAlpha=!0,n.generateMipmaps=!0,n.minFilter=p,n.anisotropy=Math.min(8,t.capabilities.getMaxAnisotropy()),n}async function P({renderer:e,w:t,h:L,calm:M,lang:V,small:u=!1}){let f=await l(e);await Promise.all([b(V()),f.ready]);let p=u?_.small:_.full,[k,E,q,j]=p.pic,y=q-k,T=j-E-p.bar,x=p.tag*1.7,F=O(v,g),P=N(F,e),A=O(y,Math.round(x+p.bar)),I=N(A,e),r={page:{value:P},picture:{value:f.texture},strip:{value:I},size:{value:new D(v,g)},rect:{value:new s(k,E,y,T)},band:{value:new W(x,p.bar,u?26:18)},at:{value:.5},grip:{value:p.tag},night:{value:0},held:{value:0},room:{value:new W}},R=new d(new m(t,L),new o({uniforms:r,vertexShader:oe,fragmentShader:se})),z={ball:f.ball.image,copies:a(f.map.image),film:f.film(240,164)},B=0,c=M?ae.tangents:0,H=-.5,U=.5,G=.5,K=0,C=0,J=!1,Y=``,X=0,Z=0,Q=!0,ue=0;function $(){Y=V(),te(F.getContext(`2d`),p,B,Y),P.needsUpdate=!0,Q=!0}function de(e){B=(e+h.length)%h.length,c=M?ae[h[B].id]:0,$()}return $(),{object:R,uniforms:r,get now(){return h[B].id},get line(){return U},what(e){let t=e.x*v;if((1-e.y)*1152<p.tabs*(u?1.5:1)){let e=S(p).findIndex(([e,n])=>t>=e&&t<n);return e<0?null:{tab:e}}return t>k?{picture:(t-k)/y}:null},choose(e){C=re,de(e)},hold(e){J=!0,C=re,G=n(e,.02,.98)},let(){J=!1},update({dt:e,px:t,night:L=0}){e=Math.min(e,.1),V()!==Y&&($(),b(Y).then($));let{id:o}=h[B];if(M||(c+=e,H+=e*.42),C=Math.max(0,C-e),!J&&!M){if(C<=0){K+=e;let t=.5+ie*Math.sin(K*.55);G=w(G,t,2,e)}else K=Math.asin(n((U-.5)/ie,-1,1))/.55;if(c>ne[o]&&C<=0)return de(B+1),this.update({dt:0,px:t,night:L})}U=w(U,G,J?30:8,e),r.at.value=U,r.night.value=L,r.room.value.lerpVectors(ce,le,L),r.held.value=w(r.held.value,+!!J,14,e),X-=e,Z-=e;let s=n(t/v,.16,1),D=Math.round(y*s/16)*16,d=Math.round(D*T/y),m=!M||Math.abs(U-G)>1e-4||D!==ue;(Q||m&&X<=0)&&(f.draw({id:o,clock:c,turn:H,at:U,w:D,h:d,still:M,low:u}),ue=D,X=t>420||J?0:1/24),(Q||Z<=0&&(i[o]?!M:o===`matcap`&&Math.abs(U-G)>1e-4))&&(ee(A.getContext(`2d`),p,y,o,{...z,clock:c,at:U,still:M,lang:Y}),I.needsUpdate=!0,Z=1/30),Q=!1}}}var A=[5.98,3.36],I=.075,r=.13,R=2.98,z=j.degToRad(-5),B=-.42,c=0xd9d6cf,H=0xb9b6af,U=1316890,t=async({renderer:e,calm:t})=>{let n=new x,w=new x;w.position.set(0,R,0),w.rotation.x=z,n.add(w);let o=Math.min(innerWidth,innerHeight*1.2)<700,s=await P({renderer:e,w:A[0],h:A[1],calm:t,lang:T,small:o}),D=s.object;D.position.z=.012,w.add(D);let u=y(0xffffff,{rough:.46,metal:.35,vertexColors:!0}),p=y(0xffffff,{rough:.5,vertexColors:!0}),m=A[0]+I*2,S=A[1]+I+r,_=-.027500000000000004,a=(e,t)=>L(L(e,{turn:[90,0,0]}),t);w.add(M([a(V(F(m,S,.09,8),.1,{bevel:.014,color:U}),{at:[0,_,-.1]}),L(k(.018,.012,{color:0x9fd0b4},.002,12),{at:[m/2-.2,_-S/2+r/2,0],turn:[90,0,0]})],p)),w.add(M([a(V(F(m+.02,S+.02,.1,8),.09,{bevel:.03,color:c}),{at:[0,_,-.18]}),a(V(F(3.4,1.9,.3,8),.16,{bevel:.06,color:c}),{at:[0,-.1,-.33]})],u));let b=M([V(F(2.7,1.75,.16,8),.075,{bevel:.016,at:[0,0,-.15999999999999998],color:c}),L(k(.5,2.88,{},.02,44),{at:[0,.06,B],scale:[.62,1,.3],color:c}),L(k(.5,.05,{},.02,44),{at:[0,.07,B],scale:[.78,1,.46],color:H}),q([[.12,1.6,-.62],[.16,.7,-.72],[.34,.12,-1.02],[.6,.04,-1.42],[.85,.02,-1.72],[.95,-.3,-2.04]],.032,{seg:40,sides:8,color:U})],u);n.add(b);let g=new d(new E(m,S,.18));g.position.set(0,_,-.1),g.visible=!1,w.add(g);let h=new f,i=e=>{h.setFromCamera(e.pointer,e.camera);let t=h.intersectObject(D)[0];return t?s.what(t.uv)?.picture??null:e.pointer.x<0?0:1},l=null,ee=new W;return{object:n,hit:[D,g,b],press(e,t){return l?(l.more=!0,!0):(e.object===D&&s.what(e.uv))?.picture!==void 0&&(l={x:t.drag.x,y:t.drag.y,on:!1},!0)},release(){l=null,s.let()},tap(e,t){if(l?.more)return!0;if(t.focus<.88||e.object!==D)return!1;let n=s.what(e.uv);return n?.tab!==void 0&&(s.choose(n.tab),!0)},update(e){if(!e.seen)return!1;if(e.held&&l){Math.abs(e.drag.x-l.x)+Math.abs(e.drag.y-l.y)>5&&(l.on=!0);let t=l.on?i(e):null;t!==null&&s.hold(t)}let t=ee.setFromMatrixPosition(D.matrixWorld).distanceTo(e.camera.position),n=A[0]/t/2/Math.tan(j.degToRad(e.camera.fov/2))*e.h*Math.min(devicePixelRatio||1,2);return s.update({dt:e.dt,px:n,night:e.night}),!1}}};export{t as default};