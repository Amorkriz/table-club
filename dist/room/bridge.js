/* Loaded only by a board hosted under /club-play/. Native solo and legacy
   games have their own transports. No player tokens live in the board URL. */
(() => {
  'use strict'
  if(parent===window||!parent.tableClubHost){location.replace('/games/');return}
  const host=parent.tableClubHost
  const id=location.pathname.split('/')[2]
  const replay=host.replay
  document.documentElement.dataset.clubBoard=id
  if(replay)document.documentElement.dataset.replay='true'
  const current=()=>host===parent.tableClubHost
  const menu=()=>current()&&host.open('menu')
  const decorate=view=>{
    if(id==='ninja'&&!view.unchanged&&!replay)view.chat=host.messages()
    return view
  }
  async function state(version=0) {
    if(!current())throw Error('Closed')
    if(replay)return version?{unchanged:true,version}:structuredClone(host.step)
    const b=await host.board(version)
    return decorate(structuredClone(b))
  }
  async function mount(render){
    try{
      await render(await state())
      if(replay)host.subscribe(next=>render(structuredClone(next)))
      host.ready()
    }
    catch(e){if(current())host.failed(e.message)}
  }
  async function request(op,data={},signal) {
    if(!current())throw Error('Closed')
    if(op==='state')return state(data.version)
    if(op.startsWith('room?')){
      await new Promise(resolve=>setTimeout(resolve,850))
      signal?.throwIfAborted()
      const next=await state(Number(new URLSearchParams(op.split('?')[1]).get('since')))
      return {room:next.unchanged?null:next}
    }
    if(replay)throw Error('Read only')
    if(op==='chat'){
      await host.chat(data.text)
      return state()
    }
    if(!['act','play','dirty','action'].includes(op)){
      menu()
      return state()
    }
    const {code,token,...payload}=data
    const next=decorate(structuredClone(await host.turn(op,payload)))
    return id==='incan'?{room:next}:next
  }
  async function tide(op,data,previous){
    try{
      let next=op==='sync'?await state(previous?.rev):await request(op,data)
      if(next.unchanged)next=null
      if(!previous)host.ready()
      return {ok:true,json:async()=>({state:next})}
    }catch(e){
      if(!previous)host.failed(e.message)
      // Sync errors retry on the regular clock. A 409 would cause the
      // native client to request a closed board again every 50 ms.
      return {ok:false,status:op==='sync'?503:409,json:async()=>({error:e.message})}
    }
  }
  // Room-level controls always refer to the shared URL and current host.
  document.addEventListener('click',event=>{
    const d=event.target.closest('[data-cmd],[data-do],[data-act],[data-tab]')?.dataset
    if(!d)return
    const key=(d.cmd||d.do||d.act||'').split(':')[0]
    let action
    if(['invite','share','copy'].includes(key))action='invite'
    if(['leave','exit','confirmLeave','restart','again','home','room','onlineStart','manage','trust'].includes(key)
       ||id==='incan'&&key==='reset')action='menu'
    if(id==='ninja'&&d.tab==='chat')action='chat'
    if(action){event.preventDefault();event.stopImmediatePropagation();if(current()&&!replay)host.open(action)}
  },true)
  if(id==='tide')document.addEventListener('submit',e=>{
    if(e.target.id==='chat'){
      e.preventDefault();e.stopImmediatePropagation()
      const field=document.getElementById('message')
      if(current()&&!replay)host.open('chat',field.value)
      field.value=''
    }
  },true)
  if(replay){
    for(const name of ['click','keydown','pointerdown','dragstart','submit','contextmenu'])addEventListener(name,e=>{
      e.stopImmediatePropagation()
      if(name!=='pointerdown')e.preventDefault()
    },true)
  }
  Object.defineProperty(window,'ClubTable',{value:Object.freeze({replay,mount,request,tide,menu})})
})()
