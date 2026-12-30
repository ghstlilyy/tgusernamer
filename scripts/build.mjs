import {build} from 'esbuild'
import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises'
import sharp from 'sharp'
await mkdir('dist',{recursive:true})
await build({entryPoints:['src/app.js'],outdir:'dist',bundle:true,target:['safari15','chrome96'],
  minify:true,loader:{'.woff2':'file'},legalComments:'eof'})
await copyFile('src/index.html','dist/index.html')
await copyFile('art/icon.svg','dist/icon.svg')
await copyFile('node_modules/@fontsource-variable/manrope/LICENSE','dist/Manrope-LICENSE.txt')
await sharp('art/icon.svg',{density:720}).resize(1024,1024).png().toFile('dist/icon.png')
const licenses=await Promise.all(['lucide','htmlparser2','@capacitor/core'].map(async name=>{
  for(const path of ['LICENSE','LICENSE.md','LICENSE.txt']){
    try{return name+'\n'+await readFile('node_modules/'+name+'/'+path,'utf8')}catch{}
  }
  return name
}))
await writeFile('dist/credits.txt',licenses.join('\n\n'))
