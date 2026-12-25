'use strict'
// Poll only during the first-run panel. Require neutral controls on entry,
// on return from VR settings and after each press of the confirm button.
function firstSetup(nav,focus){
 let armed=false,pressed=false,last='',repeat=0
 return function(pads,now,blocked){
  if(blocked){armed=false;last='';return}
  let direction='',confirm=false,neutral=true,connected=false
  for(const pad of pads){
   if(!pad)continue
   connected=true
   const down=i=>!!pad.buttons[i]?.pressed
   const x=pad.axes[0]||0,y=pad.axes[1]||0
   confirm=confirm||down(0)
   if(down(12))direction='uiUp'
   else if(down(13))direction='uiDown'
   else if(down(14))direction='uiPrev'
   else if(down(15))direction='uiNext'
   else if(Math.max(Math.abs(x),Math.abs(y))>.58)
    direction=Math.abs(x)>Math.abs(y)?(x<0?'uiPrev':'uiNext'):(y<0?'uiUp':'uiDown')
   if(Math.max(Math.abs(x),Math.abs(y))>.32||direction||confirm)neutral=false
  }
  if(!connected){armed=false;last='';return}
  if(!armed){armed=neutral;pressed=confirm;return}
  const click=confirm&&!pressed
  pressed=confirm
  if(direction){
   if(last!==direction||now>=repeat){
    repeat=now+(last===direction?230:480)
    last=direction
    focus()
    nav[direction]()
   }
  }else if(neutral)last=''
  else if(click&&!last){focus();nav.uiA()}
 }
}
function patch(src,one){
 const begin=src.indexOf('function JI('),end=src.indexOf('class xI ',begin)
 if(begin<0||end<=begin)throw Error('Missing first-run component')
 let ui=src.slice(begin,end)
 ui=one(ui,'let o=-1,a=[]','let o=0,a=[]')
 ui=one(ui,'a[o].click(),De.confirm()','o===l.Continue?a[o]?.click():o>=l.Wheel?a[o]?.uiA?.():a[o]?.uiNext?.(),De.confirm()')
 ui=one(ui,'a[o].uiNext()','a[o]?.uiNext?.()')
 ui=one(ui,'a[o].uiPrev()','a[o]?.uiPrev?.()')
 ui=one(ui,'Fe.registerContext(r),Ts.addListener','Fe.registerContext(r),window.roadsFirstSetup=('+firstSetup.toString()+')(r,()=>ch.set(!0)),Ts.addListener')
 ui=one(ui,'()=>{Ts.removeListener','()=>{window.roadsFirstSetup=null,Fe.gpCleared=!1,Ts.removeListener')
 let code=src.slice(0,begin)+ui+src.slice(end)
 code=one(code,'let t=e[At.controllerIndex];t||','let t=window.roadsSelect(e,At.controllerIndex);t||')
 // The hardware-wheel preset disables stick navigation. Allow it only
 // for our virtual pad, keeping the game's normal menu debouncing.
 code=one(code,'!t.isWheel&&Ts.joystickNavigation&&','!t.isWheel&&(Ts.joystickNavigation||t.roadsIndex)&&')
 return one(code,'L(this,"updateGamepad",()=>{var i;if(!this.hasFocus','L(this,"updateGamepad",()=>{var i;if(window.roadsFirstSetup||!this.hasFocus')
}
module.exports=patch
module.exports.firstSetup=firstSetup
module.exports.driving=function(src,one){
 // Suppress only right-stick look in VR. Keep button clicks and custom driving bindings.
 const axis='let n=i.axes[this.c.index]||0;'
 src=one(src,axis,'if(window.roadsVRActive?.()&&!i.isWheel&&(this.c.index===2||this.c.index===3)&&(e==="CameraLeft"||e==="CameraRight"||e==="CameraUp"||e==="CameraDown")){this.gamepadHeld[e]=false;return}'+axis)
 // Virtual input never changes the selected physical controller index.
 src=one(src,'if(lt.controllerIndexWasSet){let i=t[lt.controllerIndex];',
  'if(window.roadsIndex.connected())this.hasGamepadInput=!0;else if(lt.controllerIndexWasSet){let i=t[lt.controllerIndex];')
 src=one(src,'_s=Co[lt.controllerIndex],this.doUnlockGamepad',
  '_s=window.roadsSelect(Co,lt.controllerIndex,lt.directSteer),_s?.roadsIndex&&(Pc=Ed),this.doUnlockGamepad')
 src=one(src,'_s=(e=window.roadsPads)==null?void 0:e.call(navigator)[lt.controllerIndex],_s&&',
  '_s=window.roadsSelect(window.roadsPads(),lt.controllerIndex),Pc=_s?.roadsIndex?Ed:lt.mapping,_s&&')
 return src
}

