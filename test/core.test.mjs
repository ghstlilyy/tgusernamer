import test from 'node:test'
import assert from 'node:assert/strict'
import {generate, check, csv, fragment, telegram} from '../src/core.js'
const row=(name,status)=>'<tr><td><div class="table-cell-value tm-value">@'+name+'</div><div class="tm-status-unavail">'+status+'</div></td><td class="icon-ton">14</td></tr>'
const contact=name=>'<meta property="og:title" content="Telegram: Contact @'+name+'"><a href="tg://resolve?domain='+name+'" class="tgme_username_link"></a>'
test('patterns, limits and case',()=>{
  assert.deepEqual(generate({input:'@Fi[xz]a#',limit:2}),['fixa0','fixa1'])
  assert.equal(generate({input:'?xy*',limit:500}).length,500)
  assert.deepEqual(generate({mode:'list',input:'News, @news; other1'}),['news','other1'])
  for(const input of ['12345','a__bc','xaba_','xx','[a-z]sane','Язык1','abc'.repeat(11)]) assert.throws(()=>generate({input}))
})
test('sampling without duplicates',()=>{
  for(const input of ['[aab]xy#','*'.repeat(32)]){
    const sample=generate({input,random:true,limit:500})
    assert.equal(new Set(sample).size,input.length===32?500:20)
  }
})
test('match exact row, not similar names or CSS color',()=>{
  for(const [status,kind] of Object.entries({'For sale':'sale','On auction':'sale',Sold:'nft',Taken:'taken',Unavailable:'verify',Unexpected:'unknown'})){
    const r=fragment(row('abcde2','Sold')+row('abcde',status),'abcde')
    assert.equal(r.kind,kind)
    if(kind==='sale')assert.equal(r.price,'14')
  }
  assert.equal(fragment(row('abcde2','Sold'),'abcde').kind,'unknown')
})
test('ambiguous and blocked responses never count as free',async()=>{
  for(const s of ['','not found',contact('other')]) assert.equal(telegram(s,'abcde').kind,'unknown')
  assert.equal(telegram(contact('news'),'news').kind,'unknown')
  assert.equal(telegram('<div class="tgme_page_title">Test</div>','abcde').kind,'taken')
  assert.equal((await check('abcde',()=>({status:429}))).stop,true)
  assert.equal((await check('abcde',()=>{throw Error('offline')})).kind,'unknown')
  const good=await check('abcde',source=>({status:200,data:source==='fragment'?row('abcde','Unavailable'):contact('abcde')}))
  assert.equal(good.kind,'free')
  assert.match(csv([good]),/предположительно/)
})
