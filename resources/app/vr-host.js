const vrRoot = path.join(process.resourcesPath,'app')
const useOpenXR=!process.argv.includes('--openvr')
const vrLogs=path.join(process.env.LOCALAPPDATA||app.getPath('userData'),'SlowRoadsVR')
fs.mkdirSync(vrLogs,{recursive:true})
const vrLogName=useOpenXR?'OpenXR.log':'SteamVR.log'
const vrSize = [512,640,768,896,1024,1280,1536,1792,2048,2304,2560].includes(+process.env.SR_SIZE) ? +process.env.SR_SIZE : 0
let worker, waiting,width,height
const handFile=path.join(vrLogs,'motion-angles.json')
const handAngles={}
try{
 const saved=JSON.parse(fs.readFileSync(handFile,'utf8'))
 for(let i=0;i<8;i++)if(Number.isInteger(saved[i])&&Math.abs(saved[i])<=90)handAngles[i]=saved[i]
 for(let i=0;i<8;i++){
  const bike=saved['bike'+i]
  if(Number.isInteger(bike)&&bike>=45&&bike<=90&&bike%5===0)handAngles['bike'+i]=bike
  const n=saved['wheel'+i]
  if(Number.isInteger(n)&&n>=90&&n<=270&&n%15===0)handAngles['wheel'+i]=n
 }
}catch{}
function vrStop(){
 resetPanels()
 releaseGPU()
 const child=worker
 worker=null
 if(waiting)waiting(null)
 waiting=null
 if(child)child.stdin.end()
}
app.on('before-quit',vrStop)
ipcMain.handle('roads-vr', (event,data)=>{
 if(event.sender!==mainWindow.webContents || event.senderFrame!==event.sender.mainFrame) return null
 if(data?.cmd==='hand-angle'||data?.cmd==='wheel-range'||data?.cmd==='bike-range'){
  const {profile,degrees}=data
  const bike=data.cmd==='bike-range'
  const wheel=data.cmd==='wheel-range'
  if(!Number.isInteger(profile)||profile<0||profile>7||!Number.isInteger(degrees))return false
  if(bike?(degrees<45||degrees>90||degrees%5!==0):wheel?(degrees<90||degrees>270||degrees%15!==0):Math.abs(degrees)>90)return false
  handAngles[bike?'bike'+profile:wheel?'wheel'+profile:profile]=degrees
  try{
   fs.writeFileSync(handFile+'.tmp',JSON.stringify(handAngles))
   fs.renameSync(handFile+'.tmp',handFile)
   return true
  }catch(e){vrLog('Motion settings: '+e.message);return false}
 }
 if(worker && data==='surface-failed'){
  suspendGPU('renderer surface unavailable')
  return true
 }
 if(worker && data?.cmd==='scale'){
  if(Number.isInteger(data.percent)&&data.percent>=50&&data.percent<=150&&data.percent%5===0)
   vrLog('Render '+data.percent+'% '+Math.round(width*data.percent/100)+'x'+Math.round(height*data.percent/100))
  return true
 }
 if(worker && data==='align'){alignPending=true;return true}
 if(worker && data==='dash-off'){
  if(dashVisible){lastDash=null;dashGeneration++;dashVisible=false;dashBusy=false;dashPending=true}
  return true
 }
 if(worker && data?.cmd==='dash'){return captureDash(event.sender,data)}
 if(data===null){vrStop();return null}
 if(data==='start' && worker)vrStop()
 if(waiting) return null
 return new Promise(resolve=>{
  waiting=resolve
  if(worker&&!copyFailed)flushPanels()
  copyFailed=false
  if(data==='start'){
   const log=fs.openSync(path.join(vrLogs,vrLogName),'a')
   const child=worker=require('child_process').spawn(path.join(vrRoot,useOpenXR?'bridge-xr.exe':'bridge-ui.exe'),
    [useOpenXR?'--openxr':path.join(vrRoot,'openvr_api.dll'),String(vrSize)],{windowsHide:true,stdio:['pipe','pipe',log]})
   fs.closeSync(log)
   gpuOff=false;gpuResume=0;gpuProbe=false;gpuReady=false; width=height=0;let buf=Buffer.alloc(0)
   const fail=()=>{if(child===worker)vrStop()}
   child.on('error',fail).on('exit',fail)
   child.stdin.on('error',fail)
   let calibration=handAngles
   child.stdout.on('data',chunk=>{
    if(worker!==child)return
    buf=Buffer.concat([buf,chunk])
    if(!width&&buf.length>=8){
     width=buf.readUInt32LE();height=buf.readUInt32LE(4)
     if(Math.min(width,height)<384||Math.max(width,height)>4096)return fail()
     buf=buf.subarray(8)
     if(vrSurface&&!vrSurface.isDestroyed()){
      vrSurface.setContentSize(Math.round(width*2/surfaceScale),Math.round(height/surfaceScale))
      gpuReady=true
     }
    }
    if(buf.length===4 && buf.toString()==='FAIL'){
     buf=Buffer.alloc(0);copyFailed=true;gpuFallback('native texture copy failed');return
    }
    if(buf.length===448 && waiting){
     if(heldTexture&&gpuProbe){
      vrLog('GPU transfer restored')
      gpuProbe=false
     }
     releaseGPU()
     if(gpuOff&&gpuReady&&Date.now()>=gpuResume&&vrSurface&&!vrSurface.isDestroyed()){
      gpuOff=false;gpuProbe=true
      vrLog('Retrying GPU transfer')
     }
     const done=waiting
     waiting=null
     done({width,height,calibration,backend:useOpenXR?'OpenXR':'OpenVR',gpu:gpuReady&&!gpuOff,pose:Array.from(new Float32Array(buf.buffer,buf.byteOffset,112))})
     calibration=undefined
     buf=Buffer.alloc(0)
    }
   })
   child.once('spawn',()=>{if(worker!==child)child.kill()})
   child.once('exit',()=>clearInterval(timer))
   const timer=setInterval(()=>{if(child!==worker){clearInterval(timer);child.kill()}},1500)
  }else if(worker && data==='gpu' && gpuReady && !gpuOff){
   gpuRequest=true
   // If Chromium completed a paint just before IPC arrived, request it again.
   gpuRetry=setTimeout(()=>{
    if(gpuRequest&&vrSurface&&!vrSurface.isDestroyed())vrSurface.webContents.invalidate()
   },85)
   gpuTimer=setTimeout(()=>{
    if(!gpuRequest)return
    if(!vrSurface||vrSurface.isDestroyed())return gpuFallback('surface closed')
    vrLog('GPU paint timeout after 2000 ms, requesting another frame')
    vrSurface.webContents.invalidate()
    gpuTimer=setTimeout(()=>{if(gpuRequest)gpuFallback('paint timeout after second 2000 ms wait')},2000)
   },2000)
  }else if(worker && data==='menu'){
   lastDash=null
   const child=worker
   event.sender.capturePage().then(async image=>{
    for(let i=0;i<10 && worker===child && image.isEmpty();i++){
     await new Promise(resolve=>setTimeout(resolve,100))
     if(worker===child)image=await event.sender.capturePage()
    }
    if(worker!==child)return
    if(image.isEmpty())throw Error('Empty game window')
    const scale=image.getScaleFactors()[0]||1
    let {width,height}=image.getSize(scale)
    if(width>4096 || height>4096){
     const factor=Math.min(4096/width,4096/height)
     image=image.resize({width:Math.round(width*factor),height:Math.round(height*factor),quality:'good'})
    }
    const s=image.getScaleFactors()[0]||1
    const size=image.getSize(s)
    const buf=image.toBitmap({scaleFactor:s})
    if(buf.length!==size.width*size.height*4 || !buf.length || Math.max(size.width,size.height)>4096)throw Error('Invalid menu image format')
    const header=Buffer.alloc(8)
    header.writeUInt32LE(size.width);header.writeUInt32LE(size.height,4)
    child.stdin.write(header)
    child.stdin.write(buf)
   }).catch(err=>{if(worker===child){fs.appendFileSync(path.join(vrLogs,vrLogName),String(err)+'\n');vrStop()}})
  }else if(worker && data instanceof Uint8Array && data.length===width*height*8){
   worker.stdin.write(Buffer.alloc(8))
   worker.stdin.write(data)
  }else vrStop()
 })
})

;let surfaceScale=1,vrSurface, gpuReady=false, gpuRequest, heldTexture, gpuTimer, gpuRetry, copyFailed=false, gpuOff=false, gpuResume=0, gpuProbe=false
function vrLog(line){fs.appendFileSync(path.join(vrLogs,vrLogName),line+'\n')}
let preloadId
function vrOpen(options,ready){
 if(!preloadId)preloadId=require('electron').session.defaultSession.registerPreloadScript({type:'frame',filePath:path.join(vrRoot,'vr-preload.js')})
 function normal(){const win=new BrowserWindow(options);ready(win);win.loadURL('app://app/')}
 if(process.env.SR_GPU==='0')return normal()
 const host=vrSurface=new BrowserWindow({show:false,frame:false,webPreferences:{
  offscreen:{useSharedTexture:true},backgroundThrottling:false,sandbox:true,nodeIntegration:false,contextIsolation:true
 }})
 host.webContents.setFrameRate(120)
 host.webContents.setWindowOpenHandler(({url})=>url==='app://app/'&&!mainWindow?
  {action:'allow',overrideBrowserWindowOptions:{...options,webPreferences:{...options.webPreferences,offscreen:false}}}:{action:'deny'})
 let opened=false
 function fallback(){
  if(opened)return
  opened=true
  vrSurface=null
  host.destroy()
  normal()
 }
 const timer=setTimeout(fallback,5000)
 host.webContents.once('did-create-window',win=>{
  opened=true;clearTimeout(timer)
  ready(win)
  win.on('closed',()=>{if(!host.isDestroyed())host.destroy()})
 })
 host.webContents.on('paint',e=>{
  const t=e.texture
  if(!t)return
  const info=t.textureInfo
  const handle=info.handle?.ntHandle
  if(!gpuRequest||!worker||handle?.length!==8||info.visibleRect.width!==width*2||info.visibleRect.height!==height){
   t.release();return
  }
  clearTimeout(gpuTimer);clearTimeout(gpuRetry)
  gpuRequest=false
  heldTexture=t
  const msg=Buffer.alloc(16)
  msg.writeUInt32LE(0xffffffff);msg.writeUInt32LE(process.pid,4)
  handle.copy(msg,8)
  worker.stdin.write(msg)
 })
 host.loadURL('app://app/__vr_surface').then(async()=>{
  surfaceScale=await host.webContents.executeJavaScript("window.devicePixelRatio")||1
  return host.webContents.executeJavaScript("void window.open('app://app/','roadsGame')",true)
 }).catch(fallback)
}
function releaseGPU(){
 clearTimeout(gpuTimer);clearTimeout(gpuRetry)
 gpuRequest=false
 heldTexture?.release()
 heldTexture=null
}
function suspendGPU(reason){
 gpuOff=true
 gpuResume=Date.now()+10000
 gpuProbe=false
 vrLog('GPU unavailable: '+reason+'; CPU transfer, retry in 10 s')
}
function gpuFallback(reason){
 releaseGPU()
 suspendGPU(reason)
 const done=waiting
 waiting=null
 done?.({retry:true})
}

;let lastDash=null
let dashGeneration=0,dashBusy=false,dashPending=null,dashVisible=false,alignPending=false
function resetPanels(){
 lastDash=null;dashGeneration++;dashBusy=false;dashPending=null;dashVisible=false;alignPending=false
}
function panelCommand(code){
 const header=Buffer.alloc(8)
 header.writeUInt32LE(0xfffffffe);header.writeUInt32LE(code,4)
 worker.stdin.write(header)
}
function flushPanels(){
 if(alignPending){panelCommand(1);alignPending=false}
 if(dashPending){
  if(dashPending===true)panelCommand(2)
  else{
   panelCommand(3)
   worker.stdin.write(dashPending.header)
   worker.stdin.write(dashPending.pixels)
  }
  dashPending=null
 }
}
async function captureDash(sender,request){
 if(dashBusy)return
 const {width:w,height:h}=request
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>16384||h>16384)return
 const generation=dashGeneration
 dashBusy=true
 dashVisible=true
 try{
  const top=Math.floor(h*.68)
  let img=await sender.capturePage({x:0,y:top,width:w,height:h-top},{stayAwake:true})
  if(img.isEmpty()&&generation===dashGeneration){
   const full=await sender.capturePage(undefined,{stayAwake:true})
   if(!full.isEmpty()){
    const size=full.getSize(),y=Math.floor(size.height*.68)
    img=full.crop({x:0,y,width:size.width,height:size.height-y})
   }
  }
  if(generation!==dashGeneration||img.isEmpty())return
  const imgOriginal=img
  const factor=img.getScaleFactors()[0]||1
  const size=img.getSize(factor)
  // Two equal captures can reuse the same D3D texture, even as the head moves.
  const source=img.getBitmap({scaleFactor:factor})
  if(lastDash && size.width===lastDash.width && size.height===lastDash.height && source.equals(lastDash.source))return
  if(size.width>2048)img=img.resize({width:2048,quality:'good'})
  const scaleFactor=img.getScaleFactors()[0]||1
  const {width,height}=img.getSize(scaleFactor)
  const pixels=img.toBitmap({scaleFactor})
  if(!width||!height||width>4096||height>4096||pixels.length!==width*height*4)return
  const header=Buffer.alloc(8)
  header.writeUInt32LE(width);header.writeUInt32LE(height,4)
  lastDash={...size,source,image:imgOriginal}
  dashPending={header,pixels}
 }catch(e){vrLog('Dashboard '+e.message)}
 finally{if(generation===dashGeneration)dashBusy=false}
}
