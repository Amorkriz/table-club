import {lang,t,title,escape,btn} from './common.js'

export function unmount(){
  const prev=window.tableClubHost
  if(prev)prev.dispose()
  delete window.tableClubHost
}
export function mount(parent,game,props){
  unmount()
  const board=document.createElement('iframe')
  board.title=title(game)
  board.className='inside'
  board.setAttribute('allow','fullscreen')
  board.setAttribute('referrerpolicy','no-referrer')
  const warn=document.createElement('div')
  warn.className='frame-warn'
  warn.hidden=true
  const fail=()=>{
    if(window.tableClubHost!==host)return
    warn.hidden=false
    warn.innerHTML=`<b>${t('牌桌暂时无法加载。','The table could not be loaded.')}</b>${btn('reload',t('重新连接','Reconnect'),'swap','green')}`
  }
  let timeout=setTimeout(fail,18000)
  const host={...props,failed:fail,ready(){
    clearTimeout(timeout);warn.hidden=true;props.onReady?.()
  },dispose(){clearTimeout(timeout);board.remove()}}
  window.tableClubHost=Object.freeze(host)
  board.src='/club-play/'+game+'/?lang='+lang
  parent.replaceChildren(board,warn)
}
