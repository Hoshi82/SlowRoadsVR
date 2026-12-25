function makeRoadsScale(){
 let open=false,element,percent=100,baseW=0,baseH=0,fps=0
 let held=null,latched=false,owner=-1,release=false,last='',repeatAt=0
 const raw=navigator.getGamepads?.bind(navigator)||(()=>[])
 let revision=0,rowIndex=1,shownProfile=''
 const masked=[0,1,2,3,4,5,8,9,10,11,12,13,14,15]
 const down=(p,i)=>!!p?.buttons[i]?.pressed
 const quiet={pressed:false,touched:false,value:0}
 // Only filter game inputs used by the VR controls. The original controller
 // stays connected, including its steering, trigger and vibration channels.
 window.roadsSelect=(devices,slot,direct)=>window.roadsIndex.select(devices,slot,direct,p=>{
  if(open||release){p.axes=[0,0,0,0];p.buttons=p.buttons.map((b,i)=>masked.includes(i)?quiet:b)}
  return p
 })
 window.roadsPads=()=>{
  const pads=raw()
  if(!open&&!release)return pads
  return Array.from(pads,p=>{
   if(!p||p.isWheel||p.mapping!=="standard")return p
   const buttons=p.buttons.map((b,i)=>masked.includes(i)?quiet:b)
   return new Proxy(p,{get(t,k){
    if(k==='buttons')return buttons; if(k==='axes')return [0,0,0,0]
    const v=Reflect.get(t,k,t)
    return typeof v==='function'?v.bind(t):v
   }})
  })
 }
 function draw(){
  if(!open)return
  revision++
  const motion=window.roadsIndex
  shownProfile=motion.profile
  if(!element){
   element=document.createElement('section')
   element.id='roads-scale'
   element.style.cssText='position:fixed;inset:auto 0 0;height:32.3vh;box-sizing:border-box;background:#101b25;z-index:2147483646;color:#edf6ff;font:500 min(2.25vh,1.5vw) system-ui;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.35vh;pointer-events:none;letter-spacing:.02em'
   element.innerHTML='<div style="font-size:.84em;color:#a6c2d5;letter-spacing:.12em"></div><div></div><div></div><div></div><div></div><div style="font-size:.88em;color:#cadbe5">↑ ↓ Select &nbsp; · &nbsp; ← → Adjust &nbsp; · &nbsp; A / Home Reset &nbsp; · &nbsp; B / Esc Close</div>'
   for(const row of [element.children[1],element.children[2],element.children[3],element.children[4]]){
    row.style.cssText='display:flex;align-items:center;justify-content:space-between;width:68vw;padding:.28vh 2vw;border-radius:1vh'
    row.innerHTML='<b></b><small></small><strong style="font-size:1.3em"></strong>'
   }
   document.body.append(element)
  }
  element.style.display='flex'
  element.children[0].textContent='VR SETTINGS   /   '+shownProfile
  function line(n,name,detail,value){
   const el=element.children[n]
   const selected=n===rowIndex
   el.style.background=selected?'#204849':'#182b39'
   el.style.color=selected?'#87ffdf':'#ccdeeb'
   el.children[0].textContent=(selected?'▶  ':'')+name
   el.children[1].textContent=detail
   el.children[2].textContent=value
  }
  line(1,'Render resolution',baseW?Math.round(baseW*percent/100)+' × '+Math.round(baseH*percent/100)+(fps?'   ·   '+fps+' FPS':''):'Connecting…',percent+'%')
  line(2,'Hand angle',motion.connected()?'Positive tilts forward':'No controller detected',motion.angle+'°')
  line(3,'Steering wheel','Cars and Coach',motion.range+'° per side')
  line(4,'Handlebar angle','Bike',motion.bikeRange+'° per side')
 }
 function toggle(){
  open=!open
  release=!open
  last='';repeatAt=0
  if(open){rowIndex=1;draw()}
  else if(element)element.style.display='none'
 }
 function set(value){
  const next=Math.max(50,Math.min(150,value))
  if(percent!==next){percent=next;draw()}
 }
 function change(direction){
  const m=window.roadsIndex
  if(rowIndex===4){
   if(m.connected())m.setBikeRange(direction?m.bikeRange+5*direction:75)
   draw()
  }else if(rowIndex===3){
   if(m.connected())m.setRange(direction?m.range+15*direction:180)
   draw()
  }else if(rowIndex===2){
   if(m.connected())m.setAngle(direction?m.angle+5*direction:m.defaultAngle)
   draw()
  }else set(direction?percent+5*direction:100)
 }
 function action(p){
  if(!p)return ''
  if(down(p,1))return 'close'
  if(down(p,0))return 'reset'
  if(down(p,12))return 'up'
  if(down(p,13))return 'down'
  if(down(p,14))return 'less'
  if(down(p,15))return 'more'
  const [x,y]=p.axes||[]
  if(Math.abs(y)>.64&&Math.abs(y)>Math.abs(x))return y<0?'up':'down'
  return x<-.64?'less':x>.64?'more':''
 }
 function padInput(pads,now){
  const buttons=Array.from(pads)
  if(release&&!buttons.some(p=>masked.some(i=>down(p,i))||action(p)))release=false
  const p=buttons.find(p=>down(p,10))
  const pair=buttons.some(p=>down(p,10)&&down(p,11))
  if(!p){held=null;latched=false;owner=-1}
  else if(pair){latched=true;held=null}
  else if(!latched){
   if(held===null||p.index!==owner){held=now;owner=p.index}
   if(now-held>=2000){latched=true;toggle()}
  }
  if(open){
   if(shownProfile!==window.roadsIndex.profile)draw()
   const a=buttons.map(action).find(Boolean)||''
   if(a==='up'||a==='down'){if(a!==last)move(a==='up'?-1:1)}
   else if(a&&(a!==last||now>=repeatAt)){
    repeatAt=now+(a===last?185:500)
    if(a==='close')toggle()
    else change(a==='reset'?0:a==='more'?1:-1)
   }
   last=a
  }
  return pair
 }
 function move(step){rowIndex=1+(rowIndex-1+step+4)%4;draw()}
 function key(e){
  if(e.code==='F7'){if(!e.repeat)toggle()}
  else if(!open)return false
  else if(e.code==='ArrowUp'||e.code==='ArrowDown'){if(!e.repeat)move(e.code==='ArrowUp'?-1:1)}
  else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
   if(!e.repeat||performance.now()>=repeatAt){
    change(e.code==='ArrowLeft'?-1:1)
    repeatAt=performance.now()+165
   }
  }else if(e.code==='Home')change(0)
  else if(e.code==='Escape'){if(!e.repeat)toggle()}
  else return false
  e.preventDefault();e.stopImmediatePropagation?.()
  return true
 }
 return {get preview(){return open&&rowIndex===2},get revision(){return revision},get percent(){return percent},get panel(){return open?element:null},key,padInput,
  sync(w,h,value=fps){if(w!==baseW||h!==baseH||fps!==value){baseW=w;baseH=h;fps=value;draw()}},
  stop(){if(open)toggle();release=false;held=null;latched=false;fps=0},
  reset(){set(100)}
 }
}



;window.roadsVR=(()=>{
 let active=false,epoch=0,packet,origin,pixels,eye,base,saved,notice,frames=0,time=0
 window.roadsVRActive=()=>active
 let surface,previous
 const scale=makeRoadsScale()
 let currentScale=100,cpuSurface,drawn=-1,refreshes=0,measureAt=0,samples=0
 let showMenu=()=>true,chord=false,lastMenu=-Infinity,cursor
 let align=false,seatPose=null,dashElement=null,dashTime=-Infinity,fullDash=false
 function center(){window.roadsIndex.reset();origin=null;align=true;status('View recentered')}
 function anchor(){
  if(!align||!packet?.pose)return
  seatPose=packet.pose.slice(0,12)
  align=false
  window.roadsBridge('align')
 }
 function hideDash(){
  if(dashElement){
   dashElement.classList.remove('roads-vr-dash')
   window.roadsBridge('dash-off')
   dashElement=null
   dashTime=-Infinity
  }
  fullDash=false
 }
 function dashboard(open){
  if(!open&&!dashElement)return
  const element=open&&(scale.panel||document.querySelector('.dash'))
  if(!element){hideDash();return}
  if(element!==dashElement){
   hideDash()
   if(!document.getElementById('roads-dash-style')){
    const style=document.createElement('style')
    style.id='roads-dash-style'
    style.textContent='.roads-vr-dash::before{content:"";position:absolute;inset:auto 0 0;height:32.2vh;z-index:-1;pointer-events:none;background:var(--sr-primary,#14222c)}'
    document.head.append(style)
   }
   drawn=-1;dashElement=element
   element.classList.add('roads-vr-dash')
   dashTime=performance.now()-35
   return
  }
  if(performance.now()-dashTime>=65){
   dashTime=performance.now()
   if(scale.panel){
    // A settings card is static between changes. Allow two captures for paint latency.
    if(drawn!==scale.revision){drawn=scale.revision;refreshes=2}
    if(refreshes<=0)return
    refreshes--
   }
   fullDash=!scale.panel&&!!document.querySelector('.dash-modal,.dash-config-sidebar')
   if(!fullDash)window.roadsBridge({cmd:'dash',width:innerWidth,height:innerHeight})
  }
 }
 function start(){
  align=true;active=true;frames=0;time=performance.now()
  status('Starting VR · F8 to exit VR')
  send('start')
 }
 addEventListener('mousemove',e=>{
  if(!active||(!showMenu()&&!dashElement))return
  if(!cursor){
   cursor=document.createElement('div')
   cursor.style.cssText='position:fixed;pointer-events:none;z-index:2147483647;width:10px;height:10px;border:2px solid white;box-shadow:0 0 3px 1px black;border-radius:50%;transform:translate(-50%,-50%)'
   document.body.append(cursor)
  }
  cursor.hidden=false
  cursor.style.left=e.clientX+'px';cursor.style.top=e.clientY+'px'
 })
 function tick(now){
  requestAnimationFrame(tick)
  if(window.roadsFirstSetup)window.roadsFirstSetup(scale.panel?[]:window.roadsIndex.pads(window.roadsPads()),now,!!scale.panel)
  if(!active)return
  const pads=window.roadsIndex.pads(Array.from(navigator.getGamepads?.()||[]).filter(p=>p&&!p.isWheel&&p.mapping==="standard"))
  const both=scale.padInput(pads,now)
  if(both&&!chord)center()
  chord=both
  if(!showMenu()&&!fullDash){if(cursor&&!dashElement)cursor.hidden=true;return}
  window.roadsIndex.drop();if(showMenu())hideDash()
  restore()
  if(packet&&now-lastMenu>=33){
   anchor();lastMenu=now;packet=null;send('menu')
  }
 }
 function status(message){
  if(!notice){
   notice=document.createElement('div')
   notice.style.cssText='position:fixed;left:16px;top:16px;padding:8px 14px;background:#10242dee;color:white;font:15px monospace;pointer-events:none;z-index:2147483647'
   document.body.append(notice)
  }
  notice.textContent=message
  clearTimeout(notice.timer)
  notice.hidden=false
  notice.timer=setTimeout(()=>notice.hidden=true,4500)
 }
 function restore(){
  if(saved){
   saved.r.setDrawingBufferSize(saved.x,saved.y,saved.ratio)
   saved=null
  }
 }
 function stop(msg){
  window.roadsIndex.reset();scale.stop();hideDash();align=false;seatPose=null;surface=null
  active=false;epoch++;packet=origin=null
  window.roadsBridge(null).catch(()=>{})
  restore()
  if(cursor)cursor.hidden=true
  status(msg)
 }
 async function send(data){
  const key=epoch
  try{
   const next=await window.roadsBridge(data)
   if(key!==epoch)return
   if(!next)throw Error('VR runtime')
   if(next.retry){surface=null;packet={...previous,gpu:false};return}
   scale.sync(next.width,next.height)
   window.roadsIndex.read(next.pose,next.calibration);packet=next
  }catch(e){if(key===epoch)stop('VR stopped · Check the VR log')}
 }
 addEventListener('keydown',e=>{
  if(active&&scale.key(e))return
  if(e.repeat)return
  if(e.code==='F8'){
   e.preventDefault()
   if(active)return stop('VR off')
   start()
  }
  if(active&&e.code==='F9')center()
 },true)
 addEventListener('pagehide',()=>{if(active)stop('VR off')})
 function matrix(m,p,i){
  return m.set(...p.slice(i,i+12),0,0,0,1)
 }
 let skyLocal,skyWorld
 function renderEye(r,scene,c){
  const sky=c.skyPlane
  if(!sky||sky.parent!==c||!sky.visible)return r.render(scene,eye)
  // The game mounts a finite backdrop on the driving camera. Keep its
  // local scale and distance, but place it in the current eye's frame.
  skyLocal??=sky.matrix.clone()
  skyWorld??=sky.matrixWorld.clone()
  skyLocal.copy(sky.matrix)
  skyWorld.copy(sky.matrixWorld)
  const auto=sky.matrixAutoUpdate,dirty=sky.matrixWorldNeedsUpdate
  try{
   if(auto)sky.updateMatrix()
   sky.matrixAutoUpdate=false
   sky.matrixWorld.multiplyMatrices(eye.matrixWorld,sky.matrix)
   // The first pass may update the whole scene. The second skips it.
   sky.matrix.multiplyMatrices(c.matrixWorldInverse,sky.matrixWorld)
   r.render(scene,eye)
  }finally{
   sky.matrix.copy(skyLocal)
   sky.matrixWorld.copy(skyWorld)
   sky.matrixAutoUpdate=auto
   sky.matrixWorldNeedsUpdate=dirty
  }
 }
 start()
 requestAnimationFrame(tick)
 return function(r,scene,c,menu=()=>false,dash=()=>false){
  showMenu=menu
  const inMenu=!active||menu()
  dashboard(!inMenu&&(scale.panel||dash()))
  if(inMenu||fullDash){window.roadsIndex.drop();restore();return r.render(scene,c)}
  if(!packet)return saved?undefined:r.render(scene,c)
  try{
   if(!origin&&!seatPose)align=true
   anchor()
   previous=packet
   const {width:w,height:h,pose:p}=packet
   let gpu=packet.gpu
   if(gpu){
    try{
     if(!surface||surface.canvas.width!==2*w||surface.canvas.height!==h){
      const canvas=window.opener.document.querySelector('canvas')
      if(canvas.width!==2*w||canvas.height!==h){canvas.width=2*w;canvas.height=h}
      surface=canvas.getContext('2d',{alpha:false})
     }
     if(!surface)throw Error('GPU surface')
    }catch{surface=null;gpu=false;window.roadsBridge('surface-failed')}
   }
   packet=null
   if(!saved||saved.r!==r){
    const size=r.getSize({set(x,y){return {x,y}}})
    saved={...size,r,ratio:r.getPixelRatio()}
    eye=c.clone(false)
    base=c.matrixWorld.clone()

    status((previous.backend||'VR')+' active · Hold L3 for 2 seconds or press F7 for settings · F9 to recenter')
   }
   if(!gpu&&pixels?.length!==8*w*h)pixels=new Uint8Array(8*w*h)
   const gl=r.getContext()
   let rw=Math.round(w*scale.percent/100),rh=Math.round(h*scale.percent/100)
   if(gl.drawingBufferWidth!==rw||gl.drawingBufferHeight!==rh){
    r.setDrawingBufferSize(rw,rh,1)
    if(gl.drawingBufferWidth!==rw||gl.drawingBufferHeight!==rh){
     scale.reset();rw=w;rh=h;r.setDrawingBufferSize(w,h,1)
     status('Resolution unavailable · Reset to 100%')
    }
    measureAt=performance.now();samples=0
   }
   if(currentScale!==scale.percent){
    currentScale=scale.percent
    window.roadsBridge({cmd:'scale',percent:currentScale})
   }
   c.updateWorldMatrix(true,false)
   const head=matrix(base,p,0)
   if(!origin){
    const m=matrix(head.clone(),seatPose||p,0).elements
    // Remove heading only. Keep physical pitch and roll relative to gravity.
    const yaw=Math.hypot(m[8],m[10])>.0001?Math.atan2(m[8],m[10]):Math.atan2(-m[2],m[0])
    origin=head.clone().makeRotationY(yaw).setPosition(m[12],m[13],m[14]).invert()
   }
   window.roadsIndex.frame(scene,c,origin,scale.panel||dash(),scale.preview);head.premultiply(origin).premultiply(c.matrixWorld)
   eye.layers.mask=c.layers.mask
   eye.near=c.near;eye.far=c.far
   eye.matrixAutoUpdate=false
   for(let i=0;i<2;i++){
    matrix(eye.matrix,p,12+i*12).premultiply(head)
    eye.matrix.decompose(eye.position,eye.quaternion,eye.scale)
    eye.matrixWorldNeedsUpdate=true
    eye.updateMatrixWorld(true)
    const proj=eye.projectionMatrix.copy(c.projectionMatrix)
    const j=36+i*16
    for(let row=0;row<2;row++)for(let col=0;col<4;col++)proj.elements[col*4+row]=p[j+row*4+col]
    eye.projectionMatrixInverse.copy(proj).invert()
    // The scene and its lights are unchanged between eyes. Each eye still
    // gets its own projection, frustum culling, shading, and draw calls.
    if(i===0)renderEye(r,scene,c)
    else{
     const maps=r.shadowMap
     const autoShadow=maps?.autoUpdate
     const autoWorld=scene.matrixWorldAutoUpdate
     try{
      if(autoShadow)maps.autoUpdate=false
      if(autoWorld)scene.matrixWorldAutoUpdate=false
      renderEye(r,scene,c)
     }finally{
      if(autoWorld)scene.matrixWorldAutoUpdate=autoWorld
      if(autoShadow)maps.autoUpdate=autoShadow
     }
    }
    if(gpu){
     if(rw===w&&rh===h)surface.drawImage(r.domElement,i*w,0)
     else{
      surface.imageSmoothingEnabled=true
      surface.imageSmoothingQuality='high'
      surface.drawImage(r.domElement,i*w,0,w,h)
     }
    }else if(rw!==w||rh!==h){
     if(!cpuSurface||cpuSurface.canvas.width!==w||cpuSurface.canvas.height!==h){
      const canvas=document.createElement('canvas')
      canvas.width=w;canvas.height=h
      cpuSurface=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
      cpuSurface.setTransform(1,0,0,-1,0,h)
      cpuSurface.imageSmoothingQuality='high'
     }
     cpuSurface.drawImage(r.domElement,0,0,w,h)
     pixels.set(cpuSurface.getImageData(0,0,w,h).data,i*w*h*4)
    }
    else gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels.subarray(i*w*h*4,(i+1)*w*h*4))
   }
   window.roadsIndex.hide();send(gpu?'gpu':pixels)
   frames++
   const now=performance.now()
   samples++
   if(now-measureAt>=1000){
    scale.sync(w,h,Math.round(samples*1000/(now-measureAt)))
    measureAt=now;samples=0
   }
   if(now-time>5000){
    status('VR '+(gpu?'GPU':'CPU')+' · '+Math.round(frames*1000/(now-time))+' FPS · '+rw+' × '+rh+' px per eye')
    frames=0;time=now
   }
  }catch(e){window.roadsIndex.hide();console.error(e);stop('VR rendering error · '+e.message);r.render(scene,c)}
 }
})()
