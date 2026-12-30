import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {readFile, writeFile, readdir} from 'node:fs/promises'
import sharp from 'sharp'
const os=process.argv[2]
if(!['android','ios'].includes(os)) throw Error('Expected android or ios')
execFileSync(process.execPath,['node_modules/@capacitor/cli/bin/capacitor',existsSync(os)?'sync':'add',os],{stdio:'inherit'})
const version=JSON.parse(await readFile('package.json')).version
const code=Number(process.env.GITHUB_RUN_NUMBER || 1)
const color='#61e3ba'
const icon=size=>sharp('dist/icon.png').resize(size,size).flatten({background:color})
async function splash(path){
  const {width,height}=await sharp(path).metadata()
  const size=Math.round(Math.min(width,height)*0.18)
  const input=await sharp('dist/icon.png').resize(size,size).toBuffer()
  await sharp({create:{width,height,channels:3,background:'#0d1016'}}).composite([{input}]).png().toFile(path)
}
if(os==='ios'){
  const assets='ios/App/App/Assets.xcassets/'
  await icon(1024).png().toFile(assets+'AppIcon.appiconset/AppIcon-512@2x.png')
  for(const file of await readdir(assets+'Splash.imageset')) if(file.endsWith('.png')) await splash(assets+'Splash.imageset/'+file)
  const project='ios/App/App.xcodeproj/project.pbxproj'
  await writeFile(project,(await readFile(project,'utf8')).replace(/MARKETING_VERSION = [^;]+;/g,'MARKETING_VERSION = '+version+';').replace(/CURRENT_PROJECT_VERSION = \d+;/g,'CURRENT_PROJECT_VERSION = '+code+';'))
}else{
  const path='android/app/build.gradle'
  await writeFile(path,(await readFile(path,'utf8')).replace(/versionCode \d+/,'versionCode '+code).replace(/versionName "[^"]+"/,'versionName "'+version+'"'))
  const res='android/app/src/main/res/'
  const bg=res+'values/ic_launcher_background.xml'
  await writeFile(bg,(await readFile(bg,'utf8')).replace('#FFFFFF',color))
  for(const dir of await readdir(res)){
    if(dir.startsWith('mipmap-') && !dir.includes('anydpi')){
      for(const file of await readdir(res+dir)){
        if(!file.endsWith('.png')) continue
        const dst=res+dir+'/'+file
        const {width}=await sharp(dst).metadata()
        if(file.includes('foreground')){
          const pad=Math.round(width*.21)
          await icon(width-2*pad).extend({top:pad,bottom:pad,left:pad,right:pad,background:color}).toFile(dst)
        }else await icon(width).toFile(dst)
      }
    }
    const file=res+dir+'/splash.png'
    if(existsSync(file)) await splash(file)
  }
}
