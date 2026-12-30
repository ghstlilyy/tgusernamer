import { CapacitorHttp } from '@capacitor/core'
import { Browser } from '@capacitor/browser'
import { Clipboard } from '@capacitor/clipboard'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { invoke, isTauri } from '@tauri-apps/api/core'
const fragment = 'https://fragment.com/?query='
export const desktop = isTauri()
export const platform = desktop ? {
  request:(source,name)=>invoke('request',{source,name}),
  open:name=>invoke('open_fragment',{name}),
  copy:text=>invoke('copy_names',{text}),
  save:data=>invoke('save_csv',{data})
} : {
  request:(source,name)=>CapacitorHttp.get({
    url:(source==='fragment'?fragment:'https://t.me/')+name,
    headers:{'Accept-Language':'en-US,en;q=0.8'}, responseType:'text',
    connectTimeout:10000, readTimeout:14000, disableRedirects:true
  }),
  open:name=>Browser.open({url:fragment+name}),
  copy:text=>Clipboard.write({string:text}),
  async save(data){
    const {uri}=await Filesystem.writeFile({directory:Directory.Cache,path:'tgusernamer.csv',data,encoding:Encoding.UTF8})
    await Share.share({title:'tgusernamer',files:[uri]})
    return true
  }
}
