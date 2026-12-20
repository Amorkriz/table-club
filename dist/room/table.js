import {lang,$,view,panel,t,tr,find,title,library,escape as esc,icon,btn,tool,link,submit,pawn,bar,api,person,forms,actions,toast,show,close,confirmBox,read,save,home,href,errorText} from './common.js'
import {own,host,humans,holder,roomTitle,status,chatMessages,chatArea,peopleList,queueBtn,games,waiting,roomHeading,tableOptions,editRoom,results} from './lobby.js'
import {chime,toggle,audible} from './sound.js'
import {mount,unmount} from './frame.js'
import {spectate} from './watch.js'
import {displayBoard,displayRoster} from './bot-names.js'

let room,refreshTimer,mode='',lastGame='',lastRead,dialogMatch,failures=0,ticks=0,requestNo=0,offline=false,suspended=false
const unfinished=()=>room.match?.status==='playing'
const inviteURL=()=>location.origin+'/room/'+room.code
const me=()=>own(room)
const owner=()=>host(room)
const rendered=new WeakMap()
function change(el,html){
  if(rendered.get(el)===html)return
  el.innerHTML=html
  rendered.set(el,html)
}
function schedule(){
  clearTimeout(refreshTimer)
  if(suspended)return
  const normal=document.hidden?8000:room.match?790:1450
  refreshTimer=setTimeout(refresh,Math.min(16000,normal*(1+failures)))
}
async function refresh(full=false){
  if(suspended)return
  const stamp=++requestNo
  try{
    const next=await api('room?code='+room.code+((full||++ticks%7===0)?'':'&since='+room.revision))
    if(stamp!==requestNo)return
    if(next.preview){save('room','');location.reload();return}
    if(offline){toast(t('已重新连接','Reconnected'));offline=false}
    failures=0
    if(!next.unchanged&&next.revision>=room.revision)paint(next)
  }catch(e){
    if(stamp!==requestNo)return
    if(['missing','session','member'].includes(e.message)){location.reload();return}
    if(++failures>1&&!offline){toast(t('正在重新连接房间…','Reconnecting to the room…'));offline=true}
  }finally{if(stamp===requestNo)schedule()}
}
async function send(op,extra={},stay=false){
  const args={game:room.game,previous:room.game,match:room.match?.id,code:room.code,op,...extra}
  try{
    await api('room',args)
    if(!stay)close()
  }finally{await refresh(true)}
}
function chatFill(){
  const html=chatMessages(room.messages)
  for(const log of document.querySelectorAll('.chat-log')){
    const bottom=log.scrollHeight-log.scrollTop-log.clientHeight<85
    change(log,html)
    if(bottom||room.messages.at(-1)?.mine)log.scrollTop=log.scrollHeight
  }
}
function showChat(prefill=''){
  lastRead=room.messages.at(-1)?.id
  show('chat',t('房间聊天','Room chat'),chatArea('full-chat'))
  chatFill()
  const input=$('#panel [name=body]')
  input.value=prefill
  input.focus()
  $('.new-chat')?.classList.remove('new-chat')
}
function showMenu(){
  const r=room,m=r.match,playing=unfinished(),seated=me().seat
  dialogMatch=m?.id
  const rematch=owner()&&m&&!playing?btn('return',t('回到牌桌，准备下一局','Set up next match'),'swap','green fill')+btn('switch',t('换游戏','Change game'),'dice','fill'):''
  const control=owner()&&playing?btn('endPrompt',t('提前结束本局','End this match'),'stop','rust fill'):''
  const spectate=m&&seated&&playing?btn('watchPrompt',t('交给电脑，转为观战','Hand over to a bot and watch'),'eye','fill'):m&&!seated?queueBtn(r):''
  show('menu',esc(roomTitle(r)),`<div class="menu-options">
    ${m&&!playing?results(r):''}${rematch}
    <div class="flex">${btn('invite',r.code,'copy')}${btn('chat',t('房间聊天','Chat'),'chat')}</div>
    ${btn('members',t('房间成员','People')+' · '+humans(r).length+'/'+r.capacity,'people','fill')}
    ${spectate}
    ${owner()?btn('edit',t('房间设置','Room settings'),'tune','fill'):''}
    ${holder(r).away&&!owner()?btn('claim',t('接任房主','Take over as host'),'crown','fill'):''}
    ${control}${btn('leavePrompt',t('退出房间','Leave room'),'exit','rust fill')}
    ${link(home,t('回桌游馆，保留房间','Library · stay in room'),'back','bare')}
  </div>`)
}
function showMembers(){
  show('members',t('房间成员','People'),`<div id="all-members">${peopleList(room,true)}</div>`)
}
function memberOptions(id){
  const p=room.members.find(x=>x.id===id)
  if(!p)return showMembers()
  const self=id===room.me
  if(p.bot&&!room.match&&owner())return send('remove',{target:p.id})
  const linkToMe=self?link(href('me'),t('我的记录','My profile'),'person','fill'):''
  const friend=self||p.bot?'':btn('friend',t('加为好友','Add friend'),'add','fill',p.user_id)
  show('member',esc(p.name),`<div class="flex">${pawn(p.avatar)}${status(room,p)}</div>
    <div class="menu-options">${linkToMe}${friend}
    ${self&&p.seat?btn(unfinished()?'watchPrompt':'watch',t('转为观战','Switch to watching'),'eye','fill'):''}
    ${!self&&owner()&&p.online&&!p.bot?btn('transferPrompt',t('转让房主','Make host'),'crown','fill',p.id):''}
    ${!self&&owner()&&!room.match?btn('removePrompt',t('移出房间','Remove from room'),'exit','rust fill',p.id):''}
    ${!self&&owner()&&p.away&&p.seat&&unfinished()?btn('takeoverPrompt',t('交给电脑接管','Replace with a bot'),'pawn','fill',p.id):''}
    </div>`)
}
function openInvite(){
  show('invite',t('邀请好友','Invite friends'),`<p>${t('整晚共用这个链接，换游戏也能找到彼此。','Share once. The link works even after a game change.')}</p>
    <button class="invite-code" data-action="copycode">${room.code} ${icon('copy')}</button>
    <input id="link-out" readonly class="control" value="${esc(inviteURL())}" aria-label="${t('邀请链接','Invite link')}">
    ${room.locked?`<p class="lock-note">${icon('lock')} ${t('密码请单独告知好友。','Send your password separately.')}</p>`:''}
    <div class="actions">${navigator.share?btn('share',t('分享','Share'),'send'):''}${btn('copy',t('复制链接','Copy link'),'copy','green')}</div>`)
  $('#link-out').onclick=e=>e.target.select()
}
async function copy(txt){
  try{await navigator.clipboard.writeText(txt);toast(t('已复制','Copied'))}
  catch{
    show('copy',t('长按复制','Select to copy'),`<input class="control" id="link-out" readonly value="${esc(txt)}">`)
    $('#link-out').select()
  }
}
function showGames(){
  dialogMatch=room.match?.id
  show('games',t('换游戏','Change game'),`<p>${t('链接和聊天会保留，换游戏后大家重新入座。','Keep the link and chat. Everyone picks a new seat after switching games.')}</p>${games(room)}`,'wide')
}
function choose(id){
  if(!room.game)return send('game',{game:id})
  confirmBox(t('换成','Switch to ')+title(id)+t('？','?'),t('全员留在原房间。座位和电脑会重置，观众继续观战。','Everyone stays. Seats and bots reset, and spectators keep watching.'),'chooseYes',t('确认更换','Switch game'),id)
}
const ask=(headline,copyText,action,label,value='',warn=true)=>{
  dialogMatch=room.match?.id
  confirmBox(headline,copyText,action,label,value,warn)
}
const insist=()=>{if(dialogMatch!==room.match?.id)throw Error('stale')}
const handover=()=>humans(room).filter(p=>p.seat).length>1?
  t('电脑会接管你的座位，本局无法再拿回手牌。','A bot will finish this match for you. You cannot reclaim your hand.'):
  t('你是最后一位真人玩家，离桌会中止这局，成绩不计入排行榜。','You are the last human at the table. This will end the match without a ranking.')
Object.assign(actions,{
  menu:showMenu,chat:()=>showChat(),members:showMembers,member:memberOptions,invite:openInvite,
  copy:()=>copy(inviteURL()),copycode:()=>copy(room.code),share:async()=>{
    try{await navigator.share({title:roomTitle(room),url:inviteURL()})}catch(e){if(e.name!=='AbortError')await copy(inviteURL())}
  },
  choose,chooseYes:id=>{insist();return send('game',{game:id})},switch:showGames,
  random:()=>choose(window.clubCatalog.draw(library.filter(g=>room.available.includes(g.id))).game.id),
  settings:()=>tableOptions(room),edit:()=>editRoom(room),
  seat:n=>send('seat',n?{seat:Number(n)}:{}),bot:()=>send('bots',{count:1}),
  fillStart:()=>send('start',{fill:true}),
  watch:()=>send('watch'),queue:()=>send('queue'),start:()=>send('start'),return:()=>{insist();return send('return')},
  endPrompt:()=>ask(t('提前结束本局？','End this match?'),t('所有人会回到等待区。这局可以回放，不计入胜场和荣誉。','Everyone will return to the room. The replay stays, with no wins or awards.'),'end',t('结束本局','End match')),
  end:()=>{insist();return send('stop',{confirm:true})},
  watchPrompt:()=>ask(t('改为观战？','Switch to watching?'),handover(),'watchYes',t('确认观战','Watch')),
  watchYes:()=>{insist();return send('watch',{confirm:true})},
  leavePrompt:()=>ask(t('退出房间？','Leave the room?'),unfinished()&&me().seat?handover():humans(room).length===1?t('最后一人退出后，房间将关闭。','The room closes when the last person leaves.'):t('座位将释放，可用原链接再次加入。','Your seat will be released. Rejoin with the same link.'),'leave',t('退出','Leave')),
  leave:async()=>{
    insist()
    await api('room',{code:room.code,op:'leave',match:dialogMatch,confirm:true})
    clearTimeout(refreshTimer);requestNo++
    if(read('room')===room.code)save('room','')
    location.replace(home)
  },
  removePrompt:id=>ask(t('移出房间？','Remove this person?'),t('对方仍可通过原链接重新加入。','They can still rejoin with the original link.'),'remove',t('移出','Remove'),id),
  transferPrompt:id=>ask(t('转让房主？','Transfer hosting?'),t('对方将可以选游戏、开局和管理房间。','The new host will manage game selection, matches and members.'),'transfer',t('转让','Transfer'),id,false),
  takeoverPrompt:id=>ask(t('让电脑接管？','Replace this player?'),t('该玩家离线已超过 90 秒。本局内将无法取回座位。','They’ve been offline for 90 seconds. They cannot reclaim this seat during the match.'),'takeover',t('确认接管','Use bot'),id),
  claim:()=>send('claim'),friend:async id=>{
    await api('friend',{other:id});close();toast(t('已提交，好友状态可在个人页查看。','Check friend status on your profile.'))
  },
  sound:()=>{toggle();paint(room,true)},
  reload:()=>location.reload()
})
for(const key of ['transfer','takeover','remove'])actions[key]=target=>{insist();return send(key,{target})}
forms.settings=({seats,...settings})=>{
  if(room.game==='splendor'){
    const difficulties=Array.from({length:Number(seats)},(_,i)=>settings['bot'+(i+1)]||null)
    const first=Number(settings.first)||settings.first
    return send('settings',{seats:Number(seats),settings:{difficulty:settings.difficulty,first,
      ...(difficulties.some(Boolean)?{difficulties}:{})}})
  }
  if(settings.rounds){
    settings.rounds=Number(settings.rounds)
    settings.turnSeconds=Number(settings.turnSeconds)
    settings.hints=settings.hints==='on'
  }
  return send('settings',{seats:Number(seats),settings})
}
forms.edit=({title,password,unlock})=>send('edit',{title,password:unlock?'':password||(room.locked?undefined:'')})
forms.chat=async({body},form)=>{
  if(!body.trim())return
  await send('chat',{body},true)
  const field=form.querySelector('input')
  if(field.value===body)field.value=''
  field.focus()
}

function play(m,g){
  // Each frame can only act as the session's own seat. The server rechecks it.
  mount($('#board-holder'),g,{
    replay:false,
    board:async(version=0)=>{
      if(room.match?.id!==m.id)throw Error('stale')
      if(version&&version>=room.match.seq+1)return {version,unchanged:true}
      return displayBoard(g,await api('board?id='+m.id+'&since='+version),lang)
    },
    messages:()=>room.messages.map(({id,name,body})=>({id,name,text:body})),
    chat:body=>send('chat',{body},true),
    turn:async(command,data)=>{
      if(room.match?.id!==m.id)throw Error('stale')
      try{return displayBoard(g,await api('room',{code:room.code,op:'turn',match:m.id,command,data}),lang)}
      catch(e){throw Error(errorText(e.message))}
      finally{if(command!=='dirty')refresh()}
    },
    open:(name,s='')=>name==='invite'?openInvite():name==='chat'?showChat(s):showMenu()
  })
}
const soundControl=()=>tool('sound',audible()?t('关闭房间音效','Mute room sounds'):t('开启房间音效','Enable room sounds'),audible()?'speaker':'silent')
function compactBar(r){
  const last=r.messages.at(-1)
  const unread=last&&last.id!==lastRead&&!last.mine
  return `<div class="play-bar"><button class="mini-brand" data-action="menu"><img src="/games/assets/mark.svg" alt="${t('房间','Room')}"><b>${title(r.game)}</b></button>
    <button class="room-code" type="button" data-action="invite">${r.code} ${icon('copy')}</button>
    <div class="play-tools">
      ${!unfinished()?btn('menu',owner()?t('下一局','Next match'):t('战绩','Results'),'cup','green small'):''}
      ${btn('language',t('EN','中文'),'','bare small')}
      ${tool('chat',t('聊天','Chat'),'chat','',unread?'new-chat':'')}
      ${btn('menu',t('房间','Room'),'menu','small')}
    </div></div>`
}
const bodyShell=()=>`<div class="wrap room-shell">
  <div id="rh"></div><div class="room-body">
  <div id="room-main"></div>
  <aside class="side card-surface">
    <div class="line"><h3>${t('在房间里','In the room')} <span id="people-count" class="count"></span></h3>${tool('members',t('管理成员','Manage people'),'people')}</div>
    <div class="people-list" id="people"></div>
    <div id="claim"></div>
    <div class="line chat-title"><h3>${t('桌边聊','Table talk')}</h3>${tool('chat',t('完整聊天','Open chat'),'chat')}</div>
    ${chatArea()}
  </aside></div></div>`
function paint(next,force=false){
  displayRoster(next.game,next.members.filter(p=>p.seat),lang)
  displayRoster(next.game,next.match?.watch.rows,lang)
  displayRoster(next.game,next.match?.results,lang)
  const prev=room
  room=next
  const match=room.match,participant=match?.participant
  const key=participant?'player-'+match.id:match?'spectator-'+match.id:'lobby'
  const changed=mode!==key
  const isSwitch=lastGame&&room.game!==lastGame
  if(changed||room.game!==lastGame||prev.host!==room.host||prev.match?.status!==match?.status){
    if(!panel.open||panel.dataset.kind!=='chat'||!mode)close()
  }
  if(!mode)lastRead=next.messages.at(-1)?.id
  if(panel.open&&panel.dataset.kind==='chat')lastRead=next.messages.at(-1)?.id
  if(mode&&room.game!==lastGame)chime(room.game)
  if(changed){
    unmount()
    document.body.classList.toggle('playing',!!participant)
    view.innerHTML=participant?'<div id="board-holder"></div>':bodyShell()
    if(participant)play(match,room.game)
  }
  if(participant){
    document.title=title(room.game)+' · '+room.code
    change($('#top'),compactBar(room))
  }else{
    if(changed||force||prev.title!==room.title||isSwitch||lastGame!==room.game){
      bar(roomTitle(room),soundControl()+tool('chat',t('房间聊天','Room chat'),'chat'))
      rendered.delete($('#top'))
    }
    change($('#rh'),roomHeading(room))
    const main=$('#room-main')
    const old=main.querySelector('.scene')
    const scene=match?`<section class="card-surface audience">
         <div class="line"><h2>${title(room.game)}</h2><span class="watch-tag">${icon('eye')} ${t('观战','Watching')}</span></div>
         ${unfinished()?`<div class="watch-hint"><p>${me().mode==='queued'?t('已排队，下一局有空位时自动入座。','Queued. You’ll take an open seat next game.'):t('本局阵容已固定。可以看完再加入。','The lineup is locked for this match.')}</p>${queueBtn(room)}</div>`:''}
         ${!unfinished()?results(room):spectate(room.game,match.watch)}
         <div class="actions">${btn('menu',!unfinished()&&owner()?t('准备下一局','Set up next game'):t('房间菜单','Room menu'),'menu',!unfinished()&&owner()?'green':'')}</div>
       </section>`:waiting(room)
    change(main,scene)
    if(isSwitch&&old&&main.querySelector('.scene')&&!match){
      old.classList.add('fade-out');old.inert=true
      const backdrop=main.querySelector('.scene')
      backdrop.append(old)
      setTimeout(()=>old.remove(),800)
    }
    $('#people-count').textContent=humans(room).length+' / '+room.capacity
    change($('#people'),peopleList(room))
    change($('#claim'),holder(room).away&&!owner()?btn('claim',t('接任房主','Take over as host'),'crown','small'):'')
  }
  if(panel.open&&panel.dataset.kind==='members')change($('#all-members'),peopleList(room,true))
  chatFill()
  mode=key;lastGame=room.game
}
export function openRoom(initial){
  room=initial
  paint(initial)
  schedule()
  // WebKit fires visibilitychange while discarding a document. A new request
  // there is immediately cancelled. Re-sync only when the page comes back.
  document.addEventListener('visibilitychange',()=>document.hidden?schedule():refresh(true))
  window.addEventListener('pagehide',()=>{
    suspended=true
    requestNo++
    clearTimeout(refreshTimer)
  })
  window.addEventListener('pageshow',event=>{
    if(!event.persisted)return
    suspended=false
    refresh(true)
  })
  window.addEventListener('online',()=>refresh(true))
}
