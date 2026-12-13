import * as T from './three.module.js'
import {state,blocks} from './bag.js'
const size=12
const hash=(x,z)=>T.MathUtils.euclideanModulo(Math.sin(x*127.1+z*311.7+state.seed)*43758.5453,1)
function noise(x,z,scale){
  x/=scale
  z/=scale
  const a=Math.floor(x),b=Math.floor(z)
  const u=T.MathUtils.smoothstep(x-a,0,1)
  const row=j=>T.MathUtils.lerp(hash(a,j),hash(a+1,j),u)
  return T.MathUtils.lerp(row(b),row(b+1),T.MathUtils.smoothstep(z-b,0,1))-.5
}
const heights=new Map()
function height(x,z){
  const key=x+','+z
  if(!heights.has(key)){
    const slope=T.MathUtils.smoothstep(Math.hypot(x,z),4,17)
    heights.set(key,Math.round(10+slope*(noise(x,z,32)*15+noise(x,z,11)*6+noise(x,z,4)*2)))
  }
  return heights.get(key)
}
const chunks=new Map()
const chunk=x=>Math.floor(x/size)
const keyOf=(x,z)=>chunk(x)+','+chunk(z)
function generate(a,b){
  const data=new Uint8Array(size*size*64)
  const put=(x,y,z,id)=>{
    if(x>=0&&x<size&&z>=0&&z<size) data[(x*size+z)*64+y]=id
  }
  for(let x=-2;x<size+2;x++) for(let z=-2;z<size+2;z++){
    const X=a*size+x,Z=b*size+z,h=height(X,Z)
    for(let y=0;y<=h;y++) put(x,y,z,y===0?7:y<h-2?3:y<h?2:h<7?6:1)
    if(h>=7&&Math.hypot(X,Z)>6&&hash(X,Z)<.016){
      for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++)
        for(let k=3;k<=5;k++) if(Math.abs(i)+Math.abs(j)+k<=7) put(x+i,h+k,z+j,5)
      for(let k=1;k<=4;k++) put(x,h+k,z,4)
    }
  }
  return data
}
function dataFor(a,b){
  const key=a+','+b
  if(!chunks.has(key)) chunks.set(key,{data:generate(a,b)})
  return chunks.get(key)
}
export function at(x,y,z){
  if(y<0) return 7
  if(y>=64) return 0
  const a=chunk(x),b=chunk(z)
  const cell=dataFor(a,b)
  return state.edits[a+','+b]?.[(x-a*size)*size*64+(z-b*size)*64+y]??
    cell.data[((x-a*size)*size+z-b*size)*64+y]
}
export const land=new T.Group()
export const materials=blocks.slice(1).map(block=>{
  const map=new T.CanvasTexture(block.texture)
  map.colorSpace=T.SRGBColorSpace
  map.magFilter=T.NearestFilter
  return new T.MeshLambertMaterial({map})
})
const box=new T.BoxGeometry()
const faces=box.groups.map(({start})=>{
  const vertices=Array.from(box.index.array.slice(start,start+6))
  const normal=new T.Vector3().fromBufferAttribute(box.attributes.normal,vertices[0])
  return {vertices,normal}
})
function build(a,b){
  const cell=dataFor(a,b)
  const positions=[],normals=[],uv=[],indices=materials.map(()=>[])
  for(let x=a*size;x<(a+1)*size;x++) for(let z=b*size;z<(b+1)*size;z++){
    for(let y=0;y<64;y++){
      const id=at(x,y,z)
      if(!id) continue
      for(const {vertices,normal:n} of faces){
        if(at(x+n.x,y+n.y,z+n.z)) continue
        const start=positions.length/3
        for(const i of new Set(vertices)){
          const p=box.attributes.position
          positions.push(x+.5+p.getX(i),y+.5+p.getY(i),z+.5+p.getZ(i))
          normals.push(n.x,n.y,n.z)
          uv.push(box.attributes.uv.getX(i),box.attributes.uv.getY(i))
        }
        indices[id-1].push(start,start+1,start+2,start+1,start+3,start+2)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  let offset=0
  indices.forEach((list,i)=>{
    if(list.length) geo.addGroup(offset,list.length,i)
    offset+=list.length
  })
  geo.setIndex(indices.flat())
  if(cell.mesh) cell.mesh.geometry.dispose()
  else{
    cell.mesh=new T.Mesh(geo,materials)
    cell.mesh.castShadow=cell.mesh.receiveShadow=true
    land.add(cell.mesh)
  }
  cell.mesh.geometry=geo
}
export function edit(x,y,z,id){
  const edits=state.edits[keyOf(x,z)]??={}
  edits[((x-chunk(x)*size)*size+z-chunk(z)*size)*64+y]=id
  const dirty=new Set([keyOf(x,z),keyOf(x-1,z),keyOf(x+1,z),keyOf(x,z-1),keyOf(x,z+1)])
  for(const key of dirty) if(chunks.get(key)?.mesh) build(...key.split(',').map(Number))
}
const offsets=[]
for(let i=-4;i<=4;i++) for(let j=-4;j<=4;j++) offsets.push([i,j])
offsets.sort(([x,z],[u,v])=>x*x+z*z-u*u-v*v)
export function stream(p){
  const a=chunk(p.x),b=chunk(p.z)
  for(const [key,cell] of chunks){
    const [x,z]=key.split(',').map(Number)
    if(Math.max(Math.abs(x-a),Math.abs(z-b))>5){
      if(cell.mesh){
        land.remove(cell.mesh)
        cell.mesh.geometry.dispose()
      }
      chunks.delete(key)
    }
  }
  if(heights.size>30000) heights.clear()
  for(const [x,z] of offsets) if(!chunks.get((a+x)+','+(b+z))?.mesh){
    build(a+x,b+z)
    break
  }
}
