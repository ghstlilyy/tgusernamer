import {check} from '../src/core.js'
const request=async (source,name)=>{
  const response=await fetch((source==='fragment'?'https://fragment.com/?query=':'https://t.me/')+name,{
    signal:AbortSignal.timeout(15000),headers:{'Accept-Language':'en-US,en;q=0.8'},redirect:'error'
  })
  return {status:response.status,data:await response.text()}
}
const args=process.argv.slice(2)
for (const name of args.length?args:['durov','news','telegram','zzmntqo41kfdvx','alinoroozighafel']){
  const result=await check(name,request)
  console.log(result)
  if(result.stop)break
  await new Promise(r=>setTimeout(r,1300))
}
