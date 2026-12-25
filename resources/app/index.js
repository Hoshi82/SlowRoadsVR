window.roadsIndex=(()=>{
 const clamp=(n,lo=-1,hi=1)=>Math.max(lo,Math.min(hi,n))
 const hands=[{side:-1},{side:1}]
 let wheel,kind,api,drive=false,steer=0,held=false,last=-Infinity,physical=false
 const names=['Valve Index','Touch','Touch Pro','Touch Plus','PICO Neo3','PICO 4','PICO Ultra','Steam Frame']
 const angles={}
 let profile=0
 function setAngle(value){
  if(!Number.isFinite(value))return
  const degrees=clamp(Math.round(value/5)*5,-90,90)
  angles[profile]=degrees
  window.roadsBridge({cmd:'hand-angle',profile,degrees})
 }
 function angle(id){return angles[id]??(id===0?60:45)}
 const bikeRanges={}
 function bikeRange(){return bikeRanges[profile]??75}
 function setBikeRange(value){
  if(!Number.isFinite(value))return
  const degrees=clamp(Math.round(value/5)*5,45,90)
  if(degrees===bikeRange())return
  bikeRanges[profile]=degrees
  window.roadsBridge({cmd:'bike-range',profile,degrees})
 }
 const ranges={}
 function range(){return ranges[profile]??180}
 function setRange(value){
  if(!Number.isFinite(value))return
  const degrees=clamp(Math.round(value/15)*15,90,270)
  if(degrees===range())return
  ranges[profile]=degrees
  window.roadsBridge({cmd:'wheel-range',profile,degrees})
 }
 const active=()=>performance.now()-last<350
 function hide(){for(const h of hands)if(h.mesh)h.mesh.visible=false}
 function drop(){held=false;steer=0;for(const h of hands)h.angle=null;hide()}
 function reset(){last=-Infinity;physical=false;drop();for(const h of hands)h.v=null}
 function read(p,saved){
  if(!p||p.length!==112){reset();return}
  if(saved)for(let id=0;id<names.length;id++){
   if(Number.isInteger(saved[id])&&Math.abs(saved[id])<=90)angles[id]=saved[id]
   const bike=saved['bike'+id]
   if(Number.isInteger(bike)&&bike>=45&&bike<=90&&bike%5===0)bikeRanges[id]=bike
   const degrees=saved['wheel'+id]
   if(Number.isInteger(degrees)&&degrees>=90&&degrees<=270&&degrees%15===0)ranges[id]=degrees
  }
  if(!active())drop()
  last=performance.now()
  hands.forEach((h,i)=>{
   const v=p.slice(68+i*20,88+i*20)
   h.v=v.every(Number.isFinite)&&(v[0]||v[15])?v:null
   h.id=names[p[108+i]]?p[108+i]:0
   h.bits=p[110+i]|0
   if(!h.v?.[0])h.angle=null
  })
  const current=hands.find(h=>h.v)
  if(current&&profile!==current.id){drop();profile=current.id}
  if(!hands.some(h=>h.angle!=null))held=false
 }
 // Keep the virtual controller out of the game's device and binding lists.
 function connected(){return active()&&hands.some(h=>h.v)}
 function virtual(){
  if(!connected())return null
  const l=hands[0].v||[],r=hands[1].v||[]
  const buttons=Array.from({length:17},()=>({value:0,pressed:false,touched:false}))
  function press(i,n){if(n>buttons[i].value)buttons[i]={value:n,pressed:n>.5,touched:true}}
  press(0,r[9]);press(1,r[10]);press(2,l[9]);press(3,l[10])
  press(6,l[5]);press(7,r[5]);press(10,l[8]);press(11,r[8])
  if(l[13]>.15){
   const x=l[11],y=l[12]
   press(Math.abs(x)>Math.abs(y)?(x<0?14:15):(y>0?12:13),1)
  }
  if(r[13]>.15)press(r[12]>.48?9:r[12]<-.48?8:r[11]<0?4:5,1)
  const left=hands[0].v?hands[0].bits:0,right=hands[1].v?hands[1].bits:0
  if((left|right)&1)press(9,1)
  if(left&2)press(8,1)
  if(left&4)press(4,1)
  if(right&4)press(5,1)
  for(let i=0;i<4;i++)if(left&(8<<i))press(12+i,1)
  if(right&32)press(2,1)
  if(right&64)press(3,1)
  // Touch and PICO have no trackpads. Never map this stick to camera look.
  if(hands[1].id>0&&hands[1].id<7){
   const x=r[6],y=r[7]
   if(Math.max(Math.abs(x),Math.abs(y))>.7)
    press(Math.abs(x)>Math.abs(y)?(x<0?8:4):(y>0?12:13),1)
  }
  // Head tracking controls the view. Keep the right stick click for recentering.
  const axes=[l[6],-l[7],0,0].map(v=>Math.abs(v)>.1?v:0)
  if(held)axes[0]=steer
  return {id:names[profile]+' (Standard Gamepad)',roadsIndex:true,index:-2,connected:true,mapping:'standard',timestamp:last,axes,buttons}
 }
 function pads(raw){
  const pad=virtual()
  return pad?[...raw,pad]:raw
 }
 function select(devices,slot,direct,mask=p=>p){
  const real=devices[slot]
  // Menu calls omit direct. Never steal the driving slot from a wheel.
  if(direct!==undefined){
   physical=!!real&&(real.isWheel||direct&&real.mapping!=='standard')
   if(physical){drop();return real}
  }
  const v=virtual()
  if(!v)return real
  const pad=mask(v)
  const intent=held||pad.axes.some(x=>x!==0)||pad.buttons.some(b=>b.pressed||b.value>.04)
  return intent||!real?pad:real
 }
 // One indexed mesh per glove. Smooth normals and solid vertex colours.
 function glove(side,curl,trigger){
  const {Geo,Attr}=api,verts=[],colors=[],idx=[]
  const leather=[.125,.19,.23],palm=[.065,.095,.12],trim=[.28,.68,.59]
  function tube(rings,color){
   const n=8,base=verts.length/3
   for(let j=0;j<rings.length;j++){
    const [x,y,z,rx,ry,angle=0]=rings[j]
    for(let i=0;i<n;i++){
     const a=i*2*Math.PI/n,u=rx*Math.cos(a)
     verts.push(-side*(x+u*Math.cos(angle)),y+ry*Math.sin(a),z+u*Math.sin(angle))
     colors.push(...color)
     if(j){
      const k=base+(j-1)*n+i,b=k-i+(i+1)%n
      idx.push(...(side<0?[k,k+n,b,b,k+n,b+n]:[k,b,k+n,b,b+n,k+n]))
     }
    }
   }
  }
  tube([[-.028,0,.097,0,0],[-.028,0,.096,.029,.037],[-.029,0,.057,.027,.035],[-.03,0,.056,0,0]],palm)
  tube([[-.028,0,.076,.029,.037],[-.028,0,.069,.029,.037]],trim)
  tube([[-.028,0,.064,0,0],[-.028,0,.058,.022,.031],[-.029,0,.024,.024,.043],[-.029,0,-.022,.021,.044],[-.028,0,-.04,.015,.039],[-.026,0,-.044,0,0]],leather)
  for(let f=0;f<4;f++){
   let x=-.03,y=.031-f*.0205,z=-.029+Math.max(0,f-1)*.005
   const c=f===0?Math.max(trigger,curl):curl
   const len=[.077,.083,.077,.066][f],r=f===3?.009:.0104
   const rings=[[x,y,z+.008,0,0],[x,y,z,r,r]]
   for(let j=0;j<7;j++){
    const a=(.14+c*.58)+(j/6)*(.25+c*2.35)
    x+=Math.sin(a)*len/7;z-=Math.cos(a)*len/7;y+=(1.3-f)*.00072*(1-c)
    const w=r*(1-j*.033)
    rings.push([x,y,z,w,w,a])
    if(j===6)rings.push([x+Math.sin(a)*.006,y,z-Math.cos(a)*.006,0,0,a])
   }
   tube(rings,leather)
  }
  tube([[-.032,.021,.032,0,0],[-.016,.031,.023,.017,.016,.65],[.002,.043,.013,.014,.014,.86],[.019,.051-.009*curl,-.003,.013,.013,.5],[.026,.061-.029*curl,-.023,.011,.011,.25],[.027,.064-.035*curl,-.031,0,0]],leather)
  const geo=new Geo()
  geo.setAttribute('position',new Attr(verts,3));geo.setAttribute('color',new Attr(colors,3))
  geo.setIndex(idx);geo.computeVertexNormals()
  return geo
 }
 function draw(h,scene,room,pos,near){
  const v=h.v
  const curl=h.angle!=null?5:Math.round(clamp(v[14],0,1)*5)
  const trigger=Math.max(curl,Math.round(clamp(v[5],0,1)*5))
  h.cache??=new Map()
  const key=curl*10+trigger
  if(!h.cache.has(key))h.cache.set(key,glove(h.side,curl/5,trigger/5))
  if(!h.mesh){
   h.mesh=new api.Mesh(h.cache.get(key),new api.Material({vertexColors:true,side:2}))
   h.mesh.matrixAutoUpdate=false
  }
  const m=h.mesh
  m.geometry=h.cache.get(key)
  if(m.parent!==scene)scene.add(m)
  m.material.emissive.setHex(h.angle!=null?0x105042:near?0x17354a:0x101419)
  m.visible=true
  m.position.copy(pos)
  m.quaternion.set(v[16],v[17],v[18],v[19]).normalize()
  m.rotateX(-angle(h.id)*Math.PI/180)
  m.updateMatrix();m.matrix.premultiply(room);m.updateMatrixWorld(true)
 }
 // Undo the game's visual steering before measuring either controller.
 // In model space +Z is right and +Y points along the tilted steering plane.
 function handlebars(scene,room,local){
  const {Matrix,Vector}=api
  const neutral=local.multiply(new Matrix().makeRotationX(-wheel.rotation.x))
  const inverse=new Matrix().copy(neutral).invert()
  const limit=bikeRange()*Math.PI/180
  // The bike animation countersteers at speed. While held, use the
  // position seen by the rider for release and second-hand pickup.
  const previous=new Matrix().makeRotationX(held?steer*.52:wheel.rotation.x)
  let total=0,count=0
  for(const h of hands){
   const v=h.v
   if(!v?.[0]){h.angle=null;continue}
   const p=new Vector(v[1],v[2],v[3]).applyMatrix4(inverse)
   h.target=new Vector(-.068,-.006,.25*h.side)
   const distance=p.distanceTo(h.target.clone().applyMatrix4(previous))
   h.near=distance<.145&&p.z*h.side>.09
   const a=Math.atan2(-p.y*h.side,p.z*h.side)
   if(h.angle!=null&&(v[4]<(h.id ? .3 : .035)||Math.hypot(p.y,p.z)<.05||distance>.32))h.angle=null
   if(h.angle==null&&h.near&&v[4]>(h.id ? .55 : .12)){
    h.angle=a
    h.start=held?steer:clamp(hands[0].v?.[6]||0)
   }
   if(h.angle!=null){total+=h.start+(a-h.angle)/limit;count++}
  }
  held=count>0
  steer=held?clamp(total/count):0
  if(held){
   wheel.rotation.x=steer*.52
   wheel.updateMatrix();wheel.updateMatrixWorld(true)
  }
  const bars=neutral.multiply(new Matrix().makeRotationX(wheel.rotation.x))
  for(const h of hands){
   const v=h.v
   if(!v?.[0])continue
   const pos=h.angle==null?new Vector(v[1],v[2],v[3]):h.target.applyMatrix4(bars)
   draw(h,scene,room,pos,h.near)
  }
 }
 function frame(scene,c,origin,blocked,preview=false){
  if(preview&&api&&active()&&drive&&!physical){
   drop()
   const room=new api.Matrix().multiplyMatrices(c.matrixWorld,origin)
   for(const h of hands)if(h.v?.[0])draw(h,scene,room,new api.Vector(h.v[1],h.v[2],h.v[3]),false)
   return
  }
  if(blocked||physical||!active()||!drive||!wheel?.visible||!wheel.parent){drop();return}
  const {Matrix,Vector}=api
  const room=new Matrix().multiplyMatrices(c.matrixWorld,origin)
  wheel.updateWorldMatrix(true,false)
  const local=new Matrix().copy(room).invert().multiply(wheel.matrixWorld)
  if(kind==='bike')return handlebars(scene,room,local)
  const coach=kind==='coach',radius=coach ? .23 : .18
  const center=new Vector(coach?-.021:0,0,0).applyMatrix4(local)
  const normal=new Vector().setFromMatrixColumn(local,0).normalize()
  if(normal.z<0)normal.negate()
  const right=new Vector().crossVectors(new Vector(0,1,0),normal).normalize()
  const up=new Vector().crossVectors(normal,right)
  let delta=0,count=0,changes=0
  for(const h of hands){
   const v=h.v
   if(!v?.[0]){h.angle=null;continue}
   const pos=new Vector(v[1],v[2],v[3]),d=pos.clone().sub(center)
   const x=d.dot(right),y=d.dot(up),z=d.dot(normal),r=Math.hypot(x,y)
   const near=Math.abs(r-radius)<(coach?.138:.103)&&Math.abs(z)<(coach?.20:.14)
   const angle=Math.atan2(y,x)
   if(h.angle!=null&&(v[4]<(h.id ? .3 : .035)||r<.04||r>(coach?.47:.4)||Math.abs(z)>(coach?.33:.26)))h.angle=null
   if(h.angle!=null){
    const diff=h.angle-angle
    const step=Math.atan2(Math.sin(diff),Math.cos(diff))
    if(Math.abs(step)<1.15){delta+=step;changes++}
    h.angle=angle
   }else if(near&&v[4]>(h.id ? .55 : .12))h.angle=angle
   if(h.angle!=null){
    count++
    pos.copy(center).addScaledVector(right,radius*x/r).addScaledVector(up,radius*y/r)
   }
   draw(h,scene,room,pos,near)
  }
  if(count){
   const limit=range()*Math.PI/180
   if(!held)steer=clamp(hands[0].v?.[6]||0)
   if(changes)steer=clamp(steer+delta/changes/limit)
   wheel.rotation.x=steer*limit*(local.elements[2]<0?1:-1)
   wheel.updateMatrix();wheel.updateMatrixWorld(true)
  }else steer=0
  held=count>0
 }
 return {pads,select,connected,read,frame,drop,reset,hide,setAngle,setRange,setBikeRange,get bikeRange(){return bikeRange()},get range(){return range()},
  get profile(){return names[profile]},get angle(){return angle(profile)},get defaultAngle(){return profile===0?60:45},
  wheel(obj,enabled,types,key){
  if(obj!==wheel||kind!==key||!enabled)drop()
  wheel=obj;drive=enabled;api=types;kind=key
 }}
})()

