import {turnFields,connectTurns,turnSummary} from './turn-options.js'
import {levels,levelName,seatLevel,defaultLevelField} from './splendor-options.js'
import {$,t,tr,library,escape as esc,find,title,box,btn,tool,icon,pawn,opts,show,submit,person,link,href,rosterName} from './common.js'
import {titleField,passwordField} from './entry.js'

export const own=r=>r.members.find(p=>p.id===r.me)
export const host=r=>r.host===person.id
export const humans=r=>r.members.filter(p=>!p.bot)
export const holder=r=>r.members.find(p=>p.user_id===r.host)
export const roomTitle=r=>r.title||(holder(r).name+t(' 的房间','’s room'))
export const limits=g=>window.clubCatalog.range(g.players)+t(' 人',' players')
export const status=(r,p)=>{
  if(p.bot)return r.game==='splendor'?t('电脑 · ','Bot · ')+levelName(t,seatLevel(r.settings,p.seat)):t('电脑','Bot')
  if(!p.online)return t('暂时离线','Offline')
  if(p.seat)return t(p.seat+' 号座','Seat '+p.seat)
  if(p.mode==='queued')return t('等下一局','Queued')
  if(p.mode==='watching'||r.match)return t('观战中','Watching')
  return t('等候中','Waiting')
}
export function chatMessages(messages){
  return messages.length?messages.map(m=>`<div class="msg ${m.mine?'mine':''}"><b>${esc(m.name)}</b><p>${esc(m.body)}</p></div>`).join(''):
    `<div class="quiet-chat">${icon('chat')}${t('聊聊今晚玩什么','What should we play?')}</div>`
}
export const chatArea=(id='lobby-chat')=>`<div class="chat-area"><div class="chat-log" role="log" id="${id}"></div>
  <form data-form="chat" class="send"><input maxlength="180" aria-label="${t('消息','Message')}" name="body" autocomplete="off" required placeholder="${t('发条消息…','Write a message…')}">${submit(t('发送','Send'),'send','send-btn')}</form></div>`
export const queueBtn=r=>own(r).mode==='queued'?btn('watch',t('取消排队','Leave queue'),'time'):btn('queue',t('排下一局','Join next game'),'time','green')
export function peopleList(r,all=false){
  const ps=all?r.members:humans(r)
  return ps.map(p=>`<button class="member" type="button" data-action="member" data-value="${p.id}">
    ${pawn(p.avatar)}<span class="member-name">${esc(p.name)}${p.id===r.me?t('（我）',' (you)'):''}${p.user_id===r.host?icon('crown'):''}</span>
    <small class="${!p.online?'absent':''}">${status(r,p)}</small>${icon('right')}</button>`).join('')
}
export function games(r){
  return `<div class="choose">${library.map(g=>{
    const selected=g.id===r.game
    const enabled=host(r)&&!selected&&r.available.includes(g.id)
    return `<button class="pick" type="button" data-action="choose" data-value="${g.id}" ${enabled?'':'disabled'} aria-pressed="${selected}">
      ${box(g)}<span class="pick-title">${tr(g.title)}${selected?icon('check'):''}</span>
      <span class="pick-meta">${r.available.includes(g.id)?limits(g):t('暂未开放','Coming soon')}</span></button>`
  }).join('')}</div>`
}
export function roomHeading(r){
  return `<div class="room-h"><div><h1>${esc(roomTitle(r))}</h1><button class="room-code" type="button" data-action="copycode">
    ${r.locked?icon('lock'):''}${t('房间码','Code')} <b>${r.code}</b> ${icon('copy')}</button></div>
    <div class="flex">${btn('invite',t('邀请好友','Invite'),'add','green')}${tool('menu',t('房间菜单','Room menu'),'menu')}</div></div>`
}
function seat(r,index){
  const p=r.members.find(p=>p.seat===index)
  if(p)return `<button data-action="member" type="button" data-value="${p.id}" class="seat taken ${p.id===r.me?'you':''}">
    <span class="seat-no">${index}</span>${pawn(p.avatar)}<strong${p.bot&&p.name.length>8?' class="long-bot"':''}>${esc(p.name)}</strong>
    <small>${p.bot?status(r,p):!p.online?t('离线','Offline'):p.id===r.me?t('我的座位','You'):p.user_id===r.host?t('房主','Host'):t('已入座','Seated')}</small>
    ${p.bot&&host(r)?icon('close'):p.user_id===r.host?icon('crown'):''}</button>`
  return `<button class="seat empty-seat" type="button" data-action="seat" data-value="${index}"><span class="seat-no">${index}</span>
    <i>${icon('add')}</i><span>${own(r).seat?t('换到这里','Move here'):t('入座','Sit here')}</span>
    ${r.game==='splendor'&&r.settings.difficulties?.[index-1]?`<small>${t('补位 · ','Bot · ')}${levelName(t,seatLevel(r.settings,index))}</small>`:''}</button>`
}
function roomControls(r){
  const owner=host(r),me=own(r),seated=r.members.filter(p=>p.seat),n=seated.length
  const people=seated.filter(p=>!p.bot),bots=n-people.length,offline=people.some(p=>!p.online)
  const gems=r.game==='splendor',first=r.settings.first
  const missingFirst=gems&&typeof first==='number'&&!seated.some(p=>p.seat===first)
  const fill=gems&&owner&&n<r.seats&&people.length>0&&!offline
  const ok=r.rules.canStart&&people.length>0&&!offline&&!missingFirst
  const left=r.rules.next-n
  let hint=t('可以开局，无需坐满。','Ready to play. No need to fill the table.')
  if(!r.rules.canStart)hint=left>0?t('再坐 '+left+' 位就能开局。','Seat '+left+' more to start.'):t('这个人数无法开局，请调整座位。','Adjust the seating to start.')
  if(fill&&!ok)hint=t('可等好友入座，或补齐 '+(r.seats-n)+' 位电脑。','Wait for friends or fill the open seats with bots.')
  if(missingFirst)hint=t('先手座位还空着，请补齐电脑或重新指定先手。','Fill the starting seat or choose another first player.')
  if(!people.length)hint=t('至少一位真人入座才能开局。','At least one person needs to sit down.')
  if(offline)hint=t('有玩家离线，等他回来或移出座位。','Wait for offline players or remove them.')
  if(!owner&&ok)hint=t('人数已够，等待房主开局。','Ready. Waiting for the host to start.')
  return `<section class="desk card-surface">
    <div class="line"><h2>${t('牌桌','Table')} <b class="count">${n} / ${r.seats}</b></h2>
      ${owner?btn('settings',t('桌面设置','Setup'),'tune','small'):''}</div>
    <p class="seat-count">${t(people.length+' 位玩家 · '+bots+' 位电脑 · 至少 '+r.rules.min+' 人开局',people.length+' human · '+bots+' AI · Min. '+r.rules.min+' to start')}</p>
    ${r.game==='rummy'?`<p class="seat-count">${turnSummary(t,r.settings)}</p>`:''}
    ${gems?`<p class="seat-count">${t('默认难度','Default level')} ${levelName(t,r.settings.difficulty)} · ${firstLabel(first)}</p>`:''}
    <div class="seat-grid" style="--columns:${r.seats<=4?r.seats:r.seats===5?5:r.seats===6?3:4}">${Array.from({length:r.seats},(_,i)=>seat(r,i+1)).join('')}</div>
    <div class="seat-actions">
      ${owner&&n<r.seats?btn('bot',t('加电脑','Add bot'),'add','small'):''}
      ${fill&&ok?btn('fillStart',t('补齐电脑并开始','Fill with bots & start'),'play','small'):''}
      ${me.mode!=='watching'?btn('watch',t('只观战','Watch only'),'eye','small'):`<span class="watch-tag">${icon('eye')} ${t('你正在观战','Watching')}</span>`}
      ${!me.seat&&me.mode!=='watching'&&n<r.seats?btn('seat',t('快速入座','Take a seat'),'pawn','small'):''}
    </div>
    <div class="start-row"><p>${hint}</p>${fill&&!ok?btn('fillStart',t('补齐电脑并开始','Fill with bots & start'),'play','green'):
      owner?btn('start',t('开始游戏','Start game'),'play','green','',!ok):''}</div>
  </section>`
}
export function waiting(r){
  if(!r.game)return `<section class="chooser card-surface"><div class="line"><div><span class="eyebrow">${t('今晚玩什么','Game night')}</span>
    <h2>${host(r)?t('选一款游戏','Pick a game'):t('等房主选游戏','Waiting for a game')}</h2></div>
    ${host(r)?btn('random',t('随机选','Surprise me'),'dice','small'):''}</div>
    <p class="muted">${host(r)?t('先选游戏或先邀请好友都可以，换游戏时链接不变。','Invite friends before or after picking a game. Your link stays the same.'):t('跟大家聊聊，想玩哪一款？','Tell everyone what you’d like to play.')}</p>
    ${games(r)}</section>`
  const g=find(r.game)
  return `<section class="scene" style="--tone:${g.color};--photo:url('/games/assets/${g.image}')">
    ${box(g)}<div><span class="eyebrow">${tr(g.type)} · ${limits(g)}</span><h2>${tr(g.title)}</h2>
    <p>${tr(g.hook)}</p>${host(r)?btn('switch',t('换游戏','Change game'),'swap','small'):''}</div></section>
    ${roomControls(r)}`
}
function firstLabel(first){
  if(first==='first')return t('按座位顺序先手','First occupied seat')
  if(first==='random')return t('随机先手','Random first player')
  return t(first+' 号座先手','Seat '+first+' starts')
}
function gemSettings(r){
  const form=$('[data-form=settings]'),{seats,first}=form.elements
  const seatName=n=>t(n+' 号座','Seat '+n)
  const choices=levels.map(level=>[level,levelName(t,level)])
  const bySeat=n=>r.members.find(p=>p.seat===n)
  const rows=$('.gem-seats')
  const overrides=r.settings.difficulties?.slice()||[]
  function draw(){
    const numbers=Array.from({length:Number(seats.value)},(_,i)=>i+1)
    const current=first.value||r.settings.first
    first.innerHTML=opts([['first',firstLabel('first')],['random',firstLabel('random')],
      ...numbers.map(n=>[n,seatName(n)+' · '+(bySeat(n)?.name||t('空位','Open'))])],current)
    const bots=numbers.filter(n=>!bySeat(n)||bySeat(n).bot)
    rows.hidden=!bots.length
    rows.innerHTML=`<small>${t('按座位调整难度，仅电脑入座时生效。','Seat overrides apply only to bots.')}</small>`+bots.map(n=>`<label class="field">
      <span>${seatName(n)} · ${bySeat(n)?esc(bySeat(n).name):t('空位','Open')}</span>
      <select name="bot${n}" data-seat="${n}">${opts([['',t('跟随默认','Use default')],...choices],overrides[n-1]??'')}</select>
    </label>`).join('')
  }
  rows.onchange=e=>{overrides[Number(e.target.dataset.seat)-1]=e.target.value}
  seats.onchange=draw
  draw()
}
export function tableOptions(r){
  const g=find(r.game),settings=r.settings
  const selects={
    tide:['format',t('版本','Edition'),[['base',t('基础版','Base')],['cannibal',t('食人族','Cannibals')],['courage',t('借酒壮胆','Liquid Courage')],['both',t('双扩展','Both expansions')]]],
    wonders:['side',t('奇迹板面','Wonder board'),[['day',t('白天','Day')],['night',t('夜晚','Night')],['random',t('随机','Random')]]],
    rummy:['rounds',t('轮数（每轮局数等于玩家数）','Rounds (one game per player)'),Array.from({length:20},(_,i)=>[i+1,i+1])]
  }
  const row=([name,label,values])=>`<label class="field">${label}<select name="${name}">${opts(values,settings[name])}</select></label>`
  const sizeOptions=(format,chosen)=>{
    const max=r.game==='tide'?{base:6,cannibal:7,courage:7,both:8}[format]:g.players.at(-1)
    const min=g.players[0]
    return opts(Array.from({length:max-min+1},(_,i)=>[i+min,i+min]),Math.min(chosen??max,max))
  }
  show('settings',t('桌面设置','Table setup'),`<p>${tr(g.title)} · ${t('可开局人数','Valid player counts')} ${limits(g)}</p>
    <form data-form="settings">
    ${selects[g.id]?row(selects[g.id]):''}
    ${g.id==='rummy'?turnFields(t,{turnSeconds:60,...settings},true):''}
    ${g.id==='splendor'?defaultLevelField(t,settings.difficulty):''}
    <label class="field">${t('座位上限','Seat limit')}<select name="seats">${sizeOptions(settings.format,r.seats)}</select></label>
    ${g.id==='splendor'?`<label class="field">${t('先手','First player')}<select name="first"></select></label>
      <div class="gem-seats"></div>`:''}
    <small class="muted">${t('观众不占座位。房间最多容纳 20 位真人。','Spectators don’t take seats. The room holds up to 20 people.')}</small>
    ${submit(t('保存','Save'),'check')}</form>`)
  if(g.id==='rummy')connectTurns($('[data-form=settings]'),t)
  if(g.id==='splendor')gemSettings(r)
  const format=$('[name=format]')
  if(format)format.onchange=()=>{$('[name=seats]').innerHTML=sizeOptions(format.value)}
}
export function editRoom(r){
  show('edit',t('房间设置','Room settings'),`<form data-form="edit">${titleField(r.title)}
    ${passwordField(false,r.locked?t('更新密码','New password'):undefined)}
    ${r.locked?`<label class="tick"><input type="checkbox" name="unlock">${t('取消密码，允许持链接者进入','Remove password for anyone with the link')}</label>`:''}
    ${submit(t('保存设置','Save settings'),'check')}</form>`)
  if(r.locked)$('[name=password]').placeholder=t('留空则保留原密码','Leave blank to keep password')
}
export function results(r){
  return `<div class="ranks">${r.match.results.map(p=>`<div class="rank-row"><b class="place">${p.won?icon('cup'):p.place}</b>${pawn(p.avatar)}
    <span>${rosterName(p)}${p.took_over?t(' · 托管',' · Bot takeover'):''}</span><b>${p.score}</b></div>`).join('')}</div>
    ${r.game==='splendor'&&r.match.status==='finished'
      ?link('/room/replay?id='+r.match.id,t('上帝视角回放','Full table replay'),'play','small')
      :r.match.participant?link('/room/replay?id='+r.match.id,t('查看我的回放','My replay'),'time','small'):''}`
}
