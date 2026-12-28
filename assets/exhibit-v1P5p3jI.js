import{Et as e,vt as t,wt as n}from"./index-D1x_lyFl.js";var r=()=>`<canvas class="gl" role="img" ${t(`model`)}></canvas>${n(`failed`,`p`,`class="gl-failed"`)}${n(`flat`,`p`,`class="gl-flat"`)}`,i=(t,i,{links:a=``,nav:o=`dark`,a:s=[.3,.62],b:c=[.66,2],notes:l=[],low:u=0,over:d=``,at:f=``}={})=>`
<section class="stage ex ex-${t}" data-stage="${t}" data-nav="${o}"${f&&` data-at="${f}"`}>
  <div class="pin">
    <p class="word" lang="en" data-word="${i}"${u?` data-low="${u}"`:``} aria-hidden="true">${i}</p>
    ${r()}
    ${d}
    <div class="cap">
      <div class="cap-l">${n(t+`.name`,`h2`)}${n(t+`.lead`,`p`)}</div>
      <div class="cap-r">
        <div class="notes">
          ${n(t+`.a`,`p`,`class="note" data-in="${s[0]}" data-out="${s[1]}"`)}
          ${e[t].b?n(t+`.b`,`p`,`class="note" data-in="${c[0]}" data-out="${c[1]}"`):``}
          ${l.map(([e,t,r])=>n(e,`p`,`class="note" data-in="${t}" data-out="${r}"`)).join(``)}
        </div>
        ${a&&`<p class="links">${a}</p>`}
      </div>
    </div>
  </div>
</section>`;export{r as n,i as t};