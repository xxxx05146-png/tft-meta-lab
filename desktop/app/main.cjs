const {app, BrowserWindow, globalShortcut, ipcMain, screen, session} = require('electron');
const path = require('node:path');
let main;
const floats={}, registered={};
const windows=['board','items'];
function create(options,view){
  const win=new BrowserWindow({...options, show:false, backgroundColor:'#0d1320', autoHideMenuBar:true,
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,preload:path.join(__dirname,'preload.cjs')}});
  win.setMenu(null);
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.loadFile('index.html',{query:{view}});
  return win;
}
function toggle(id,open=false) {
  if(!windows.includes(id))return;
  const win=floats[id];
  if(win&&!win.isDestroyed()){
    if(win.isVisible()&&!open)win.hide();else win.showInactive();
    return;
  }
  const area=screen.getDisplayMatching(main.getBounds()).workArea;
  const width=Math.min(420,area.width), height=Math.min(area.height-64,id==='board'?425:565);
  const panel=create({width,height,minWidth:345,minHeight:235,frame:false,alwaysOnTop:true,
    skipTaskbar:true,x:id==='board'?area.x+16:area.x+area.width-width-16,y:area.y+48},id);
  floats[id]=panel;
  panel.setAlwaysOnTop(true,'floating');
  panel.once('ready-to-show',()=>panel.showInactive());
  panel.on('closed',()=>delete floats[id]);
}
function shortcuts(enabled) {
  globalShortcut.unregisterAll();
  windows.forEach((id,i)=>{
    registered[id]=enabled&&globalShortcut.register(i?'Alt+W':'Alt+Q',()=>toggle(id));
  });
  return registered;
}
if(!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',()=>{ if(main&&!main.isDestroyed()){if(main.isMinimized())main.restore();main.show();main.focus()} });
  app.whenReady().then(()=>{
    session.defaultSession.setPermissionRequestHandler((_wc,_perm,cb)=>cb(false));
    ipcMain.handle('keys',(ev,on)=>ev.sender===main.webContents?shortcuts(Boolean(on)):null);
    ipcMain.on('panel',(ev,id,open)=>{if(ev.sender===main.webContents)toggle(id,open===true)});
    ipcMain.on('hide',ev=>{const w=BrowserWindow.fromWebContents(ev.sender);if(w&&w!==main)w.hide()});
    ipcMain.on('refresh-panels',ev=>{
      if(ev.sender===main.webContents)for(const win of Object.values(floats))win.webContents.send('redraw');
    });
    const size=screen.getPrimaryDisplay().workAreaSize;
    main=create({width:Math.min(1360,size.width),height:Math.min(870,size.height),
      minWidth:Math.min(970,size.width),minHeight:Math.min(640,size.height)},'main');
    main.once('ready-to-show',()=>main.show());
    main.on('closed',()=>app.quit());
  });
  app.on('will-quit',()=>globalShortcut.unregisterAll());
}
