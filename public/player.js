import * as T from './three.module.js'
import {at} from './terrain.js'
import {state} from './bag.js'
export const p=new T.Vector3(...(state.pos??[.5,11,.5]))
export const keys=new Set()
let speed=0,ground=false
export function overlaps(x,y,z){
  return p.x+.3>x&&p.x-.3<x+1&&p.z+.3>z&&p.z-.3<z+1&&p.y+1.8>y&&p.y<y+1
}
function blocked(){
  for(let x=Math.floor(p.x-.3);x<p.x+.3;x++)
    for(let z=Math.floor(p.z-.3);z<p.z+.3;z++)
      for(let y=Math.floor(p.y);y<p.y+1.8;y++) if(at(x,y,z)) return true
  return false
}
export function move(dt,yaw){
  const dir=new T.Vector3(keys.has('KeyD')-keys.has('KeyA'),0,keys.has('KeyS')-keys.has('KeyW'))
  dir.normalize().applyAxisAngle(new T.Vector3(0,1,0),yaw).multiplyScalar(dt*5)
  if(ground&&keys.has('Space')) speed=8
  speed=Math.max(-30,speed-22*dt)
  dir.y=speed*dt
  ground=false
  for(const axis of ['x','z','y']){
    const before=p[axis]
    p[axis]+=dir[axis]
    if(blocked()){
      p[axis]=before
      if(axis==='y'){
        ground=speed<0
        if(ground) p.y=Math.floor(p.y)
        speed=0
      }
    }
  }
  state.pos=p.toArray()
}
