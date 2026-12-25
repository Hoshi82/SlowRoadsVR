'use strict'
const fs=require('node:fs')
const path=require('node:path')
const Module=require('node:module')
const original=path.resolve(process.resourcesPath,'../resources.original/app.asar')
const read=(dir,file)=>fs.readFileSync(path.join(dir,file),'utf8')
function replaceOnce(src,needle,patch){
 const at=src.indexOf(needle)
 if(at<0||src.indexOf(needle,at+needle.length)!==-1)throw Error('Unsupported Slow Roads build (1.0.3 required).')
 return src.slice(0,at)+patch+src.slice(at+needle.length)
}
function prepare(){
 const pkg=JSON.parse(read(original,'package.json'))
 if(pkg.name!=='slowroads'||pkg.version!=='1.0.3'||pkg.main!=='mainmangled.js')
  throw Error('This VR mod supports the Steam release of Slow Roads 1.0.3.')
 const entry=path.join(original,pkg.main)
 const base=path.join(original,'build')
 const html=path.join(base,'index.html')
 const chunks=path.join(base,'_app','immutable','chunks')
 const game=path.join(chunks,'2.ed14bfcb.js')
 const three=path.join(chunks,'normals.7628d54f.js')
 const cache=new Map()
 const pads=file=>fs.readFileSync(file,'utf8').replaceAll('navigator.getGamepads','window.roadsPads')
 cache.set(html,replaceOnce(fs.readFileSync(html,'utf8'),'</body>','<script>\n'+read(__dirname,'index.js')+';\n'+read(__dirname,'vr-view.js')+'\n</script></body>'))
 const mark=',Ce.setBrakeLights(this.braking,'
 const handHook='window.roadsIndex.wheel(this.interiorObjects.steeringWheel,g.isInterior&&!g.inAutodrive,{Mesh:Pt,Geo:xt,Attr:vt,Material:Ps,Vector:w,Matrix:Ke},this.key)'
 const input=require('./setup.cjs').driving(pads(three),replaceOnce)
 const cars=replaceOnce(input,mark,","+handHook+mark)
 const bike='-.52*this.steer/this.tuning.maxSteer*i,'
 cache.set(three,replaceOnce(cars,bike,bike+handHook+','))
 let renderer=replaceOnce(pads(game),'onDashboardOpen(e){','onDashboardOpen(e){this.roadsDashOpen=e;')
 renderer=require('./setup.cjs')(renderer,replaceOnce)
 const frame=renderer.indexOf('renderLive(){')
 const call=renderer.indexOf('this.renderer.render(',frame)
 const end=renderer.indexOf(')',call)
 if(frame<0||call<frame||call-frame>100||end<call||end-call>80)throw Error('Incompatible game camera.')
 renderer=renderer.slice(0,call)+'window.roadsVR(this.renderer,this.renderScene,this.camera,()=>Gt.paused||Gt.blurred||this.showMenu||this.render!==this.renderLive,()=>this.cameraController?.roadsDashOpen)'+renderer.slice(end+1)
 cache.set(game,renderer)
 for(const [name,value] of cache)cache.set(name,Buffer.from(value,'utf8'))
 let source=read(original,pkg.main)
 source=replaceOnce(source,'mainWindow=new BrowserWindow({','vrOpen({show:true,')
 source=replaceOnce(source,'),mainWindow.setMenuBarVisibility',' ,win=>{mainWindow=win;mainWindow.setMenuBarVisibility')
 source=replaceOnce(source,'("will-navigate",(e,t)=>{','("will-navigate",(e,t)=>{if(t==="app://app/")return;')
 source=replaceOnce(source,',mainWindow.loadURL("app://app/")','})')
 source=replaceOnce(source,'const t=new URL(e.url);','const t=new URL(e.url);if(t.pathname==="/__vr_surface")return new Response("<!doctype html><body style=margin:0;overflow:hidden><canvas style=width:100vw;height:100vh;display:block></canvas></body>",{headers:{"Content-Type":"text/html"}});')
 source=replaceOnce(source,'await fs.promises.readFile(n)','(module.vrCache.get(n)||await fs.promises.readFile(n))')
 const mod=new Module(entry,module)
 mod.filename=entry
 mod.paths=Module._nodeModulePaths(original)
 mod.vrCache=cache
 return {mod,source:source+'\n;'+read(__dirname,'vr-host.js'),entry}
}
try{
 const {mod,source,entry}=prepare()
 mod._compile(source,entry)
 mod.loaded=true
}catch(err){
 const {dialog,app}=require('electron')
 dialog.showErrorBox('Slow Roads VR', 'Check that resources.original contains the original app.asar and app.asar.unpacked. See the installation instructions.\n\n'+err.message)
 app.exit(1)
}
