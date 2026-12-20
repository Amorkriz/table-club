import {view,route,query,lang,t,href,home,link,person,api,errorText,bar,read,save} from './common.js'
import {entry,preview,codePattern} from './entry.js'

async function start(){
  // A replay link works in a fresh browser without creating a guest profile.
  if(route==='replay'&&query.get('id')){
    const data=await api('shared-replay?id='+encodeURIComponent(query.get('id')))
    if(data.shared&&!(data.participant&&query.get('view')==='me')){
      return (await import('./gem-replay.js')).openGemReplay(data)
    }
  }
  let name
  try{name=sessionStorage.getItem('tableclub.draft');sessionStorage.removeItem('tableclub.draft')}catch{}
  const draft=name&&/^[^<>\p{Cc}\p{Cf}\p{Cs}]{1,12}$/u.test(name)&&/[\p{L}\p{N}]/u.test(name)?name:undefined
  const {user,available}=await api('session',{name:draft,lang})
  Object.assign(person,user)
  if(route==='new'||route==='join')return entry(route==='join',available)
  if(['me','scores','past','replay','honors','friends'].includes(route)){
    return (await import('./journal.js')).journal(route)
  }
  const code=route.toUpperCase()
  if(!codePattern.test(code))throw Error('missing')
  const next=async()=>{
    const current=await api('room?code='+code)
    if(current.preview){
      if(read('room')===code)save('room','')
      return preview(current,async password=>{
        await api('room',{op:'join',code,password})
        await next()
      })
    }
    save('room',code)
    ;(await import('./table.js')).openRoom(current)
  }
  await next()
}
start().catch(e=>{
  if(e.message==='missing'&&read('room')===route)save('room','')
  bar()
  view.innerHTML=`<div class="center error-state"><img width="52" src="/games/assets/mark.svg" alt=""><h2>${errorText(e.message)}</h2>
    <div class="actions">${link(home,t('桌游馆','Game library'),'back')}${e.message==='missing'?link(href('join'),t('加入房间','Join a room'),'join','green'):link(location.href,t('重试','Retry'),'swap','green')}</div></div>`
  console.warn(e.message)
})
