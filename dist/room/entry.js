import {turnFields,connectTurns} from './turn-options.js'
import {defaultLevelField} from './splendor-options.js'
import {view,$,t,tr,query,lang,escape,person,library,find,title,box,api,forms,actions,bar,btn,link,icon,pawn,submit,home,href,save,toast,opts} from './common.js'

export const codePattern=/^T[A-HJ-NP-Z2-9]{7}$/
export function nameField(){
  return `<label class="field"><span>${t('你的昵称','Your name')}</span><div class="with-piece">${pawn(person.avatar)}<input name="name" value="${escape(person.name)}" maxlength="12" required autocomplete="nickname"></div></label>`
}
export async function updateName(name){
  if(name.trim()!==person.name)Object.assign(person,(await api('profile',{...person,name})).user)
}
export function titleField(value=''){
  return `<label class="field">${t('房间名','Room name')}<input name="title" maxlength="32" value="${escape(value)}" placeholder="${t('例如，周五游戏夜','Friday game night')}"></label>`
}
export function passwordField(required=false,label=t('房间密码','Room password')){
  return `<label class="field">${label}<input name="password" type="password" autocomplete="${required?'current-password':'new-password'}" minlength="4" maxlength="48" ${required?'required':''} placeholder="${required?t('向房主获取密码','Ask your host for the password'):t('留空即可免密进入','Leave blank for an open room')}"></label>`
}
function invitation(g,caption,heading,details,content){
  bar(heading)
  view.innerHTML=`<div class="entry-shell"><div class="ticket">
    <div class="ticket-art ${g?'themed':''}" ${g?`style="--tone:${g.color};--photo:url('/games/assets/${g.image}')"`:''}>
      <div class="ticket-deck">${g?box(g):library.map(box).join('')}</div>
      <div class="ticket-copy"><span class="eyebrow">${caption}</span><h2>${g?tr(g.title):t('一起玩。','Pull up a chair.')}</h2>
        <p>${g?tr(g.hook):t('来几个人，玩什么，都可以进房再定。','Invite your friends. Pick a game when you’re ready.')}</p></div>
    </div>
    <section class="ticket-body"><h1>${heading}</h1><p class="muted">${details}</p>${content}</section>
  </div>${link(home,t('回到桌游馆','Back to the games'),'back','bare')}</div>`
}
export function entry(joining,available){
  const game=find(query.get('game'))
  const heading=joining?t('加入房间','Join a room'):t('创建房间','Create a room')
  const sub=joining?t('输入房间码，或粘贴好友发来的邀请链接。','Enter the room code or paste a friend’s invitation link.'):
    game?t('已为你选好游戏。进房后设置座位和规则。','Game selected. Set up seats and rules inside.'):
    t('开好房就能发邀请，随时可以选游戏。','Get one invite link now. Choose a game at any time.')
  const legacy=`<details id="legacy"><summary>${t('使用原游戏的房间码','Have an older game code?')}</summary>
    <form data-form="legacy"><label class="field">${t('原游戏','Game')}<select name="game">${opts(library.map(g=>[g.id,tr(g.title)]),game?.id)}</select></label>
    <label class="field">${t('原房间码','Original code')}<input name="code" maxlength="8" autocapitalize="characters" spellcheck="false" required></label>
    ${submit(t('加入原房间','Open original room'),'join')}</form></details>`
  const form=joining?`<form data-form="join">
    <label class="field">${t('房间码或邀请链接','Code or invite link')}<input name="code" autocomplete="off" placeholder="T7GQ4XK2" maxlength="300" required autocapitalize="characters" spellcheck="false"></label>
    ${submit(t('查找房间','Find room'),'join')}</form>${legacy}`:`<form data-form="create">${nameField()}
      ${game?.id==='rummy'?turnFields(t,{},true):''}
      ${game?.id==='splendor'?defaultLevelField(t):''}
      <details><summary>${icon('tune')}${t('房间名和密码','Room name and password')}<small>${t('选填','Optional')}</small></summary>
      ${titleField()}${passwordField()}</details>${submit(t('开房，邀请朋友','Create room'),'add')}</form>`
  const target=href(joining?'new':'join')+(game?'&game='+game.id:'')
  invitation(game,game?tr(game.type):'TABLE CLUB',heading,sub,form+`<div class="center-links">${link(target,joining?t('我要开房','Host a room'):t('有房间码？加入房间','Have a code? Join a room'),'','bare')}
    ${game&&!joining?link('/'+game.slug+'/?legacy=1&lang='+lang,t('原版联机','Classic lobby'),'','bare'):''}</div>`)
  if(!joining&&game?.id==='rummy')connectTurns($('[data-form=create]'),t)
  forms.create=async({name,title,password,turnSeconds,hints,difficulty})=>{
    if(game&&!available.includes(game.id))throw Error('game')
    await updateName(name)
    const seats=Number(query.get('seats'))
    const result=await api('create',{game:game?.id,title,password,
      ...(game?.id==='rummy'?{settings:{turnSeconds:Number(turnSeconds),hints:hints==='on'}}:{}),
      ...(game?.id==='splendor'?{settings:{difficulty},seats:game.players.includes(seats)?seats:undefined}:{})})
    save('room',result.code)
    location.replace('/room/'+result.code)
  }
  forms.join=({code})=>{
    let c=code.trim()
    try{
      const u=new URL(c)
      if(u.origin!==location.origin||!u.pathname.startsWith('/room/'))throw Error()
      c=u.pathname.split('/')[2]
    }catch{}
    c=c.toUpperCase()
    if(codePattern.test(c)){
      location.assign('/room/'+c)
      return
    }
    const old=$('#legacy')
    old.open=true
    old.querySelector('input').value=c.slice(0,8)
    toast(t('新房间码为 T 开头的 8 位字符。旧码请选择原游戏。','New codes start with T and have 8 characters. Select the original game for older codes.'))
  }
  forms.legacy=({code,game})=>{
    const dest=window.clubCatalog.link(find(game),code,lang)
    if(!dest)return toast(t('请核对游戏和原房间码。','Check the game and original code.'))
    const u=new URL(dest);u.searchParams.set('legacy','1')
    location.assign(u.pathname+u.search+u.hash)
  }
}
export function preview(info,onJoin){
  const g=find(info.game)
  invitation(g,t('好友邀请','INVITATION'),t('加入房间','Join the room'),`${info.locked?icon('lock'):''} ${info.code} · ${info.locked?t('需要密码','Password required'):t('进房后可选择入座或观战','Take a seat or watch once inside')}`,
    `<form data-form="enter">${nameField()}${info.locked?passwordField(true):''}${submit(t('进入房间','Enter room'),'join')}</form>`)
  forms.enter=async({name,password})=>{
    await updateName(name)
    await onJoin(password)
  }
}
