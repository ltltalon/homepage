import{A,An as o,Ar as n,Br as r,D,Fr as C,H,I,Lt as c,M,Pn as u,br as d,bt as f,hr as p,ni as m,nr as E,q,ri as S,ti as j,vr as y,w,zt as x}from"./index-ByewU5Do.js";import{S as ee,_,a,b,g,h,i,l,n as k,o as e,v,y as te}from"./strip-BLttqKUa.js";var ne={tangents:12,mips:11,frame:9,matcap:9},re=25,ie=.11,ae={tangents:e+7,mips:3,frame:0,matcap:3},oe=`varying vec2 vUv; varying vec3 vN, vE; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vE = -p.xyz; gl_Position = projectionMatrix * p; }`,se=`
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
}`,ce=new m(.93,.9,.86),le=new m(.07,.08,.13),ue=(e,t,n)=>{let r=document.createElement(`canvas`);return r.width=Math.round(e*n),r.height=Math.round(t*n),r.getContext(`2d`).scale(n,n),r};function de(e,t){let n=new u(e);return n.premultiplyAlpha=!0,n.generateMipmaps=!0,n.minFilter=p,n.anisotropy=Math.min(8,t.capabilities.getMaxAnisotropy()),n}async function O({renderer:e,w:t,h:D,calm:C,lang:H,small:I=!1,turn:M,later:u}){await b(H());let f=I?_.small:_.full,[p,E,q,y]=f.pic,w=q-p,A=y-E-f.bar,O=f.tag*1.7,N=I?.5:1,P=ue(v,g,N),F=de(P,e),s=ue(w,Math.round(O+f.bar),N),L=de(s,e),R={page:{value:F},picture:{value:null},strip:{value:L},size:{value:new j(v,g)},rect:{value:new S(p,E,w,A)},band:{value:new m(O,f.bar,I?26:18)},at:{value:.5},grip:{value:f.tag},night:{value:0},held:{value:0},lit:{value:0},room:{value:new m}},z=new d(new n(t,D),new r({uniforms:R,vertexShader:oe,fragmentShader:se})),B=null,V=null,o=0,U=C?ae.tangents:0,et=-.5,W=.5,G=.5,K=0,T=0,J=!1,Y=``,X=0,Z=0,Q=!0,tt=0;function $(){Y=H(),te(P.getContext(`2d`),f,o,Y),F.needsUpdate=!0,Q=!0}function nt(e){o=(e+h.length)%h.length,U=C?ae[h[o].id]:0,$()}return $(),u([`models/robot-screen.glb`],async()=>{let t=await l(e);await t.ready,await t.warm(M);let n=a(t.map.image);await M();let r=await t.film(240,164,M);V={ball:t.ball.image,copies:n,film:r},B=t,R.picture.value=t.texture,Q=!0,C&&(R.lit.value=1)}),{object:z,uniforms:R,get now(){return h[o].id},get line(){return W},what(e){let t=e.x*v;if((1-e.y)*1152<f.tabs*(I?1.5:1)){let e=ee(f).findIndex(([e,n])=>t>=e&&t<n);return e<0?null:{tab:e}}return t>p?{picture:(t-p)/w}:null},choose(e){T=re,nt(e)},hold(e){J=!0,T=re,G=c(e,.02,.98)},let(){J=!1},update({dt:e,px:t,night:n=0}){e=Math.min(e,.1),H()!==Y&&($(),b(Y).then($));let{id:r}=h[o];if(R.night.value=n,R.room.value.lerpVectors(ce,le,n),!B)return;if(R.lit.value=x(R.lit.value,1,5,e),C||(U+=e,et+=e*.42),T=Math.max(0,T-e),!J&&!C){if(T<=0){K+=e;let t=.5+ie*Math.sin(K*.55);G=x(G,t,2,e)}else K=Math.asin(c((W-.5)/ie,-1,1))/.55;if(U>ne[r]&&T<=0)return nt(o+1),this.update({dt:0,px:t,night:n})}W=x(W,G,J?30:8,e),R.at.value=W,R.held.value=x(R.held.value,+!!J,14,e),X-=e,Z-=e;let D=c(t/v,.16,1),M=Math.round(w*D/16)*16,u=Math.round(M*A/w),d=!C||Math.abs(W-G)>1e-4||M!==tt;(Q||d&&X<=0)&&(B.draw({id:r,clock:U,turn:et,at:W,w:M,h:u,still:C,low:I}),tt=M,X=t>420||J?0:1/24),(Q||Z<=0&&(i[r]?!C:r===`matcap`&&Math.abs(W-G)>1e-4))&&(k(s.getContext(`2d`),f,w,r,{...V,clock:U,at:W,still:C,lang:Y}),L.needsUpdate=!0,Z=t>420||J?1/30:1/8),Q=!1}}}var N=[5.98,3.36],P=.075,F=.13,s=2.98,L=y.degToRad(-5),R=-.42,z=0xd9d6cf,B=0xb9b6af,V=1316890,t=async({renderer:e,calm:t,turn:n,later:r})=>{let c=new E,u=new E;u.position.set(0,s,0),u.rotation.x=L,c.add(u);let p=Math.min(innerWidth,innerHeight*1.2)<700,S=await O({renderer:e,w:N[0],h:N[1],calm:t,lang:f,small:p,turn:n,later:r}),j=S.object;j.position.z=.012,u.add(j);let x=q(0xffffff,{rough:.46,metal:.35,vertexColors:!0}),ee=q(0xffffff,{rough:.5,vertexColors:!0}),_=N[0]+P*2,a=N[1]+P+F,b=-.027500000000000004,g=(e,t)=>M(M(e,{turn:[90,0,0]}),t);u.add(D([g(I(A(_,a,.09,8),.1,{bevel:.014,color:V}),{at:[0,b,-.1]}),M(w(.018,.012,{color:0x9fd0b4},.002,12),{at:[_/2-.2,b-a/2+F/2,0],turn:[90,0,0]})],ee)),u.add(D([g(I(A(_+.02,a+.02,.1,8),.09,{bevel:.03,color:z}),{at:[0,b,-.18]}),g(I(A(3.4,1.9,.3,8),.16,{bevel:.06,color:z}),{at:[0,-.1,-.33]})],x));let h=D([I(A(2.7,1.75,.16,8),.075,{bevel:.016,at:[0,0,-.15999999999999998],color:z}),M(w(.5,2.88,{},.02,44),{at:[0,.06,R],scale:[.62,1,.3],color:z}),M(w(.5,.05,{},.02,44),{at:[0,.07,R],scale:[.78,1,.46],color:B}),H([[.12,1.6,-.62],[.16,.7,-.72],[.34,.12,-1.02],[.6,.04,-1.42],[.85,.02,-1.72],[.95,-.3,-2.04]],.032,{seg:40,sides:8,color:V})],x);c.add(h);let i=new d(new o(_,a,.18));i.position.set(0,b,-.1),i.visible=!1,u.add(i);let l=new C,k=e=>{l.setFromCamera(e.pointer,e.camera);let t=l.intersectObject(j)[0];return t?S.what(t.uv)?.picture??null:e.pointer.x<0?0:1},v=null,te=new m;return{object:c,hit:[j,i,h],press(e,t){return v?(v.more=!0,!0):(e.object===j&&S.what(e.uv))?.picture!==void 0&&(v={x:t.drag.x,y:t.drag.y,on:!1},!0)},release(){v=null,S.let()},tap(e,t){if(v?.more)return!0;if(t.focus<.88||e.object!==j)return!1;let n=S.what(e.uv);return n?.tab!==void 0&&(S.choose(n.tab),!0)},update(e){if(!e.seen)return!1;if(e.held&&v){Math.abs(e.drag.x-v.x)+Math.abs(e.drag.y-v.y)>5&&(v.on=!0);let t=v.on?k(e):null;t!==null&&S.hold(t)}let t=te.setFromMatrixPosition(j.matrixWorld).distanceTo(e.camera.position),n=N[0]/t/2/Math.tan(y.degToRad(e.camera.fov/2))*e.h*Math.min(devicePixelRatio||1,2);return S.update({dt:e.dt,px:n,night:e.night}),!1}}};export{t as default};