(() => {
  'use strict';
  const {library,formats,link,matches,range,draw}=window.clubCatalog;
  const $=selector=>document.querySelector(selector);
  const $$=selector=>Array.from(document.querySelectorAll(selector));
  const icons={
    people:'<circle cx="9" cy="7" r="3.4"/><path d="M2 20c0-4.4 2.9-7 7-7s7 2.6 7 7M16 4a3.4 3.4 0 0 1 0 6.5M18 14q4 1 4 6"/>',
    cards:'<g transform="rotate(12 14 12)"><rect x="8" y="4" width="12" height="16" rx="2"/><path d="m14 9 2.3 3-2.3 3-2.3-3z"/></g><path d="M5 18 2 5a1.2 1.2 0 0 1 1-1.5l5-1"/>',
    down:'<path d="m6 9 6 6 6-6"/>',
    cross:'<path d="m6 6 12 12m0-12L6 18"/>',
    heart:'<path d="M20.2 5.6c-2.4-2.6-6.3-1.9-8.2.8-1.9-2.7-5.8-3.4-8.2-.8C-.7 10.5 5 16.1 12 20.5c7-4.4 12.7-10 8.2-14.9Z"/>',
    sound:'<path d="M3 9h4l5-4.3v14.6L7 15H3zM16 8.5a5 5 0 0 1 0 7M19 5.5a9 9 0 0 1 0 13"/>',
    muted:'<path d="M3 9h4l5-4.3v14.6L7 15H3zM16 9.5l5 5m0-5-5 5"/>',
    globe:'<circle cx="12" cy="12" r="9.5"/><path d="M2.6 12h18.8M12 2.5c-5.5 4.4-5.5 14.6 0 19 5.5-4.4 5.5-14.6 0-19Z"/>',
    door:'<path d="M11 4h8a1.3 1.3 0 0 1 1.3 1.3v13.4A1.3 1.3 0 0 1 19 20h-8M3 12h11m-4-4 4 4-4 4"/>',
    die:'<rect x="3" y="3" width="18" height="18" rx="3.7"/><path d="M7.6 7.6h.1M12 12h.1m4.3 4.4h.1" stroke-width="3"/>',
    stack:'<path d="m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5"/>',
  };
  const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="currentColor">${icons[name]}</svg>`;
  const words={
    brand:['凑一桌','Table Club'],imprint:['TABLE CLUB','COGNIFLUX'],switch:['EN','中文'],
    join:['加入房间','Join a room'], all:['全部游戏','All games'],liked:['我的收藏','Favorites'],recent:['最近打开','Recents'],
    people:['人数不限','Any group size'],genre:['所有玩法','All categories'],byPeople:['按人数筛选','Player count'],byGenre:['按玩法筛选','Game category'],
    roll:['掷骰子，帮我选','Roll for me!'], rolling:['掷骰中…','Rolling…'], reset:['清除筛选','Clear filters'],
    briefRoll:['帮我选','Roll!'],briefJoin:['加入房间','Join'],compactPeople:['人数不限','Players'],compactGenre:['所有玩法','Category'],
    on:['开启音效','Enable sound'],off:['关闭音效','Mute sound'], heart:['收藏','Save'], unheart:['取消收藏','Unsave'],
    credits:['非官方桌游合集 · 仅供同好交流','An unofficial collection of board games'],
    game:['游戏','Game'],code:['房间码','Room code'],roomHint:['选择朋友正在玩的游戏，再输入房间码。','Choose your friend’s game, then enter the room code.'],
    enter:['前往游戏大厅','Go to lobby'],selectGame:['选择游戏','Choose a game'],needGame:['请先选择游戏。','Choose a game first.'],
    again:['再掷一次','Roll again'],play:['进入游戏','Open game'],close:['关闭','Close'],tonight:['今晚就玩这款','Your pick for tonight'],
    noLiked:['还没有收藏','No favorites yet'],likeHint:['点游戏盒下方的爱心，把喜欢的游戏放在这里。','Tap the heart below a game to save it here.'],
    noRecent:['还没有打开过游戏','No recent games'],recentHint:['从这里打开的游戏，会按访问顺序保存在这台设备上。','Games you open from here will appear on this device.'],
    notFound:['没有符合条件的游戏','No games match'],filterHint:['换个人数或玩法，看看还有哪些选择。','Try another group size or category.'],
    browse:['浏览全部游戏','Browse all games'],allTitle:['今晚玩什么？','What shall we play?'],
    chinese:['中文','Chinese only'],bilingual:['中英双语','Chinese & English'], langTitle:['Switch to English','切换到中文'],
  };
  function read(key,fallback) {
    try {return JSON.parse(localStorage.getItem('tableclub.v1.'+key)) ?? fallback} catch {return fallback}
  }
  function save(key,value) {
    try {localStorage.setItem('tableclub.v1.'+key,JSON.stringify(value))} catch { /* Private browsing can disable storage. */ }
  }
  function savedIds(key) {
    const values=read(key,[]);
    return Array.isArray(values)?[...new Set(values.filter(id=>library.some(g=>g.id===id)))]:[];
  }
  const requested=new URLSearchParams(location.search).get('lang');
  const state={tab:'all',people:0,genre:'',liked:savedIds('liked'),recent:savedIds('recent'),audio:read('audio',true)===true};
  const fallback=/^en\b/i.test(navigator.language)?'en':'zh';
  const explicitLanguage=['zh','en'].includes(requested);
  let en=(explicitLanguage?requested:read('language',fallback))==='en';
  if(explicitLanguage)save('language',requested);
  const tr=pair=>pair[en?1:0];
  const t=key=>tr(words[key]);
  const players=n=>en?n+' players':n+' 人';
  const byId=id=>library.find(g=>g.id===id);
  const language=g=>g.languages.includes('en')?t('bilingual'):t('chinese');
  const option=(value,label)=>new Option(label,value);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let die, rolling=false, effectId=0, sound;
  try {
    const node=$('#die');
    die=window.createTableDie(node);
    node.querySelector('img').remove();
  } catch { /* Keep the brand mark and a functional pick button on devices without Canvas. */ }
  function clickSound(kind) {
    if(!state.audio) return;
    try {
      sound ||= new AudioContext();
      if(sound.state==='suspended') sound.resume().catch(()=>{});
      const beats=kind==='roll'&&!reduced.matches?[[.02,.4],[.59,1],[.72,.32],[.91,.67],[1.07,.32]]:[[0,kind==='roll'?.62:.36]];
      for(const [offset,power] of beats) {
        const start=sound.currentTime+offset;
        const base=(kind==='roll'?450:640)*(1+Math.random()*.17);
        for(const [ratio,amp] of [[1,.12],[1.77,.043],[3.8,.022]]) {
          const node=sound.createOscillator(),gain=sound.createGain();
          node.frequency.setValueAtTime(base*ratio,start);
          node.frequency.exponentialRampToValueAtTime(base*ratio*.78,start+.04);
          gain.gain.setValueAtTime(.0001,start);
          gain.gain.exponentialRampToValueAtTime(amp*power,start+.0015);
          gain.gain.exponentialRampToValueAtTime(.0001,start+.066);
          node.connect(gain).connect(sound.destination);
          node.start(start);node.stop(start+.072);
        }
      }
    } catch { /* A muted or unsupported audio context should not block the library. */ }
  }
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
  function box(g) {
    const title=en&&g.id==='ninja'?'Night <em>of the</em> Ninja':tr(g.title);
    return `<span class="package ${g.style||'standard'}" style="--edge:${g.color}" aria-hidden="true">
      <span class="solids">
        <span class="board bottom"></span>
        <span class="board spine"><i></i><b>${tr(g.title)}</b><i></i></span>
        <span class="board lid">
          <img class="art" alt="" draggable="false" src="./assets/${g.image}">
          <span class="washer"></span>
          <span class="frame"></span>
          <span class="lettering">${crest[g.id]||''}<strong>${title}</strong>${en?'<span class="flourish"></span>':`<small lang="en">${g.title[1]}</small>`}</span>
        </span>
      </span>
    </span>`;
  }
  function meta(g){
    return `<span class="meta">${icon("people")}<span>${range(g.players)}<span class="unit">${en?' players':' 人'}</span></span><i></i><span>${tr(g.type)}</span></span>`;
  }
  function heart(button,g){
    const isSaved=state.liked.includes(g.id);
    button.setAttribute('aria-pressed',String(isSaved));
    button.setAttribute('aria-label',(isSaved?t('unheart'):t('heart'))+' '+tr(g.title));
  }
  function toggleFavorite(button,g) {
    const add=!state.liked.includes(g.id);
    state.liked=add?[...state.liked,g.id]:state.liked.filter(id=>id!==g.id);
    save('liked',state.liked);
    clickSound('tap');
    if(state.tab==='liked'){
      const pos=shownIndex(g);
      display();
      const buttons=$$('.heart');
      (buttons[Math.max(0,Math.min(buttons.length-1,pos))]||$('#empty button')).focus({preventScroll:true});
    } else heart(button,g);
    $('#announce').textContent=tr(g.title)+(en?(add?' saved':' removed'):(add?'已收藏':'已取消收藏'));
  }
  function shownIndex(g){return $$('.game').findIndex(el=>el.dataset.id===g.id)}
  function record(g) {
    state.recent=[g.id,...state.recent.filter(id=>id!==g.id)].slice(0,24);
    save('recent',state.recent);
  }
  function attachLaunch(anchor,g) {
    anchor.href=link(g,undefined,en?'en':'zh');
    anchor.onclick=()=>{record(g);clickSound('tap')};
    anchor.onauxclick=e=>{if(e.button===1) record(g)};
  }
  function card(g){
    const item=document.createElement('article');
    item.className='game';
    item.dataset.id=g.id;
    const title=tr(g.title);
    item.innerHTML=`<a class="visit">${box(g)}
      <span class="caption"><strong>${title}</strong>${meta(g)}
      ${en?`<small class="language-note">${language(g)}</small>`:''}</span>
      </a><button class="heart icon-btn" type="button">${icon('heart')}</button>`;
    const anchor=item.querySelector('a');
    const btn=item.querySelector('.heart');
    attachLaunch(anchor,g);
    heart(btn,g);
    btn.onclick=()=>toggleFavorite(btn,g);
    const move=evt=>{
      if(evt.pointerType==='touch'||reduced.matches) return;
      const bounds=anchor.getBoundingClientRect();
      const dx=(evt.clientX-bounds.left)/bounds.width-.5;
      const dy=(evt.clientY-bounds.top)/bounds.height-.5;
      item.style.setProperty('--dx',(dx*10).toFixed(1)+'deg');
      item.style.setProperty('--dy',(-dy*10).toFixed(1)+'deg');
    };
    anchor.addEventListener('pointermove',move);
    anchor.addEventListener('pointerleave',()=>{item.style.removeProperty('--dx');item.style.removeProperty('--dy')});
    return item;
  }
  function inView(){
    const items=state.tab==='all'?library:state[state.tab].map(byId);
    return items.filter(g=>matches(g,state.people,state.genre));
  }
  function resetFilters(){state.people=0;state.genre=''}
  function go(tab){state.tab=tab;resetFilters();display()}
  function display(){
    effectId++;
    const list=inView(),hasFilters=!!(state.people||state.genre);
    const title=state.tab==='all'?t('allTitle'):t(state.tab);
    $('#headline').innerHTML=state.tab==='all'?(en?'What <span class="long-heading">shall we</span><span class="short-heading">to</span> <em>play</em>?':'今晚玩<em>什么</em>？'):title;
    $$('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===state.tab?'true':'false'));
    $('#people').value=String(state.people);
    $('#genre').value=state.genre;
    for (const key of ['people','genre']){
      const label=$('#'+key+'-label');
      label.textContent=$('#'+key).selectedOptions[0].text;
      if(!state[key]) label.dataset.short=t(key==='people'?'compactPeople':'compactGenre');
      else delete label.dataset.short;
      $('#'+key+'-filter').classList.toggle('active',!!state[key]);
    }
    $('#clear').hidden=!hasFilters;
    $('#collection').replaceChildren(...list.map(card));
    $('#collection').hidden=!list.length;
    $('#count').textContent=en?list.length+(list.length===1?' game':' games'):list.length+' 款桌游';
    $('#roll').disabled=!list.length||rolling;
    const emptyList=state.tab!=='all'&&!state[state.tab].length;
    $('#empty').hidden=!!list.length;
    if(!list.length){
      const liked=state.tab==='liked';
      $('#empty h2').textContent=t(emptyList?(liked?'noLiked':'noRecent'):'notFound');
      $('#empty p').textContent=t(emptyList?(liked?'likeHint':'recentHint'):'filterHint');
      $('#empty button').textContent=t(emptyList?'browse':'reset');
      $('#empty button').onclick=()=>{go(emptyList?'all':state.tab);$('#people').focus({preventScroll:true})};
    }
  }
  function audioUI(){
    const button=$('#audio');
    button.innerHTML=icon(state.audio?'sound':'muted');
    button.setAttribute('aria-label',t(state.audio?'off':'on'));
    button.title=button.getAttribute('aria-label');
  }
  function localize(){
    document.documentElement.lang=en?'en':'zh-CN';
    document.title=en?'Table Club · Board Games':'凑一桌 · 桌游馆';
    $$('[data-text]').forEach(el=>el.textContent=t(el.dataset.text));
    $$('[data-close]').forEach(el=>el.setAttribute('aria-label',t('close')));
    $('#language').setAttribute('aria-label',t('langTitle'));
    $('#join').setAttribute('aria-label',t('join'));
    $('#join [data-text]').dataset.short=t('briefJoin');
    $('#roll').setAttribute('aria-label',t('roll'));
    $('.roll-copy').dataset.short=t('briefRoll');
    $('#language [data-text]').lang=en?'zh-CN':'en';
    $('#tabs').setAttribute('aria-label',en?'Game library':'桌游馆');
    $('#people').setAttribute('aria-label',t('byPeople'));
    $('#genre').setAttribute('aria-label',t('byGenre'));
    const seats=Array.from(new Set(library.flatMap(g=>g.players))).sort((a,b)=>a-b);
    $('#people').replaceChildren(option(0,t('people')),...seats.map(n=>option(n,players(n))));
    const unique=Array.from(new Map(library.map(g=>[g.type[1],g.type])).values());
    $('#genre').replaceChildren(option('',t('genre')),...unique.map(pair=>option(pair[1],tr(pair))));
    $('#room-game').replaceChildren(option('',t('selectGame')),...library.map(g=>option(g.id,tr(g.title)+(en?' · '+language(g):''))));
    audioUI();
    display();
  }
  async function roll() {
    if(rolling) return;
    const list=inView();
    const next=draw(list);
    if(!next) return;
    const key=++effectId;
    rolling=true;
    const control=$('#roll');
    control.disabled=true;
    control.classList.add('rolling');
    $('.roll-copy').textContent=t('rolling');
    clickSound('roll');
    try { await die?.roll(next.face) } finally {
      control.classList.remove('rolling');
      $('.roll-copy').textContent=t('roll');
      rolling=false;
      control.disabled=!inView().length;
    }
    if(key!==effectId || $('dialog[open]'))return;
    const game=next.game;
    $('#picked').innerHTML=`${box(game)}<h3>${tr(game.title)}</h3>${meta(game)}<p>${tr(game.hook)}</p>${en?`<p class="small">${language(game)}</p>`:''}`;
    attachLaunch($('#play'),game);
    $('#again').hidden=list.length===1;
    $('#choice').showModal();
    $('#play').focus({preventScroll:true});
  }
  const room=$('#room'), select=$('#room-game'), code=$('#room-code');
  function error(message,field) {
    $('#form-error').textContent=message;
    select.removeAttribute('aria-invalid');code.removeAttribute('aria-invalid');
    if(field){field.setAttribute('aria-invalid','true');field.focus()}
  }
  function adjustRoom() {
    const g=byId(select.value),fmt=g&&formats[g.invite];
    error('');
    code.value='';
    code.disabled=!g;
    code.placeholder=g?'·'.repeat(fmt.length):'';
    code.inputMode=fmt?.numeric?'numeric':'text';
    $('#code-help').textContent=!g?'':fmt.numeric?
      (en?`${fmt.length} digits`:`${fmt.length} 位数字`):
      (en?`${fmt.length} letters or digits, excluding I, O, 0 and 1.`:`${fmt.length} 位字母或数字，不含 I、O、0 和 1。`);
  }
  $('#join').onclick=()=>{
    effectId++;
    select.value='';
    adjustRoom();
    room.showModal();
    select.focus();
  };
  select.onchange=()=>{adjustRoom();if(select.value)code.focus()};
  code.oninput=()=>error('');
  $('#room-form').onsubmit=e=>{
    e.preventDefault();
    const g=byId(select.value);
    if(!g) return error(t('needGame'),select);
    const target=link(g,code.value,en?'en':'zh');
    if(!target) return error(en?'Check the room code and try again.':'房间码格式不对，请核对后再试。',code);
    record(g);
    room.close();
    code.value='';
    location.assign(target);
  };
  $$('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
  $$('[data-tab]').forEach(b=>b.onclick=()=>go(b.dataset.tab));
  $$('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  $$('dialog').forEach(dialog=>{
    dialog.onclick=e=>{
      if(e.target===dialog) {
        const r=dialog.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
      }
    };
    dialog.addEventListener('close',()=>{
      if(dialog===room) code.value='';
      else $('#roll').focus({preventScroll:true});
    });
  });
  $('#brand').onclick=e=>{e.preventDefault();go('all');window.scrollTo(0,0)};
  $('#audio').onclick=()=>{state.audio=!state.audio;save('audio',state.audio);audioUI();clickSound('tap')};
  $('#language').onclick=()=>{
    en=!en;save('language',en?'en':'zh');
    if(requested) {
      const url=new URL(location.href);url.searchParams.set('lang',en?'en':'zh');
      try{history.replaceState(null,'',url)} catch {}
    }
    localize();
  };
  $('#roll').onclick=roll;
  $('#again').onclick=()=>{$('#choice').close();roll()};
  $('#people').onchange=e=>{state.people=Number(e.target.value);display()};
  $('#genre').onchange=e=>{state.genre=e.target.value;display()};
  $('#clear').onclick=()=>{resetFilters();display();$('#people').focus({preventScroll:true})};
  window.addEventListener('pageshow',e=>{
    if(e.persisted){$$('dialog[open]').forEach(d=>d.close());display()}
  });
  localize();
})();
