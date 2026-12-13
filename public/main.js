import * as T from './three.module.js'
import {land,materials,stream,at,edit} from './terrain.js'
import {p,keys,move,overlaps} from './player.js'
import {state,menu,draw,add,toggle,save,blocks} from './bag.js'
const renderer=new T.WebGLRenderer({antialias:true})
const canvas=renderer.domElement
document.body.append(canvas)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene()
scene.background=new T.Color(0x98d6ff)
scene.fog=new T.Fog(0x98d6ff,24,49)
const camera=new T.PerspectiveCamera(73,1,.04,100)
camera.rotation.set(-.23,0,0,'YXZ')
function resize(){
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
onresize=resize
resize()
const sun=new T.DirectionalLight(0xffefca,2.1)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,far:90})
sun.shadow.mapSize.set(1024,1024)
sun.shadow.normalBias=.035
scene.add(land,sun,sun.target,new T.HemisphereLight(0xe6f6ff,0xcab8a2,1.65))
const cube=new T.BoxGeometry()
const outline=new T.LineSegments(new T.EdgesGeometry(cube),new T.LineBasicMaterial({color:0x182623}))
outline.scale.setScalar(1.005)
scene.add(outline)
const cracks=document.createElement('canvas')
cracks.width=cracks.height=32
const ctx=cracks.getContext('2d')
const damage=new T.Mesh(cube,new T.MeshBasicMaterial({map:new T.CanvasTexture(cracks),transparent:true}))
damage.scale.setScalar(1.003)
scene.add(damage)
const bar=document.querySelector('progress')
const intro=document.querySelector('aside')
const drops=new T.Group()
scene.add(drops)
function spawn(item){
  const mesh=new T.Mesh(cube,materials[item.id-1])
  mesh.position.fromArray(item.pos)
  mesh.scale.setScalar(.32)
  drops.add(mesh)
}
state.drops.forEach(spawn)
function collect(mesh){
  const i=drops.children.indexOf(mesh)
  if(i<0||!add(state.drops[i].id)) return
  drops.remove(mesh)
  state.drops.splice(i,1)
  save()
}
let holding=false,target='',progress=0
function reset(){
  target=''
  progress=0
  damage.visible=false
  bar.hidden=true
}
const playing=()=>document.pointerLockElement===canvas&&menu.hidden
function lock(){
  canvas.requestPointerLock()?.catch(()=>intro.hidden=false)
}
intro.onclick=lock
canvas.onclick=()=>{if(!playing()&&menu.hidden) lock()}
document.onpointerlockchange=()=>{
  intro.hidden=playing()||!menu.hidden
  holding=false
  keys.clear()
  reset()
  save()
}
onmousemove=e=>{
  if(!playing()) return
  camera.rotation.y-=e.movementX*.002
  camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-e.movementY*.002,-1.56,1.56)
}
onkeydown=e=>{
  if(e.repeat) return
  if(e.code==='KeyE'){
    toggle()
    intro.hidden=true
    if(menu.hidden) lock()
    else document.exitPointerLock()
  }else if(playing()){
    keys.add(e.code)
    if(/^Digit/.test(e.code)){
      state.selected=(Number(e.code.slice(-1))+9)%10
      draw()
    }
  }
}
onkeyup=e=>keys.delete(e.code)
onblur=()=>{keys.clear();holding=false;reset();save()}
oncontextmenu=e=>e.preventDefault()
const ray=new T.Raycaster()
ray.far=6
function aim(){
  camera.updateMatrixWorld()
  ray.setFromCamera({x:0,y:0},camera)
  return ray.intersectObjects(land.children,false)[0]
}
onmousedown=e=>{
  if(!playing()) return
  if(e.button===0) holding=true
  if(e.button!==2) return
  const hit=aim()
  const drop=ray.intersectObjects(drops.children,false)[0]
  if(drop&&(!hit||drop.distance<hit.distance)) return collect(drop.object)
  const stack=state.slots[state.selected]
  if(!hit||!stack||!blocks[stack.id].placeable) return
  const [x,y,z]=hit.point.clone().addScaledVector(hit.face.normal,.01).floor().toArray()
  if(y>=64||at(x,y,z)||overlaps(x,y,z)) return
  edit(x,y,z,stack.id)
  if(--stack.count===0) state.slots[state.selected]=null
  reset()
  draw()
}
onmouseup=e=>{if(e.button===0){holding=false;reset()}}
function mine(dt){
  const hit=aim()
  outline.visible=!!hit
  if(!hit) return reset()
  const pos=hit.point.clone().addScaledVector(hit.face.normal,-.01).floor()
  const {x,y,z}=pos
  outline.position.copy(pos).addScalar(.5)
  const id=at(x,y,z)
  if(!holding||!blocks[id]?.breakable) return reset()
  const key=pos.toArray().join()
  if(key!==target) reset()
  target=key
  progress+=dt/blocks[id].hardness
  bar.hidden=false
  bar.value=progress
  damage.visible=true
  damage.position.copy(outline.position)
  ctx.clearRect(0,0,32,32)
  for(let i=0;i<progress*15;i++) for(let j=0;j<5;j++)
    ctx.fillRect(16+Math.cos(j*5)*i,16+Math.sin(j*5)*i+Math.sin(i*2),2,2)
  damage.material.map.needsUpdate=true
  if(progress>=1){
    edit(x,y,z,0)
    const item={id,pos:outline.position.toArray()}
    state.drops.push(item)
    spawn(item)
    reset()
    save()
  }
}
draw()
setInterval(save,3000)
onpagehide=save
if('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js')
let last=performance.now()
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.045,(now-last)/1000)
  last=now
  stream(p)
  if(playing()){
    for(let i=0;i<3;i++) move(dt/3,camera.rotation.y)
  }
  camera.position.copy(p)
  camera.position.y+=1.62
  sun.target.position.copy(p).floor()
  sun.position.copy(sun.target.position).add(new T.Vector3(16,32,12))
  outline.visible=false
  if(playing()){
    mine(dt)
    for(const mesh of [...drops.children]){
      mesh.rotation.y+=dt
      if(mesh.position.distanceTo(camera.position)<1.75) collect(mesh)
    }
  }
  renderer.render(scene,camera)
})
