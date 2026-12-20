import {lang,$,view,panel,query,home,actions,icon,t,title,btn,link,tool,show,close,toast,escape as esc} from './common.js'
import {levelName} from './splendor-options.js'
import {merchantName} from './bot-names.js'
import {DECKS,NOBLES} from '/splendor/cards.js'
import {artwork,gem,compass} from '/splendor/icons.js'

const catalog=new Map([...DECKS.flat(),...NOBLES].map(c=>[c.id,c]))
const paintings=new Map()
// Assign art in deal order, just as the table does. Jumping to a later step
// must keep a reserved or purchased card recognizable.
function assignArt(frames){
  paintings.clear()
  for(const f of frames)for(const row of f.market){
    const used=new Set(row.map(id=>paintings.get(id)))
    for(const id of row){
      if(!id||paintings.has(id))continue
      const c=catalog.get(id),base=(3-c.level)*4
      let choice=(Number(id[2])+c.color)%4
      for(let i=0;i<4&&used.has(base+choice);i++)choice=(choice+1)%4
      used.add(base+choice)
      paintings.set(id,base+choice)
    }
  }
}
const assets='/splendor/assets/'
const tiers=['I','II','III']
const colors=t(['钻石','蓝宝石','祖母绿','红宝石','缟玛瑙','黄金'],['Diamond','Sapphire','Emerald','Ruby','Onyx','Gold'])
let merchants=[]
const seatNumber=i=>t(`${i+1} 号位`,`Seat ${i+1}`)
const seat=i=>merchants[i]||seatNumber(i)
const round=n=>t(`第 ${n} 轮`,`Round ${n}`)
const tier=n=>t(`${n} 级`,`Tier ${n}`)
const points=n=>t(`${n} 分`,`${n} ${n===1?'pt':'pts'}`)
const playerLabel=p=>p.ai?(p.level?'AI · '+levelName(t,p.level):'AI'):t('真人','Human')
const fullView=t('上帝视角','Full table')
const myView=t('我的视角','My view')
const cardText=c=>c.level?`${tier(c.level)} ${colors[c.color]} · ${points(c.points)}`:t('贵族 · 3 分','Noble · 3 pts')
const costs=values=>values.map((n,i)=>n?`<i class="gr-cost gr-c${i}" aria-label="${colors[i]} × ${n}">${n}</i>`:'').join('')
const amounts=values=>values.map((n,i)=>n?`<span class="gr-amount" aria-label="${colors[i]} × ${n}">${gem(i)}${n}</span>`:'').join('')

function face(id,extra=''){
  if(!id)return '<span class="gr-empty"></span>'
  const c=catalog.get(id)
  const image=c.level?'c'+(paintings.get(id)??((3-c.level)*4+Number(id[2])%4)):id
  return `<span class="gr-card ${c.level?'':'gr-noble'} ${extra}">
    <img src="${assets}${image}.webp" alt="" draggable="false">
    ${c.level?gem(c.color):''}${c.points?`<strong>${c.points}</strong>`:''}
    <span class="gr-costs">${costs(c.cost)}</span></span>`
}
function card(id,changed=false){
  if(!id)return face(id)
  const c=catalog.get(id)
  const cost=c.cost.map((n,i)=>n?colors[i]+' '+n:'').filter(Boolean).join(', ')
  return `<button class="gr-pick" data-action="card" data-value="${id}" aria-label="${cardText(c)}, ${cost}">${face(id,changed?'gr-fresh':'')}</button>`
}
function market(f,prev){
  const patrons=`<div class="gr-patrons">${f.nobles.map(id=>card(id)).join('')||`<small>${t('贵族已全部到访','All nobles have visited')}</small>`}</div>`
  const rows=[2,1,0].map(i=>{
    const deck=f.decks[i]
    const label=`${tier(i+1)} · ${t('查看牌堆','View deck')} (${deck.length})`
    return `<div class="gr-row">
      <button data-action="deck" class="gr-pile gr-tier${i}" data-value="${i}" aria-label="${label}" title="${label}">
        ${compass}<b>${tiers[i]}</b><small>${deck.length}</small>
      </button>
      ${f.market[i].map((id,j)=>card(id,prev&&prev.market[i][j]!==id)).join('')}
    </div>`
  }).join('')
  const bank=f.bank.map((n,i)=>`<span aria-label="${colors[i]} × ${n}" class="gr-token gr-c${i} ${prev&&prev.bank[i]!==n?'gr-fresh':''}">${gem(i)}<b>${n}</b></span>`).join('')
  return `${patrons}${rows}<div class="gr-bank" role="group" aria-label="${t('筹码池','Token supply')}">${bank}</div>`
}
function supply(p,prior){
  return `<span class="gr-supply"><small></small>${p.gems.map((_,i)=>gem(i)).join('')}
    <small>${t('筹码','Gems')}</small>${p.gems.map((n,i)=>`<b class="${n?'':'gr-zero'} ${prior&&prior.gems[i]!==n?'gr-change':''}">${n}</b>`).join('')}
    <small>${t('折扣','Bonus')}</small>${p.bonus.map((n,i)=>`<b class="${n?'':'gr-zero'} ${prior&&prior.bonus[i]!==n?'gr-change':''}">${n||'–'}</b>`).join('')}<b class="gr-zero">–</b></span>`
}
function seats(f,prev){
  return f.players.map((p,i)=>{
    const winner=f.winners.includes(i)
    const active=!f.winners.length&&(f.move.seat??f.turn)===i
    const caption=winner?t('获胜','Winner'):playerLabel(p)
    return `<button data-action="seat" data-value="${i}" class="gr-seat ${active?'gr-active':''} ${winner?'gr-winner':''}">
      <span class="gr-name"><b>${seat(i)}</b><small>${caption}</small><strong>${icon(winner?'cup':'crown')}${p.score}</strong></span>
      ${supply(p,prev?.players[i])}
      <span class="gr-held"><small>${t('预留','Held')}</small>${[0,1,2].map(j=>face(p.reserved[j])).join('')}${icon('right')}</span>
    </button>`
  }).join('')
}

// Animate only a single forward move. Seeking and reverse steps are instant.
function traceMove(f,prev,speed){
  const m=f.move
  if(m.seat==null||!Element.prototype.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const desk=$('#gr-market'),player=$('#gr-seats').children[m.seat]
  const bank=desk.querySelectorAll('.gr-token'),gems=player.querySelectorAll('.gr-supply .gem')
  const duration=650/Math.max(1,speed)
  function fly(content,source,target,delay=0){
    if(!source||!target)return
    const a=source.getBoundingClientRect(),b=target.getBoundingClientRect()
    const x=a.left+a.width/2,y=a.top+a.height/2
    const dx=b.left+b.width/2-x,dy=b.top+b.height/2-y
    const ghost=document.createElement('span')
    ghost.className='gr-flight'
    ghost.setAttribute('aria-hidden','true')
    ghost.innerHTML=content
    Object.assign(ghost.style,{left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px'})
    document.body.append(ghost)
    const move=ghost.animate([
      {transform:'scale(1)',opacity:1},
      {transform:`translate(${dx*.47}px,${dy*.48-17}px) scale(.94)`,opacity:1},
      {transform:`translate(${dx}px,${dy}px) scale(.36)`,opacity:.2}
    ],{duration,delay,easing:'ease-in-out',fill:'both'})
    move.onfinish=()=>ghost.remove()
  }
  const transfer=(tokens,outgoing,delay=0)=>tokens?.forEach((n,i)=>{
    const [from,to]=outgoing?[gems[i],bank[i]]:[bank[i],gems[i]]
    for(let j=0;j<n;j++)fly(gem(i),from,to,delay+j*45)
  })
  transfer(m.gems,false)
  transfer(m.pay,true)
  if(m.gold)fly(gem(5),bank[5],gems[5])
  transfer(m.giveBack,true,duration*.65)
  if(!m.card)return
  const c=catalog.get(m.card),row=desk.querySelectorAll('.gr-row')[3-c.level]
  const held=player.querySelector('.gr-held').children
  const slot=prev.market[c.level-1].indexOf(m.card)
  const from=m.fromHand?held[prev.players[m.seat].reserved.indexOf(m.card)+1]:row.children[slot+1]
  const to=m.type==='reserve'?held[f.players[m.seat].reserved.length]:gems[c.color]
  fly(face(m.card),from,to)
}

function describe(f){
  const m=f.move
  if(m.type==='start')return t(`开局 · ${seat(f.turn)}先手`,`Opening deal · ${seat(f.turn)} goes first`)
  const who=`<b>${seat(m.seat)}</b> `
  if(m.type==='takeover')return who+t('由电脑接管','taken over by AI')
  let text
  if(m.type==='take')text=t('拿取','takes')+' '+amounts(m.gems)
  else{
    const c=catalog.get(m.card)
    const verb=m.type==='buy'
      ?m.fromHand?t('购买预留牌','buys from hand'):t('购买','buys')
      :m.blind?t('暗抽预留','reserves blind'):t('预留','reserves')
    text=`${verb} <span class="gr-amount">${gem(c.color)} ${tier(c.level)} · ${points(c.points)}</span>`
    if(m.gold)text+=` <span class="gr-amount">+${gem(5)}</span>`
  }
  if(m.giveBack)text+=' · '+t('归还','returns')+' '+amounts(m.giveBack)
  if(m.noble)text+=' · '+t('贵族到访 +3','Noble +3')
  return who+text
}
const list=(heading,ids)=>`<h3>${heading} <span>${ids.length}</span></h3>
  <div class="gr-collection">${ids.map(id=>card(id)).join('')||`<small>${t('暂无','None')}</small>`}</div>`
function details(f,prev){
  const m=f.move
  const fields=[]
  const add=(label,value)=>fields.push(`<div><span>${label}</span><b>${value}</b></div>`)
  add(t('操作','Action'),describe(f))
  if(m.card)add(t('发展卡','Development card'),face(m.card))
  if(m.pay)add(t('支付','Paid'),amounts(m.pay)||t('折扣全免','Free after bonuses'))
  if(m.noble)add(t('到访贵族','Noble visit'),face(m.noble))
  if(prev)f.market.forEach((row,i)=>row.forEach((id,j)=>{
    if(id&&id!==prev.market[i][j])add(t('补牌','Replacement'),face(id))
  }))
  if(f.winners.length)add(t('获胜','Winner'),f.winners.map(seat).join(' · '))
  else add(t('接下来','Up next'),seat(f.turn))
  return `<div class="gr-details">${fields.join('')}</div>`
}

function stylesheet(){
  return new Promise((resolve,reject)=>{
    const css=document.createElement('link')
    css.rel='stylesheet'
    css.href='/games/room/gem-replay.css'
    css.onload=resolve
    css.onerror=()=>reject(Error('network'))
    document.head.append(css)
  })
}

export async function openGemReplay({frames,participant,merchants:ids=[]}){
  await stylesheet()
  merchants=ids.map(id=>merchantName(id,lang))
  assignArt(frames)
  const name=title('splendor'),count=frames.length-1
  const url=location.origin+'/room/replay?id='+encodeURIComponent(query.get('id'))
  const clamp=n=>Math.min(count,Math.max(0,Number.isSafeInteger(n)?n:0))
  let seq=clamp(Number(query.get('step'))),timer,playing=false,speed=1,back
  document.title=name+' · '+t('上帝视角回放','Full table replay')
  document.body.classList.add('gem-replay')
  $('#top').innerHTML=`<div class="gr-top">
    <a href="${home}" title="${t('桌游馆','Game library')}"><img src="/games/assets/mark.svg" alt=""><b>${name}</b></a>
    <span>${icon('eye')}${fullView}<span class="gr-mode">${t('回放',' replay')}</span></span>
    ${participant?link(url+'&view=me',myView,'person','bare small gr-private'):''}
    ${btn('switchLang',t('EN','中文'),'','bare small')}
    ${btn('share',t('分享','Share'),'send','green small')}</div>`
  view.innerHTML=`${artwork()}<div class="gr-scene"><div class="gr-layout">
    <section id="gr-market" aria-label="${t('市场与牌堆','Market and decks')}"></section>
    <section id="gr-seats" aria-label="${t('玩家与预留牌','Players and reserved cards')}"></section>
  </div></div>
  <section class="gr-playback" aria-label="${t('回放控制','Playback controls')}">
    <div class="gr-caption"><button data-action="detail" id="gr-event" aria-live="polite"></button>
      ${btn('timeline',t('时间线','Timeline'),'time','small bare')}</div>
    <div class="gr-controls">
      ${tool('prev',t('上一步','Previous move'),'back')}${tool('auto',t('播放','Play'),'play')}${tool('next',t('下一步','Next move'),'back')}
      <input id="seek" type="range" min="0" max="${count}" step="1" value="${seq}" aria-label="${t('回放进度','Replay position')}">
      <output id="position" for="seek"></output>${btn('speed','1×','','small')}
    </div>
  </section>`
  const slider=$('#seek'),play=$('[data-action=auto]')
  $('[data-action=speed]').title=t('播放速度','Playback speed')
  const popup=(heading,content)=>{
    pause()
    back=null
    show('gem',heading,content,'gr-dialog')
  }
  function controls(){
    play.innerHTML=icon(playing?'pause':'play')
    play.title=playing?t('暂停','Pause'):seq===count?t('重新播放','Replay'):t('播放','Play')
    play.setAttribute('aria-label',play.title)
    $('[data-action=prev]').disabled=seq===0
    $('[data-action=next]').disabled=seq===count
  }
  function display(animate=false){
    const f=frames[seq],prev=animate?frames[seq-1]:null
    document.querySelectorAll('.gr-flight').forEach(el=>el.remove())
    $('#gr-market').innerHTML=market(f,prev)
    $('#gr-seats').innerHTML=seats(f,prev)
    const caption=f.winners.length?t('终局','Final'):f.finalRound?t('最后一轮','Final round'):round(f.move.round)
    const message=f.winners.length?f.winners.map(seat).join(' · ')+t('获胜',f.winners.length===1?' wins':' win')+' · '+describe(f):describe(f)
    $('#gr-event').innerHTML=`<strong>${caption}</strong><span>${message}</span>${icon('right')}`
    slider.value=seq
    $('#position').textContent=seq+' / '+count
    controls()
    if(prev)traceMove(f,prev,speed)
  }
  function pause(){
    clearTimeout(timer)
    playing=false
    controls()
  }
  function queue(){
    clearTimeout(timer)
    if(playing)timer=setTimeout(()=>go(seq+1,true),2200/speed)
  }
  function go(value,auto=false,seeking=false){
    const next=clamp(value),animate=!seeking&&next===seq+1
    seq=next
    playing=auto&&seq<count
    display(animate)
    queue()
  }
  const toggle=()=>playing?pause():go(seq===count?0:seq+1,true)
  Object.assign(actions,{
    prev:()=>go(seq-1),next:()=>go(seq+1),auto:toggle,
    speed:(_,el)=>{
      const speeds=[1,1.5,2,0.5]
      speed=speeds[(speeds.indexOf(speed)+1)%speeds.length]
      el.querySelector('span').textContent=speed+'×'
      queue()
    },
    switchLang:()=>location.replace(url+'&lang='+t('en','zh')+'&step='+seq),
    timeline:()=>{
      popup(t('操作时间线','Timeline'),`<div class="gr-timeline">${frames.map((f,i)=>`<button data-action="go" data-value="${i}" ${i===seq?'aria-current="step"':''}>
        <small>${i}</small><span>${describe(f)}</span></button>`).join('')}</div>`)
      $('.gr-timeline [aria-current]')?.scrollIntoView({block:'center'})
    },
    go:value=>{close();go(Number(value),false,true)},
    detail:()=>popup(round(frames[seq].move.round)+' · '+t('第 '+seq+' 步','Move '+seq),details(frames[seq],frames[seq-1])),
    seat:value=>{
      const p=frames[seq].players[Number(value)]
      const position=merchants[value]?seatNumber(Number(value))+' · ':''
      popup(seat(Number(value))+' · '+points(p.score),`<p>${position}${playerLabel(p)}</p>${supply(p)}
        ${list(t('预留牌','Reserved'),p.reserved)}${list(t('已购买','Purchased'),p.cards)}${list(t('到访贵族','Nobles'),p.nobles)}`)
    },
    deck:value=>{
      const ids=frames[seq].decks[Number(value)]
      popup(tier(Number(value)+1)+' · '+t('牌堆','Deck'),`<p>${t('按抽取顺序排列，第一张为牌堆顶。','In draw order, top card first.')}</p>${list(t('剩余','Remaining'),ids)}`)
    },
    card:id=>{
      const c=catalog.get(id)
      const parent=panel.open?[panel.innerHTML,panel.scrollTop]:null
      popup(cardText(c),`<div class="gr-zoom">${face(id)}
        <p>${c.level?t('购买费用','Cost'):t('所需折扣','Required bonuses')} ${amounts(c.cost)}</p></div>
        ${parent?btn('back',t('返回','Back'),'back','fill'):''}`)
      back=parent
    },
    back:()=>{
      if(!back)return
      panel.innerHTML=back[0]
      panel.scrollTop=back[1]
      back=null
    },
    share:()=>{
      popup(t('分享回放','Share replay'),`<p>${t('拿到链接的人无需登录，就能看所有座位的手牌和每一步操作。昵称、房间码和聊天不会展示。','Anyone with the link can see all hands and moves without signing in. Names, room codes and chat stay private.')}</p>
        <label class="field">${t('回放链接','Replay link')}<input readonly id="gr-url" value="${esc(url)}"></label>
        ${seq?`<label class="tick"><input type="checkbox" id="gr-at">${t('从第 '+seq+' 步开始','Start at move '+seq)}</label>`:''}
        <div class="actions">${navigator.share?btn('send',t('分享','Share'),'send'):''}${btn('copy',t('复制链接','Copy link'),'copy','green')}</div>`)
      const at=$('#gr-at')
      if(at)at.onchange=()=>{$('#gr-url').value=url+(at.checked?'&step='+seq:'')}
    },
    copy:async()=>{
      const field=$('#gr-url')
      try{await navigator.clipboard.writeText(field.value);toast(t('已复制回放链接','Replay link copied'))}
      catch{field.focus();field.select();toast(t('链接已选中，长按即可复制','Link selected. Press and hold to copy.'))}
    },
    send:async()=>{
      try{await navigator.share({title:document.title,url:$('#gr-url').value})}
      catch(e){if(e.name!=='AbortError')await actions.copy()}
    }
  })
  slider.oninput=()=>go(Number(slider.value),false,true)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  document.addEventListener('keydown',e=>{
    if(panel.open||e.target===slider||e.altKey||e.metaKey||e.ctrlKey)return
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(seq+(e.key==='ArrowRight'?1:-1))}
    if(e.code==='Space'&&e.target===document.body){e.preventDefault();toggle()}
  })
  display()
}
