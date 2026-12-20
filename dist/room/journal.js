import {lang,$,view,route,query,person,t,tr,api,actions,bar,icon,pawn,date,tool,link,btn,library,title,cover,find,show,close,toast,href,opts,escape as esc,confirmBox,rosterName} from './common.js'
import './account.js'
import {displayRoster} from './bot-names.js'

const tabs={
  me:t('我的桌游','Overview'),past:t('对局记录','History'),honors:t('荣誉墙','Honors'),
  friends:t('好友','Friends'),scores:t('排行榜','Rankings')
}
const awards={
  first:[t('初次见面','First steps'),t('完成第一场对局','Finish a match'),'pawn'],
  victory:[t('开门红','First win'),t('赢得一场对局','Win a match'),'cup'],
  tour:[t('全桌巡游','Grand tour'),t('体验六款不同的游戏','Finish six different games'),'dice'],
  company:[t('欢聚一桌','Full house'),t('与至少三位真人一起完赛','Finish with three other people'),'people'],
  host:[t('好客之道','Good host'),t('作为房主与好友完成一局','Host and finish a game with another player'),'crown'],
  streak:[t('势如破竹','Hat trick'),t('连续赢得三局','Win three in a row'),'star'],
  veteran:[t('百局常客','Centurion'),t('累计完成一百局','Finish 100 matches'),'cup'],
  rivals:[t('棋逢对手','Good sport'),t('赢下全真人对局','Win an all-human match'),'crown']
}
let data
const sections=()=>`<div class="journal-tabs">${Object.entries(tabs).map(([key,v])=>`<a href="${href(key)}" ${key===route?'aria-current="page"':''}>${v}</a>`).join('')}</div>`
const sectionLink=k=>link(href(k),t('查看全部','View all'),'right','bare small')
const pct=(wins,games)=>games?Math.round(wins/games*100)+'%':'—'
const empty=(headline,detail,action='')=>`<div class="empty-note">${pawn(person.avatar)}<h3>${headline}</h3><p>${detail}</p>${action}</div>`
const create=()=>link(href('new'),t('开一间房','Host a room'),'add','green')
function openRooms(){
  if(!data.rooms.length)return ''
  return `<section class="card-surface open-rooms"><h2>${t('我的房间','My rooms')}</h2>${data.rooms.map(r=>`<a href="/room/${r.code}" class="journal-row">
    ${cover(r.game_id)}<span><b>${esc(r.title||title(r.game_id))}</b><small>${r.code} · ${r.status==='playing'?t('游戏中','Playing'):r.status==='finished'?t('已结束','Finished'):t('等候中','Waiting')}</small></span>${icon('right')}</a>`).join('')}</section>`
}
function medal(a){
  const g=find(a.id),won=!!a.won_at
  const [name,goal,symbol]=awards[a.id]||[tr(g.title),t('在这款游戏中取得首胜','Win this game'),'star']
  const face=g?`<span class="medal-art" style="--art:url('/games/assets/${g.image}')"></span>`:icon(symbol)
  return `<button type="button" data-action="medal" data-value="${a.id}" class="award ${won?'earned':''}">
    <span class="medal">${face}</span><b>${name}</b><small>${won?date(a.won_at):goal}</small></button>`
}
function honors(preview=false){
  const won=data.awards.filter(a=>a.won_at)
  const items=preview?[...won,...data.awards.filter(a=>!a.won_at)].slice(0,3):data.awards
  return `<section class="card-surface medals"><div class="line"><h2>${tabs.honors} <small>${won.length} / ${data.awards.length}</small></h2>${preview?sectionLink('honors'):''}</div>
    <div class="awards ${preview?'strip':''}">${items.map(medal).join('')}</div></section>`
}
function overview(){
  const sum=key=>data.stats.reduce((n,p)=>n+p[key],0)
  const stats=[[sum('games'),t('完赛','Played')],[sum('wins'),t('胜场','Wins')],[pct(sum('wins'),sum('games')),t('胜率','Win rate')],[data.stats.length,t('玩过的游戏','Games tried')]]
  const rows=data.stats.map(s=>`<a class="journal-row" href="${href('past')}&game=${s.game_id}">
    ${cover(s.game_id)}<span><b>${title(s.game_id)}</b><small>${t(s.games+' 场 · '+s.wins+' 胜',s.games+' played · '+s.wins+' won')}</small></span>
    <strong>${pct(s.wins,s.games)}</strong>${icon('right')}</a>`).join('')
  return `<div class="profile-lead"><div class="profile-head">${pawn(person.avatar)}<div><div class="flex"><h1>${esc(person.name)}</h1>${tool('profile',t('编辑资料','Edit profile'),'edit')}</div>
    <small>${t(date(person.created_at)+' 加入','Joined '+date(person.created_at))} · ${person.saved?t('已绑定通行密钥','Passkey linked'):t('访客','Guest')}</small></div></div>
    <div class="profile-stats">${stats.map(([value,k])=>`<span><b>${value}</b>${k}</span>`).join('')}</div></div>
    <div class="account-row"><span>${person.saved?t('你的记录已关联到个人身份。','Your records are linked to your profile.'):t('访客记录依赖当前浏览器会话。','Guest records depend on this browser session.')}</span>${btn('account',person.saved?t('账号与隐私','Account and privacy'):t('保存身份 / 登录','Save profile or sign in'),'key','small')}</div>
    <div class="journal-columns"><div>
    <section class="card-surface"><div class="line"><h2>${t('各游戏战绩','Results by game')}</h2>${sectionLink('past')}</div>
    ${rows||empty(t('第一局，从这里开始','Your first game awaits'),t('在统一房间完成一局，战绩会出现在这里。','Finish a match in a shared room to see results here.'),create())}</section>
    ${honors(true)}</div><div>${openRooms()}
    <section class="card-surface"><div class="line"><h2>${tabs.friends}</h2>${sectionLink('friends')}</div>
      ${data.friends.slice(0,4).map(friendRow).join('')||`<p class="muted">${t('点房间内的成员即可添加好友。','Select someone in a room to add them.')}</p>`}</section></div>
    </div>`
}
function friendRow(p){
  return `<button class="journal-row" data-action="friendInfo" data-value="${p.id}">${pawn(p.avatar)}
    <span><b>${esc(p.name)}</b><small>${p.accepted?t('一起玩了 '+p.together+' 场',p.together+' matches together'):p.incoming?t('邀请你成为好友','Friend request'):t('等待确认','Pending')}</small></span>${icon('right')}</button>`
}
function friends(){
  return `<section class="card-surface journal-list"><h2>${tabs.friends}</h2>${data.friends.map(friendRow).join('')||
   empty(t('认识同桌的朋友','Meet your tablemates'),t('在房间里点击好友的名字发送邀请。对方同意后，可以查看共同对局和好友榜。','Select a name in your room to send a friend request. Once accepted, see shared matches and rankings.'),create())}</section>`
}
const filter=(name,text,list,value)=>`<label><span>${text}</span><select class="control" name="${name}">${opts(list,value)}</select></label>`
const games=()=>library.map(g=>[g.id,tr(g.title)])
const replayLink=id=>'/room/replay?id='+id
const duration=m=>{
  const mins=Math.max(1,Math.ceil((new Date(m.ended_at)-new Date(m.started_at))/60000))
  return t(mins+' 分钟',mins+' min')
}
function historyRow(m){
  const outcome=m.status==='aborted'?t('已中止','Aborted'):m.took_over?t('已托管','Bot takeover'):m.won?t('获胜','Won'):t('第 '+m.place+' 名','Rank '+m.place)
  const dateLabel=date(m.started_at)+' '+new Date(m.started_at).toLocaleTimeString(t('zh-CN','en-GB'),{hour:'2-digit',minute:'2-digit',hour12:false})
  return `<button type="button" class="journal-row" data-action="match" data-value="${m.id}">${cover(m.game_id)}
    <span><b>${title(m.game_id)}</b><small>${dateLabel} · ${duration(m)}</small><small>${m.roster.map(p=>esc(p.name)).join(' · ')}</small></span>
    <strong class="${m.won&&!m.took_over?'gold':''}">${outcome}</strong>${icon('right')}</button>`
}
let history=[]
async function past(){
  const game=find(query.get('game'))?.id||'',page=Math.max(0,parseInt(query.get('page'))||0)
  const list=data.friends.filter(p=>p.accepted)
  const friend=list.find(p=>p.id===query.get('friend'))?.id||''
  const url=href('past')+'&game='+game+'&friend='+friend+'&page='
  history=await api('past?game='+game+'&friend='+friend+'&page='+page)
  for(const match of history)displayRoster(match.game_id,match.roster,lang)
  return `<section class="card-surface journal-list"><h2>${tabs.past}</h2>
    <div class="selectors">
    ${filter('game',t('游戏','Game'),[['',t('全部游戏','All games')],...games()],game)}
    ${list.length?filter('friend',t('同桌','Played with'),[['',t('所有玩家','Everyone')],...list.map(p=>[p.id,p.name])],friend):''}</div>
    <p class="muted">${t('已完赛的璀璨宝石可分享匿名上帝视角回放。其他回放仅限参赛者查看自己的视角。','Share anonymous full-table replays of completed Splendor matches. Other replays are private to each participant.')}</p>
    ${history.slice(0,12).map(historyRow).join('')||empty(t('还没有对局','No matches here'),t('结束的对局会自动归档。','Completed matches will appear automatically.'))}
    <div class="actions">${page?link(url+(page-1),t('上一页','Previous'),'back'):''}${history.length>12?link(url+(page+1),t('下一页','Next'),'right'):''}</div></section>`
}
async function scores(){
  const game=find(query.get('game'))?.id||library[0].id
  const scope=query.get('scope')==='friends'?'friends':'public'
  const period=query.get('period')==='month'?'month':'all'
  const opponents=query.get('opponents')==='bot'?'bot':'human'
  const ranks=await api('scores?'+new URLSearchParams({game,scope,period,opponents}))
  return `<section class="card-surface board-list">
    <div class="line"><h2>${tabs.scores}</h2>${btn('profile',person.public_scores?t('上榜设置','Visibility'):t('选择上榜','Opt in'),'tune','small')}</div>
    <div class="selectors">
      ${filter('game',t('游戏','Game'),games(),game)}
      ${filter('scope',t('范围','Players'),[['public',t('全站','Public')],['friends',t('好友','Friends')]],scope)}
      ${filter('period',t('时间','Period'),[['all',t('历史','All time')],['month',t('本月','This month')]],period)}
      ${filter('opponents',t('对手','Match type'),[['human',t('全真人','Humans only')],['bot',t('含电脑','With bots')]],opponents)}
    </div>
    <p class="muted">${t('按胜场、胜率排序，展示自愿公开的前 100 名。中止或中途托管的对局不计入。月份按北京时间计算。','Top 100 opted-in players by wins, then win rate. No aborted games or takeovers. Months use Beijing time.')}</p>
    ${ranks.length?`<div class="leader headings"><span>#</span><span>${t('玩家','Player')}</span><span>${t('场次','Played')}</span><span>${t('胜场','Won')}</span><span>${t('胜率','Win %')}</span></div>
    ${ranks.map(x=>`<div class="leader ${x.me?'mine':''}"><strong class="${x.place<=3?'gold':''}">${x.place}</strong><span>${pawn(x.avatar)}<b>${esc(x.name)}${x.me?t('（我）',' (you)'):''}</b></span><span>${x.games}</span><b>${x.wins}</b><span>${pct(x.wins,x.games)}</span></div>`).join('')}`:empty(t('这张榜还在等第一位玩家','This board is open'),t('完成符合条件的对局，在个人资料里选择公开即可上榜。','Complete an eligible match and opt in from your profile.'),link(href('new')+'&game='+game,t('去开房','Host a room'),'add','green'))}
  </section>`
}
Object.assign(actions,{
  medal:id=>{
    const a=data.awards.find(x=>x.id===id)
    const [n,goal]=awards[id]||[title(id),t('在这款游戏中取得首胜','Win a match in this game')]
    show('medal',n,`<div class="award-detail">${medal(a)}<p>${goal}</p>${a.won_at?link(replayLink(a.match_id),t('重温这一局','Replay this match'),'play','green'):t('尚未解锁','Not unlocked yet')}</div>`)
  },
  match:id=>{
    const m=history.find(x=>x.id===id)
    show('match',title(m.game_id),`<p>${date(m.started_at)} · ${duration(m)} · ${m.room_code}</p>
    <div class="ranks">${m.roster.map(p=>`<div class="rank-row">${pawn(p.avatar)}<span>${rosterName(p)}</span>${p.won?icon('cup'):''}<strong>${p.score??'—'}</strong></div>`).join('')}</div>
    ${m.game_id==='splendor'&&m.status==='finished'
      ?link(replayLink(m.id),t('上帝视角回放','Full table replay'),'play','green fill')+
       link(replayLink(m.id)+'&view=me',t('回放我的视角','Replay my view'),'person','bare fill')
      :link(replayLink(m.id),t('回放我的视角','Replay my view'),'play','green fill')}`)
  },
  friendInfo:id=>{
    const f=data.friends.find(x=>x.id===id)
    show('friend',esc(f.name),`<div class="menu-options">${f.accepted?link(href('past')+'&friend='+f.id,t('共同对局','Games together'),'time','fill'):f.incoming?
      btn('accept',t('接受好友邀请','Accept friend request'),'check','green fill',id):''}
      ${btn('removeFriend',f.accepted?t('移除好友','Remove friend'):f.incoming?t('拒绝邀请','Decline request'):t('撤回邀请','Cancel request'),'close','rust fill',id)}</div>`)
  },
  accept:async other=>{await api('friend',{other});location.reload()},
  removeFriend:other=>confirmBox(t('移除这条好友关系？','Remove connection?'),t('你仍然可以查看自己的历史对局。','Your own match history will still be available.'),'unfriend',t('确认','Confirm'),other,true),
  unfriend:async other=>{await api('friend',{other,remove:true});location.reload()}
})
export async function journal(section){
  if(section==='replay')return (await import('./replay.js')).openReplay()
  data=await api('me')
  bar(tabs[section],tool('account',t('账号与隐私','Account and privacy'),'key'))
  const content=await ({me:overview,past,honors,friends,scores})[section]()
  view.innerHTML=`<div class="journal wrap">${sections()}${content}</div>`
  $('.journal-tabs [aria-current]')?.scrollIntoView({inline:'nearest',block:'nearest'})
  for(const el of document.querySelectorAll('.selectors select'))el.onchange=()=>{
    const u=new URL(location.href)
    u.searchParams.delete('page')
    u.searchParams.set(el.name,el.value)
    location.replace(u.href)
  }
}
