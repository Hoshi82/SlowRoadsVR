function makeRoadsScale(){
 let open=false,element,percent=100,baseW=0,baseH=0,fps=0
 let held=null,latched=false,owner=-1,release=false,last='',repeatAt=0
 const raw=navigator.getGamepads?.bind(navigator)||(()=>[])
 let revision=0
 const masked=[0,1,10,11,14,15]
 const down=(p,i)=>!!p?.buttons[i]?.pressed
 const quiet={pressed:false,touched:false,value:0}
 // Only filter game inputs used by the VR controls. The original controller
 // stays connected, including its steering, trigger and vibration channels.
 window.roadsPads=()=>{
  const pads=raw()
  if(!open&&!release)return pads
  return Array.from(pads,p=>{
   if(!p)return p
   const buttons=p.buttons.map((b,i)=>masked.includes(i)?quiet:b)
   return new Proxy(p,{get(t,k){
    if(k==='buttons')return buttons
    const v=Reflect.get(t,k,t)
    return typeof v==='function'?v.bind(t):v
   }})
  })
 }
 function draw(){
  if(!open)return
  revision++
  if(!element){
   element=document.createElement('section')
   element.id='roads-scale'
   element.style.cssText='position:fixed;inset:auto 0 0;height:32.3vh;box-sizing:border-box;background:#101b25;z-index:2147483646;color:#edf6ff;font:500 min(2.7vh,1.7vw) system-ui;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.55vh;pointer-events:none;letter-spacing:.02em'
   element.innerHTML='<div style="font-size:.85em;color:#a6c2d5;letter-spacing:.13em">VR  /  RENDER RESOLUTION</div><div><strong style="font-size:1.6em;color:#7fe6ce"></strong> &nbsp; <span></span></div><div style="width:60vw;display:flex;align-items:center;gap:1em;font-size:.85em">50% <div style="flex:1;background:#3c515e;height:.85vh;position:relative;border-radius:1vh"><div style="height:100%;background:#7fe6ce;border-radius:1vh"></div><div style="position:absolute;left:50%;top:-.5vh;height:1.85vh;width:3px;background:white"></div></div>150%</div><div style="color:#cadbe5">◀ &nbsp; 5% &nbsp; ▶ &nbsp; &nbsp; A / Home &nbsp; 100% &nbsp; &nbsp; B / Esc &nbsp; Close</div>'
   document.body.append(element)
  }
  element.style.display='flex'
  element.querySelector('strong').textContent=percent+'%'
  element.querySelector('span').textContent=baseW?Math.round(baseW*percent/100)+' × '+Math.round(baseH*percent/100)+' per eye'+(fps?'   ·   '+fps+' FPS':''):'Connecting…'
  element.children[2].children[0].children[0].style.width=(percent-50)+'%'
 }
 function toggle(){
  open=!open
  release=!open
  last='';repeatAt=0
  if(open)draw()
  else if(element)element.style.display='none'
 }
 function set(value){
  const next=Math.max(50,Math.min(150,value))
  if(percent!==next){percent=next;draw()}
 }
 function padInput(pads,now){
  const buttons=Array.from(pads)
  if(release&&!buttons.some(p=>masked.some(i=>down(p,i))))release=false
  const p=buttons.find(p=>down(p,10))
  const pair=buttons.some(p=>down(p,10)&&down(p,11))
  if(!p){held=null;latched=false;owner=-1}
  else if(pair){latched=true;held=null}
  else if(!latched){
   if(held===null||p.index!==owner){held=now;owner=p.index}
   if(now-held>=2000){latched=true;toggle()}
  }
  if(open){
   const b=buttons.find(p=>down(p,0)||down(p,1)||down(p,14)||down(p,15))
   const action=down(b,1)?'close':down(b,0)?'reset':down(b,14)?'less':down(b,15)?'more':''
   if(action && (action!==last||now>=repeatAt)){
    repeatAt=now+(action===last?185:500)
    if(action==='close')toggle()
    else if(action==='reset')set(100)
    else set(percent+(action==='more'?5:-5))
   }
   last=action
  }
  return pair
 }
 function key(e){
  if(e.code==='F7'){if(!e.repeat)toggle()}
  else if(!open)return false
  else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
   if(!e.repeat||performance.now()>=repeatAt){
    set(percent+(e.code==='ArrowLeft'?-5:5))
    repeatAt=performance.now()+165
   }
  }else if(e.code==='Home')set(100)
  else if(e.code==='Escape'){if(!e.repeat)toggle()}
  else return false
  e.preventDefault();e.stopImmediatePropagation?.()
  return true
 }
 return {get revision(){return revision},get percent(){return percent},get panel(){return open?element:null},key,padInput,
  sync(w,h,value=fps){if(w!==baseW||h!==baseH||fps!==value){baseW=w;baseH=h;fps=value;draw()}},
  stop(){if(open)toggle();release=false;held=null;latched=false;fps=0},
  reset(){set(100)}
 }
}

;window.roadsVR=(()=>{
 let active=false,epoch=0,packet,origin,pixels,eye,base,saved,notice,frames=0,time=0
 let surface,disableGPU=false,previous
 const scale=makeRoadsScale()
 let currentScale=100,cpuSurface,drawn=-1,refreshes=0,measureAt=0,samples=0
 let showMenu=()=>true,chord=false,lastMenu=-Infinity,cursor
 let align=false,seatPose=null,dashElement=null,dashTime=-Infinity,fullDash=false
 function center(){origin=null;align=true;status('View recentered')}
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
  align=true;disableGPU=false;active=true;frames=0;time=performance.now()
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
  if(!active)return
  const pads=navigator.getGamepads?.()||[]
  const both=scale.padInput(pads,now)
  if(both&&!chord)center()
  chord=both
  if(!showMenu()&&!fullDash){if(cursor&&!dashElement)cursor.hidden=true;return}
  if(showMenu())hideDash()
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
  scale.stop();hideDash();align=false;seatPose=null;surface=null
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
   if(next.retry){disableGPU=true;packet=previous;return}
   scale.sync(next.width,next.height)
   packet=next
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
  if(inMenu||fullDash){restore();return r.render(scene,c)}
  if(!packet)return saved?undefined:r.render(scene,c)
  try{
   if(!origin&&!seatPose)align=true
   anchor()
   previous=packet
   const {width:w,height:h,pose:p}=packet
   let gpu=packet.gpu&&!disableGPU
   if(gpu){
    try{
     if(!surface||surface.canvas.width!==2*w||surface.canvas.height!==h){
      const canvas=window.opener.document.querySelector('canvas')
      if(canvas.width!==2*w||canvas.height!==h){canvas.width=2*w;canvas.height=h}
      surface=canvas.getContext('2d',{alpha:false})
     }
     if(!surface)throw Error('GPU surface')
    }catch{disableGPU=true;gpu=false}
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
   head.premultiply(origin).premultiply(c.matrixWorld)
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
   send(gpu?'gpu':pixels)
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
  }catch(e){console.error(e);stop('VR rendering error · '+e.message);r.render(scene,c)}
 }
})()
