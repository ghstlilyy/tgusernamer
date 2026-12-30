const { app, BrowserWindow, ipcMain, shell, dialog, clipboard } = require('electron')
const { writeFile } = require('node:fs/promises')
const path = require('node:path')
function endpoint(source,name){
  if(typeof name!=='string' || !/^[a-z][a-z0-9_]{3,31}$/.test(name)) throw Error('Invalid name')
  if(source==='fragment') return 'https://fragment.com/?query='+name
  if(source==='telegram') return 'https://t.me/'+name
  throw Error('Invalid source')
}
ipcMain.handle('request', async (_,source,name)=>{
  const response = await fetch(endpoint(source,name), {
    headers:{'Accept-Language':'en-US,en;q=0.8'}, signal:AbortSignal.timeout(14000), redirect:'error'
  })
  return {status:response.status, data:response.ok ? await response.text() : ''}
})
ipcMain.handle('open', (_,name)=>shell.openExternal(endpoint('fragment',name)))
ipcMain.handle('copy', (_,s)=>clipboard.writeText(s))
ipcMain.handle('save', async (_,csv)=>{
  const {canceled,filePath}=await dialog.showSaveDialog({defaultPath:'tgusernamer.csv', filters:[{name:'CSV',extensions:['csv']}]})
  if(!canceled) await writeFile(filePath,csv)
  return !canceled
})
function createWindow(){
  const win = new BrowserWindow({width:1210,height:824,minWidth:380,minHeight:610,
    backgroundColor:'#0d1016',autoHideMenuBar:true,icon:path.join(__dirname,'../dist/icon.png'),
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',e=>e.preventDefault())
  win.webContents.session.setPermissionRequestHandler((_,__,cb)=>cb(false))
  win.loadFile(path.join(__dirname,'../dist/index.html'))
}
app.whenReady().then(()=>{
  createWindow()
  app.on('activate',()=>{if(!BrowserWindow.getAllWindows().length) createWindow()})
})
app.on('window-all-closed',()=>{if(process.platform!=='darwin') app.quit()})
