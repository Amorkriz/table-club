import {person,t,api,actions,forms,show,close,confirmBox,toast,icon,btn,submit,pawn,save,escape as esc,href} from './common.js'

export function accountActions(){
  const saved=person.saved
  show('account',t('账号与隐私','Account and privacy'),`<div class="account">
    <p>${saved?t('已绑定通行密钥。在支持该密钥的设备上可以重新登录。','A passkey is linked. Use it to sign back in on a supported device.'):
      t('当前使用访客身份。清除网站数据或会话过期后，可能无法找回这些记录。绑定通行密钥可保留这个身份。','This guest profile may be lost if site data is cleared or your session expires. Save it with a passkey.')}</p>
    ${btn('register',saved?t('添加通行密钥','Add a passkey'):t('保存这个身份','Save this profile'),'key','green fill')}
    ${saved?btn('logoutPrompt',t('退出登录','Sign out'),'exit','fill'):btn('loginPrompt',t('用已有通行密钥登录','Sign in with a passkey'),'join','fill')}
    <p>${t('只有你能从个人页查看自己的对局和回放。公开上榜后，其他玩家可看到你的昵称、棋子、场次和胜率。','Only you can access your history and replays from your profile. Opting in to rankings shares your name, piece, game count and win rate.')}</p>
    ${btn('profile',t('编辑资料和排行榜偏好','Edit profile and rankings'),'edit','bare')}</div>`)
}
export function edit(){
  show('profile',t('我的资料','Edit profile'),`<form data-form="profile">
    <label class="field">${t('昵称','Name')}<input name="name" maxlength="12" required value="${esc(person.name)}"></label>
    <fieldset class="colors"><legend>${t('我的棋子','My piece')}</legend>
    ${Array.from({length:12},(_,i)=>`<label><input type="radio" name="avatar" value="${i}" ${person.avatar===i?'checked':''} aria-label="${t('棋子 ','Piece ')}${i+1}">${pawn(i)}</label>`).join('')}</fieldset>
    <label class="tick"><input type="checkbox" name="public" ${person.public_scores?'checked':''}>${t('允许我出现在排行榜上','Include me in rankings')}</label>
    <p class="muted">${t('开启后，昵称、棋子和胜场统计对其他玩家可见。关闭即可撤下。','Share your name, piece and win statistics. Turn this off to leave the rankings.')}</p>
    ${submit(t('保存','Save'),'check')}</form>`)
}
const bytes=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
const base64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('/','_').replaceAll('+','-').replace(/=+$/,'')
function parse(input,register){
  const fromJson=register?'parseCreationOptionsFromJSON':'parseRequestOptionsFromJSON'
  if(PublicKeyCredential[fromJson])return PublicKeyCredential[fromJson](input)
  const obj={...input,challenge:bytes(input.challenge)}
  if(obj.user)obj.user={...obj.user,id:bytes(obj.user.id)}
  for(const k of ['excludeCredentials','allowCredentials'])if(obj[k])obj[k]=obj[k].map(c=>({...c,id:bytes(c.id)}))
  return obj
}
function serialize(credential){
  if(credential.toJSON)return credential.toJSON()
  const response={}
  for(const k of ['clientDataJSON','attestationObject','authenticatorData','signature','userHandle']){
    if(credential.response[k])response[k]=base64(credential.response[k])
  }
  if(credential.response.getTransports)response.transports=credential.response.getTransports()
  return {type:credential.type,id:credential.id,rawId:base64(credential.rawId),response,clientExtensionResults:credential.getClientExtensionResults()}
}
async function passkey(register){
  if(!window.PublicKeyCredential||!navigator.credentials||!window.isSecureContext)throw Error('key')
  const opts=await api('key/start',{register})
  const publicKey=parse(opts,register)
  let cred
  try{cred=await navigator.credentials[register?'create':'get']({publicKey})}
  catch(e){throw Error(['NotAllowedError','AbortError'].includes(e.name)?'cancelled':'verify')}
  if(!cred)throw Error('cancelled')
  await api('key/finish',{response:serialize(cred)})
  if(!register)save('room','')
  location.replace(href('me'))
}
Object.assign(actions,{
  account:accountActions,profile:edit,register:()=>passkey(true),login:()=>passkey(false),
  loginPrompt:()=>confirmBox(t('切换身份？','Switch profiles?'),t('当前访客的记录不会合并到另一个账号。要保留这些记录，请先保存当前身份。','Guest records won’t be merged with another account. Save this profile first if you want to keep its records.'),'login',t('继续登录','Sign in')),
  logoutPrompt:()=>confirmBox(t('退出登录？','Sign out?'),t('退出后需用通行密钥才能找回这个身份。','You’ll need your passkey to sign back in.'),'logout',t('退出登录','Sign out')),
  logout:async()=>{await api('logout',{});save('room','');location.replace('/games/')}
})
forms.profile=async data=>{
  await api('profile',{name:data.name,avatar:Number(data.avatar),public_scores:!!data.public})
  location.reload()
}
