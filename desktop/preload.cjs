const {contextBridge,ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('desktop', {
  request:(source,name)=>ipcRenderer.invoke('request',source,name),
  open:name=>ipcRenderer.invoke('open',name),
  save:csv=>ipcRenderer.invoke('save',csv),
  copy:s=>ipcRenderer.invoke('copy',s)
})
