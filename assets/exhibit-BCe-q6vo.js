import{Dt as e,kt as t,xt as n}from"./index-zogx0Pgl.js";var r=()=>`<canvas class="gl" role="img" ${n(`model`)}></canvas>${e(`failed`,`p`,`class="gl-failed"`)}${e(`flat`,`p`,`class="gl-flat"`)}`,i=(n,i,{links:a=``,nav:o=`dark`,a:s=[.3,.62],b:c=[.66,2],notes:l=[],low:u=0,over:d=``,at:f=``}={})=>`
<section class="stage ex ex-${n}" data-stage="${n}" data-nav="${o}"${f&&` data-at="${f}"`}>
  <div class="pin">
    <p class="word" lang="en" data-word="${i}"${u?` data-low="${u}"`:``} aria-hidden="true">${i}</p>
    ${r()}
    ${d}
    <div class="cap">
      <div class="cap-l">${e(n+`.name`,`h2`)}${e(n+`.lead`,`p`)}</div>
      <div class="cap-r">
        <div class="notes">
          ${e(n+`.a`,`p`,`class="note" data-in="${s[0]}" data-out="${s[1]}"`)}
          ${t[n].b?e(n+`.b`,`p`,`class="note" data-in="${c[0]}" data-out="${c[1]}"`):``}
          ${l.map(([t,n,r])=>e(t,`p`,`class="note" data-in="${n}" data-out="${r}"`)).join(``)}
        </div>
        ${a&&`<p class="links">${a}</p>`}
      </div>
    </div>
  </div>
</section>`;export{r as n,i as t};