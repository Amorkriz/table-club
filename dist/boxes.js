(() => {
  'use strict';
  const diamond=`<svg class="gem" viewBox="0 0 180 118" aria-hidden="true">
    <g fill="none" stroke="currentColor"><path d="m5 45 30 5 39 38-39-28-17-1m157-14-30 5-39 38 39-28 17-1M29 23l11 14 6-3 6 9m99-20-11 14-6-3-6 9M90 0v11M67 4l5 10m41-10-5 10M57 82l33 26 33-26" stroke-width="1.8"/></g>
    <path fill="#0c5866" stroke="currentColor" stroke-width="4" d="M43 49 64 21h52l21 28-47 47z"/>
    <path fill="#68f1d4" d="M47 47 65 24l8 23 17-23 17 23 8-23 18 23z"/><path fill="#32b19c" d="m65 24 9 22 16-22 16 22 9-22zM48 50l24-1 16 42z"/>
    <path fill="#178091" d="m90 24-15 23 30 1zm20 26 21 1-36 39z"/><path fill="#b9fff2" d="m75 50 30-1-15 41z"/><path fill="#fffde0" d="M117 6q0 19 18 21-17 0-18 19-1-18-18-19 18-2 18-21Z"/>
  </svg>`;
  const sun=`<svg class="sun" viewBox="0 0 100 100" aria-hidden="true">${Array.from({length:16},(_,i)=>`<path fill="currentColor" transform="rotate(${i*22.5} 50 50)" d="m50 1 6 19-6 8-6-8Z"/>`).join('')}<circle cx="50" cy="50" r="26" stroke="currentColor" stroke-width="5" fill="#95471a"/><path fill="currentColor" d="M50 28 68 45v12L50 72 32 57V45Z"/><path fill="#234d3f" d="m50 36 9 14-9 14-9-14z"/></svg>`;
  const crest={
    splendor:diamond,incan:sun,
    ninja:'<span class="seal">忍</span>',
    rummy:'<span class="lozenge">◆</span>',
    tide:'<svg class="compass" viewBox="0 0 60 60"><circle stroke="currentColor" stroke-width="1.8" fill="none" cx="30" cy="30" r="20"/><path fill="currentColor" d="M30 0 35 24 60 30 35 35 30 60 25 35 0 30 25 24Z"/><circle cx="30" cy="30" r="3" fill="#27404e"/></svg>',
    wonders:'<svg class="lyre" viewBox="0 0 74 48"><path fill="currentColor" d="m0 15 37-15 37 15zM6 18h62v4H6zM4 43h66v4H4zm6-18h7v15h-7zm16 0h7v15h-7zm15 0h7v15h-7zm16 0h7v15h-7z"/></svg>'
  };
  function box(g,en=false,base="./assets/") {
    const tr=pair=>pair[Number(en)];
    const title=en&&g.id==='ninja'?'Night <em>of the</em> Ninja':tr(g.title);
    return `<span class="package ${g.style||'standard'}" style="--edge:${g.color}" aria-hidden="true">
      <span class="solids">
        <span class="board bottom"></span>
        <span class="board spine"><i></i><b>${tr(g.title)}</b><i></i></span>
        <span class="board lid">
          <img class="art" alt="" draggable="false" src="${base}${g.image}">
          <span class="washer"></span>
          <span class="frame"></span>
          <span class="lettering">${crest[g.id]||''}<strong>${title}</strong>${en?'<span class="flourish"></span>':`<small lang="en">${g.title[1]}</small>`}</span>
        </span>
      </span>
    </span>`;
  }
  window.clubBox=box;
})();
