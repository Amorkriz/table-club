import {t,tr,escape as esc,icon,pawn,en,rosterName} from './common.js'
import {levelName} from './splendor-options.js'

const labels={
  start:['开局','Opening'],abort:['中止','Stopped'],takeover:['电脑接管','Bot takeover'],vote:['投票','Vote'],reveal:['翻牌','Reveal'],
  decide:['做出选择','Decision'],draw:['摸牌','Draw'],play:['出牌','Play'],timeout:['超时','Time out'],next:['下一局','Next game'],
  take:['拿取宝石','Take gems'],buy:['购买','Purchase'],reserve:['预留','Reserve'],return:['归还','Return'],noble:['贵族','Noble'],
  choosing:['队员投票','Voting'],revealed:['揭晓选择','Choices revealed'],roundEnd:['探险结束','Expedition complete'],finished:['已结束','Finished'],
  market:['宝石市场','Gem market'],tiles:['拼牌','Playing tiles'],draft:['轮抽','Drafting'],deploy:['部署','Deployment'],react:['反应','Reaction'],
  trick:['夜间行动','Night actions'],result:['本轮结算','Round results'],over:['已结束','Complete'],end:['结算','Results'],pick:['选牌','Choosing cards'],
  discard:['弃牌堆','Discard pile'],supply:['分配补给','Supplies'],action:['轮流行动','Actions'],row:['划船','Row'],respond:['回应','Response'],
  fight:['打斗','Fight'],navigate:['航向','Navigation'],thirst:['分配淡水','Thirst'],follow:['跟饮','Drink'],object:['反对','Objection'],
  snake:['蛇','Snake'],jaguar:['美洲豹','Jaguar'],rocks:['落石','Rocks'],bats:['蝙蝠','Bats'],spiders:['蜘蛛','Spiders'],
  L:['劳伦夫人','Lady Lauren'],S:['斯蒂芬爵士','Sir Stephen'],C:['船长','Captain'],M:['大副','Mate'],F:['法国水手','Frenchy'],K:['小孩','Kid'],D:['哈特医生','Dr. Harter'],W:['黄夫人','Madame Wong']
}
export const label=k=>Object.hasOwn(labels,k)?tr(labels[k]):t('行动','Move')
const colors=['#efeddb','#5079c5','#329a78','#b94b39','#3e4156','#dca432']
const gems=list=>`<span class="gems">${list.map((n,i)=>`<i style="--gem:${colors[i]};color:${i===0?'#30342b':'white'}">${Number(n)}</i>`).join('')}</span>`
function hand(game,p){
  switch(game){
    case 'incan':return [p.choice?p.choice==='A'?t('前进','Explore'):t('撤退','Leave'):p.active?p.voted?t('已投票','Voted'):t('选择中','Deciding'):t('在营地','Camp'),t('携带 ','Carrying ')+p.gems].join(' · ')
    case 'rummy':return t('手牌 '+p.count+' 张',p.count+' tiles')+' · '+(p.opened?t('已破冰','Opened'):t('未破冰','Not opened'))
    case 'ninja':return t('荣誉标记 '+p.honor,p.honor+' honor tokens')
    case 'splendor':return gems(p.gems)+' '+t(p.cards+' 张发展卡 · 预留 '+p.reserve,p.cards+' cards · '+p.reserve+' reserved')
    case 'tide':return label(p.role)+' · '+(p.lost?t('落水','Overboard'):t('伤害 '+p.wounds+' · 手牌 '+p.count,p.wounds+' wounds · '+p.count+' cards'))
    case 'wonders':return (p.ready?t('已选','Ready'):t('选牌中','Choosing'))+' · '+t(p.coins+' 金币 · '+p.built.length+' 座建筑',p.coins+' coins · '+p.built.length+' buildings')
  }
}
function surface(game,b){
  if(game==='incan')return `<div class="trail">${b.map(c=>`<b class="${c.kind==='hazard'?'hazard':''}">${c.kind==='hazard'?label(c.value):c.kind==='artifact'?'★ '+c.value:'◆ '+c.value}</b>`).join('')}</div>`
  if(game==='splendor')return `<div class="gem-field">${gems(b.bank)}${[...b.market].reverse().map(row=>`<div class="market-row">${row.map(c=>c?`<span style="--gem:${colors[c.color]}"><b>${c.points||'·'}</b>${gems(c.cost)}</span>`:'<span></span>').join('')}</div>`).join('')}</div>`
  if(game==='rummy')return `<p>${t('牌池剩余 '+b.remaining+' 张',b.remaining+' tiles left')}</p><div class="tile-groups">${b.table.map(row=>`<span>${row.map(x=>`<b style="color:${['#163660','#be552d','#23201d','#ad7c0f'][x.color]||'#8d3434'}">${x.joker?'★':x.value}</b>`).join('')}</span>`).join('')}</div>`
  if(game==='tide')return `<p>${t('海鸟 '+b.birds+' · 剩余物资 '+b.remaining,b.birds+' birds · '+b.remaining+' supplies left')}</p>`+(!en?b.log.slice(-3).map(x=>`<small>${esc(x)}</small>`).join(''):'')
  if(game==='wonders')return `<p>${t('时代 ','Age ')+b.age+' · '+t('上一轮行动 ','Last round actions ')+b.actions.length}</p>`
  if(game==='ninja')return `<div class="night-seats">${b.seats.map((s,i)=>`<span class="${s.alive?'':'out'}">${1+i} · ${s.played.length}</span>`).join('')}</div>
    <p>${t('存活 '+b.seats.filter(p=>p.alive).length+' 席 · 仅公开出牌数',b.seats.filter(p=>p.alive).length+' alive · seat and cards played')}</p>`+(!en?b.log.slice(-3).map(e=>`<small>${esc(e.text)}</small>`).join(''):'')
  return ''
}
export function spectate(game,watch){
  const w=watch
  const phase=game==='tide'&&w.stage==='over'?t('落水救援','Rescue'):label(w.stage)
  const round=game==='tide'?t('第 '+w.round+' 天','Day '+w.round):t('第 '+w.round+' 轮','Round '+w.round)
  const order=game==='tide'?w.board.order:w.rows.map((_,i)=>i)
  return `<div class="watch-board"><div class="line"><strong>${round}</strong><span>${phase}</span></div>${surface(game,w.board)}</div>
    <div class="watch-rows">${order.map(i=>{
      const p=w.rows[i]
      const difficulty=game==='splendor'&&p.bot&&p.difficulty
      return `<div class="watch-row ${w.active.includes(i)?'acting':''}">${pawn(p.avatar)}<span><b>${rosterName(p)}${p.took_over?t(' · 托管',' · Bot takeover'):''}${difficulty?' · '+levelName(t,difficulty):''}</b>
        ${w.active.includes(i)?`<i>${difficulty==='master'?t('推演中','Thinking'):t('行动中','Playing')}</i>`:''}<small>${hand(game,p)}</small></span>
        <strong>${p.score??''}</strong></div>`
    }).join('')}</div>`
}
