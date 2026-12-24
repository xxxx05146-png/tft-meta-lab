const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktop',{
  keys:on=>ipcRenderer.invoke('keys',on),
  toggle:(id,open)=>ipcRenderer.send('panel',id,open),
  hide:()=>ipcRenderer.send('hide'),
  refresh:()=>ipcRenderer.send('refresh-panels'),
  listen:fn=>ipcRenderer.on('redraw',()=>fn())
});
