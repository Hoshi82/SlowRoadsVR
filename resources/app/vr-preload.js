const {contextBridge,ipcRenderer}=require('electron')
if (location.protocol==='app:' && location.hostname==='app' && location.pathname==='/') {
  contextBridge.exposeInMainWorld('roadsBridge',data=>ipcRenderer.invoke('roads-vr',data))
}
