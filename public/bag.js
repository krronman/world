export const state=JSON.parse(localStorage.getItem('world-v1'))??{
  seed:Math.floor(Math.random()*100000), edits:{}, drops:[], selected:0,
  slots:Array.from({length:40},(_,i)=>i<3?{id:i+1,count:12}:null)
}
export function save(){
  try{localStorage.setItem('world-v1',JSON.stringify(state))}
  catch{document.querySelector('header').textContent='저장 공간 부족'}
}
export const menu=document.querySelector('main')
const slots=state.slots
let from=null
export function add(id){
  let index=slots.findIndex(s=>s?.id===id&&s.count<64)
  if(index<0) index=slots.indexOf(null)
  if(index<0) return false
  slots[index]??={id,count:0}
  slots[index].count++
  draw()
  return true
}
export const blocks=[null,...[
 ['잔디',0x80b951,.55],['흙',0xa57450,.45],['돌',0x92949c,1.4],
 ['나무',0x795033,.95],['잎',0x3c903f,.23],['모래',0xe4c88a,.4],['기반암',0x393947,Infinity]
].map(([name,color,hardness],i)=>{
  const texture=document.createElement('canvas')
  texture.width=texture.height=16
  const ctx=texture.getContext('2d')
  for(let y=0;y<16;y++) for(let x=0;x<16;x++){
    const shade=Math.random()*.36+.8+(i===3?Math.cos(x*3)*.18:0)
    ctx.fillStyle='rgb('+[16,8,0].map(n=>((color>>n)&255)*shade).join(',')+')'
    ctx.fillRect(x,y,1,1)
  }
  return {id:i+1,name,texture,icon:texture.toDataURL(),hardness,solid:true,breakable:i!==6,placeable:i!==6}
})]
export function draw(){
  document.querySelectorAll('section').forEach(el=>el.replaceChildren())
  slots.forEach((stack,i)=>{
    const btn=document.createElement('button')
    if(i===state.selected) btn.className='active'
    if(i===from) btn.classList.add('pick')
    if(i<10) btn.innerHTML='<small>'+(i+1)%10+'</small>'
    if(stack){
      btn.title=blocks[stack.id].name
      btn.innerHTML+='<img src="'+blocks[stack.id].icon+'"><b>'+stack.count+'</b>'
    }
    btn.onclick=()=>{
      if(menu.hidden) return
      if(from===null) from=stack?i:null
      else{
        const source=slots[from]
        if(i!==from&&stack?.id===source.id){
          const amount=Math.min(64-stack.count,source.count)
          stack.count+=amount
          source.count-=amount
          if(!source.count) slots[from]=null
        }else [slots[from],slots[i]]=[stack,source]
        from=null
      }
      draw()
    }
    document.querySelector(i<10?'footer section':'main section').append(btn)
  })
  save()
}
export function toggle(){
  menu.hidden=!menu.hidden
  from=null
  draw()
}
