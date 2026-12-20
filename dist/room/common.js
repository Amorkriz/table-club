export const $=s=>document.querySelector(s)
export const view=$('#view'),panel=$('#panel')
export const query=new URLSearchParams(location.search)
export const route=location.pathname.split('/')[2]||'new'
export const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export function read(k,d=null){try{return JSON.parse(localStorage.getItem('tableclub.v1.'+k))??d}catch{return d}}
export function save(k,v){try{localStorage.setItem('tableclub.v1.'+k,JSON.stringify(v))}catch{}}
export const lang=[query.get('lang'),read('language')].find(v=>['zh','en'].includes(v))||(/^en\b/i.test(navigator.language)?'en':'zh')
export const en=lang==='en',t=(zh,english)=>en?english:zh,tr=a=>a[Number(en)]
document.documentElement.lang=t('zh-CN','en')
save('language',lang)
export const library=window.clubCatalog.library
export const find=id=>library.find(g=>g.id===id)
export const title=id=>find(id)?tr(find(id).title):t('还没选游戏','No game yet')
export const box=g=>window.clubBox(g,en,'/games/assets/')
export const cover=id=>find(id)?`<img class="thumb" src="/games/assets/${find(id).image}" alt="">`:'<img class="thumb blank" src="/games/assets/mark.svg" alt="">'
export const brand=t('凑一桌','Table Club')
export const person={}
export const rosterName=p=>escape(p.name)+(p.bot&&!p.took_over?'<span class="bot-mark">AI</span>':'')
export const home='/games/?lang='+lang
export const href=key=>'/room/'+key+'?lang='+lang
export const date=x=>new Date(x).toLocaleDateString(t('zh-CN','en-GB'),{month:'short',day:'numeric',year:'numeric'})
export const icons={
  back:'M20 12H4m7-7-7 7 7 7',right:'M9 6l6 6-6 6',close:'M6 6l12 12M6 18 18 6',down:'M6 9l6 6 6-6',
  add:'M12 5v14M5 12h14',copy:'M8 8h12v13H8zM4 16H3V3h12v1',
  join:'M10 4h10v16H10M3 12h12l-4-4m4 4-4 4',
  check:'M4 12l5 5L20 6',exit:'M12 4H4v16h8m-2-8h11l-4-4m4 4-4 4',
  play:'M6 4v16l13-8Z',pause:'M8 5v14m8-14v14',eye:'M2 12q10-15 20 0-10 15-20 0Zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  people:'M5 8a3.5 3.5 0 1 1 7 0 3.5 3.5 0 1 1-7 0M2 20q0-6 6.5-6T15 20M16 5a3 3 0 0 1 0 6m1 3q5 1 5 6',
  person:'M8 8a4 4 0 1 1 8 0 4 4 0 1 1-8 0M4 21a8 7 0 0 1 16 0',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  cup:'M6 4h12v6a6 6 0 0 1-12 0ZM6 6H2q0 6 5 7M18 6h4q0 6-5 7M12 16v4M8 21h8',
  chat:'M3 4h18v13H9l-6 4V4ZM7 9h10m-10 4h6',crown:'M3 7l5 4 4-7 4 7 5-4-2 10H5ZM6 20h12',
  speaker:'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8m3-11q7 7 0 14',silent:'M3 9h4l5-4v14l-5-4H3ZM16 10l5 5m-5 0 5-5',
  swap:'M4 8h16l-4-4m4 12H4l4 4',tune:'M3 7h3m5 0h10M3 17h10m5 0h3M6 7a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0m7 10a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0',
  pawn:'M9 10a4 4 0 1 1 6 0l1 2h-1q0 5 4 7v2H5v-2q4-2 4-7H8Z',
  dice:'M4 3h16q1 0 1 1v16q0 1-1 1H4q-1 0-1-1V4q0-1 1-1Zm4 5h.3m3.5 4h.3m3.5 4h.3',
  send:'M2 4l20 8-20 8 3-8Zm3 8h10',edit:'M4 15 16 3l5 5L9 20l-6 1ZM13 6l5 5',
  stop:'M5 5h14v14H5Z',time:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0m10-6v6l4 2',
  star:'m12 2 3 6.5 7 1-5 5 1.4 7-6.4-3.4L5.6 21.5 7 14.5 2 9.5l7-1Z',
  menu:'M4 6h16M4 12h16M4 18h16',key:'M10 14a5 5 0 1 1 0-5l11 0v5h-3v2h-3v-2Z'
}
export const icon=k=>k?`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`:''
export const btn=(action,label,symbol='',cls='',value='',disabled=false)=>`<button type="button" data-action="${action}" data-value="${escape(value)}" class="btn ${cls}" ${disabled?'disabled':''}>${icon(symbol)}<span>${label}</span></button>`
export const tool=(action,label,symbol,value='',cls='')=>`<button type="button" data-action="${action}" data-value="${escape(value)}" class="tool ${cls}" aria-label="${escape(label)}" title="${escape(label)}">${icon(symbol)}</button>`
export const submit=(label,symbol='right',cls='fill')=>`<button type="submit" class="btn green ${cls}">${icon(symbol)}${label}</button>`
export const link=(url,label,symbol='',cls='')=>`<a class="btn ${cls}" href="${escape(url)}">${icon(symbol)}<span>${label}</span></a>`
const colors=['#ba543d','#127968','#e2a13f','#5778a8','#b97178','#75589d','#55904f','#cd7240','#527e87','#a96735','#51604d','#a94064']
export const pawn=(i=0,cls='')=>`<span class="pawn ${cls}" style="--piece:${colors[i]||colors[0]}" aria-hidden="true"><i></i><b></b></span>`
export const option=(key,val,current)=>`<option value="${escape(key)}" ${String(key)===String(current)?'selected':''}>${escape(val)}</option>`
export const opts=(pairs,current)=>pairs.map(([key,v])=>option(key,v,current)).join('')
export function bar(section='',actions=''){
  document.title=(section?section+' · ':'')+brand
  $('#top').innerHTML=`<div class="bar wrap"><a class="brand" href="${home}"><img src="/games/assets/mark.svg" alt=""><span><b>${brand}</b><small>${t('TABLE CLUB','凑 一 桌')}</small></span></a>
    <div class="bar-links">${actions}${btn('language',t('EN','中文'),'','bare language')}<a href="${href('me')}" aria-label="${t('我的记录','My profile')}" class="user-link">${pawn(person.avatar)}<span>${escape(person.name)}</span></a></div></div>`
}
export const errorText=k=>({
  firstSeat:t('先手座位还空着，请补齐电脑或重新指定先手。','Fill the starting seat or choose another first player.'),
  session:t('登录已过期，请刷新页面。','Session expired. Reload this page.'),name:t('昵称需包含文字或数字，最长 12 个字。','Use a name with letters or numbers, up to 12 characters.'),
  title:t('房间名最长 32 个字。','Room names can be up to 32 characters.'),password:t('密码需为 4 至 48 位。','Use a password of 4–48 characters.'),
  locked:t('房间密码不正确。','Incorrect room password.'),full:t('房间已经满了。','The room is full.'),watch:t('你正在观战。','You’re watching.'),
  stale:t('牌桌已有变化，请再试一次。','The table changed. Try again.'),game:t('游戏暂未开放。','This game is unavailable.'),member:t('请先加入房间。','Join the room first.'),
  missing:t('找不到这间房或这条记录。','This room or record isn’t available.'),host:t('只有房主能操作。','Only the host can do that.'),
  occupied:t('座位已被占用，请选择空位。','That seat is taken. Choose another one.'),active:t('本局进行中，结束后可调整。','A match is in progress. Wait until it ends.'),
  count:t('当前人数不能开局。','This number of players is not supported.'),absent:t('成员的在线状态已改变。','Someone’s connection status changed.'),
  message:t('请发送 1 至 180 个字。','Use 1–180 characters.'),rate:t('操作太频繁，请稍后再试。','Please wait a moment and try again.'),
  many:t('同时最多拥有 10 个房间，请先退出旧房间。','You can host up to 10 rooms at once. Leave an older room first.'),
  verify:t('没有验证成功，请重试。','Could not verify the passkey. Try again.'),invalid:t('请核对输入。','Check the details and try again.'),
  key:t('当前浏览器不支持通行密钥，请升级浏览器再试。','This browser doesn’t support passkeys. Update your browser first.'),
  cancelled:t('已取消验证。','Verification cancelled.'),network:t('网络暂时中断，请重试。','Connection lost. Please try again.')
})[k]||t('暂时无法完成，请稍后重试。','Unavailable right now. Try again shortly.')
export async function api(name,body=null){
  let res,result
  try{
    res=await fetch('/club-api/'+name,{method:body?'POST':'GET',cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12500),
      ...(body?{body:JSON.stringify(body),headers:{'Content-Type':'application/json'}}:{})})
    result=await res.json()
  }catch{throw Error('network')}
  if(!res.ok)throw Object.assign(Error(result.error),{status:res.status})
  return result
}
let toastTimer
export function toast(txt){
  const el=$('#snack')
  clearTimeout(toastTimer)
  if(panel.open)panel.append(el)
  else document.body.append(el)
  el.textContent=txt;el.classList.add('on')
  toastTimer=setTimeout(()=>el.classList.remove('on'),3400)
}
function saveToast(){
  const msg=$('#snack')
  if(msg&&panel.contains(msg))document.body.append(msg)
}
panel.addEventListener('close',saveToast)
panel.addEventListener('click',e=>{
  if(e.target!==panel)return
  const r=panel.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
})
export function close(){saveToast();panel.close();panel.dataset.kind=''}
export function show(kind,heading,body,cls=''){
  saveToast()
  panel.dataset.kind=kind;panel.className=cls
  panel.innerHTML=`${tool('close',t('关闭','Close'),'close','','x')}<h2 id="dialog-title">${heading}</h2>${body}`
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
}
export function confirmBox(heading,detail,action,label,value='',warning=false){
  show('confirm',heading,`<p>${detail}</p><div class="actions">${btn('close',t('取消','Cancel'))}${btn(action,label,'',warning?'danger':'green',value)}</div>`)
}
export const actions={close,language:()=>{
  const u=new URL(location.href)
  save('language',t('en','zh'))
  if(u.searchParams.has('lang'))u.searchParams.set('lang',t('en','zh'))
  location.replace(u.href)
}}
export const forms={}
async function execute(f,el){
  if(!f||el.dataset.busy)return
  el.dataset.busy='1';el.setAttribute('aria-busy','true')
  try{await f(el.dataset.value,el)}
  catch(e){toast(errorText(e.message))}
  finally{delete el.dataset.busy;el.removeAttribute('aria-busy')}
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-action]')
  if(el&&!el.disabled)execute(actions[el.dataset.action],el)
})
document.addEventListener('submit',e=>{
  e.preventDefault()
  const form=e.target, fn=forms[form.dataset.form]
  if(fn)execute(()=>fn(Object.fromEntries(new FormData(form)),form),form)
})
