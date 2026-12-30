import {parseDocument, DomUtils as dom} from 'htmlparser2'

export const labels = {
  free: 'Незанятые', nft: 'Конвертированы в NFT', sale: 'В продаже',
  taken: 'Заняты, не NFT', unknown: 'Не определено'
}
const letters = 'abcdefghijklmnopqrstuvwxyz', digits = '0123456789'
const assert = (ok, msg) => {if (!ok) throw new Error(msg)}
export const valid = name => /^[a-z][a-z0-9_]{2,30}[a-z0-9]$/.test(name) && !name.includes('__')
export function generate({mode, input, limit=50, random=false}) {
  assert(Number.isInteger(limit) && limit >= 1 && limit <= 500, 'Лимит от 1 до 500 имён')
  const s = input.trim().toLowerCase()
  if (mode === 'list') {
    const names = [...new Set(s.split(/[\s,;]+/).filter(Boolean).map(n=>n.replace(/^@/,'')))]
    assert(names.length, 'Введите хотя бы одно имя')
    const bad = names.filter(n=>!valid(n))
    assert(!bad.length, 'Проверьте имена (4–32 символа): '+bad.slice(0,3).join(', ').slice(0,108))
    assert(names.length<=500,'Вставьте до 500 уникальных имён')
    return names
  }
  const mask = s.replace(/^@/,'')
  const groups = mask.match(/\[[a-z0-9]+\]|[a-z0-9_?#*]/g) || []
  assert(groups.join('') === mask, 'Допустимы a–z, 0–9, _, ?, #, * и наборы вида [abc]')
  assert(groups.length >= 4 && groups.length <= 32, 'В имени должно быть от 4 до 32 символов')
  assert(!mask.includes('__') && !mask.endsWith('_'), 'Уберите двойное или последнее подчёркивание')
  const sets = groups.map((token,i)=>{
    const choice = ({'?':letters, '#':digits, '*':letters+digits})[token] || token.replace(/[[\]]/g,'')
    const symbols = [...new Set(choice)].filter(c=>i || letters.includes(c))
    assert(symbols.length, 'Имя должно начинаться с буквы')
    return symbols
  })
  let size = sets.reduce((n,set)=>n*BigInt(set.length),1n)
  const result = []
  // Partial Fisher-Yates shuffle over indices; never materialize the full space.
  const swaps = new Map()
  for(let i=0n; i<size && result.length<limit; i++){
    const j = random ? i + BigInt(Math.floor(Math.random()*Number(size-i))) % (size-i) : i
    let index = swaps.get(j) ?? j
    swaps.set(j,swaps.get(i) ?? i)
    let name = ''
    for(let k=sets.length-1;k>=0;k--){
      const radix=BigInt(sets[k].length)
      name=sets[k][Number(index%radix)] + name
      index/=radix
    }
    result.push(name)
  }
  return result
}
const has = (e,c) => e.attribs.class?.split(/\s+/).includes(c)
const getText = el => el ? dom.textContent(el).trim().replace(/\s+/g,' ') : ''
const find = (root,p) => dom.findOne(p,root.children)
export function fragment(html,name) {
  const page=parseDocument(html)
  for(const row of dom.findAll(e=>e.name==='tr',page.children)){
    const user = find(row,e=>has(e,'table-cell-value') && has(e,'tm-value'))
    if(getText(user).toLowerCase()!=='@'+name) continue
    const status = getText(find(row,e=>e.attribs.class?.split(/\s+/).some(c=>c.startsWith('tm-status-'))))
    const price = getText(find(row,e=>has(e,'icon-ton')))
    const kind = new Map([['Sold','nft'], ['Taken','taken'], ['On auction','sale'], ['For sale','sale'], ['Unavailable','verify']]).get(status)
    if(kind) return {kind, detail:status, price:kind==='sale' && /^[0-9,. ]+$/.test(price) ? price : ''}
  }
  return {kind:'unknown',detail:'Нет точного ответа Fragment'}
}
export function telegram(html,name){
  const page=parseDocument(html)
  const title = getText(find(page,e=>has(e,'tgme_page_title')))
  if(title) return {kind:'taken',detail:'Есть профиль в Telegram, NFT не обнаружен'}
  const generic = find(page,e=>e.name==='meta' && e.attribs.property==='og:title')?.attribs.content
  const link = find(page,e=>has(e,'tgme_username_link'))?.attribs.href
  if(name.length>=5 && generic?.toLowerCase()==='telegram: contact @'+name &&
     link?.toLowerCase()==='tg://resolve?domain='+name)
    return {kind:'free',detail:'Вероятно свободно · профиль не найден, возможен резерв'}
  return {kind:'unknown',detail:name.length<5?'Короткое имя может быть зарезервировано':'Нет точного ответа Telegram'}
}
export async function check(name,request){
  assert(valid(name),'Недопустимое имя')
  try{
    const read = async source=>{
      const {status,data}=await request(source,name)
      if(status!==200 || typeof data!=='string') throw new Error(String(status))
      return data
    }
    let r = fragment(await read('fragment'),name)
    if(r.kind==='verify') r=telegram(await read('telegram'),name)
    return {name,...r}
  } catch(e) {
    const code = String(e.message)
    const stop = ['429','403'].includes(code)
    return {name,kind:'unknown',stop,detail: stop?'Доступ ограничен ('+code+'). Повторите позже.':
       (/^\d{3}$/.test(code)?'HTTP '+code:'Ошибка сети или тайм-аут')}
  }
}
export function csv(rows){
  const quote = value=>'"'+String(value).replaceAll('"','""')+'"'
  return '\uFEFF'+[['Имя','Категория','Подробности','TON','Fragment'],...rows.map(r=>[
    r.name,labels[r.kind]+(r.kind==='free'?' (предположительно)':''),r.detail,r.price||'','https://fragment.com/?query='+r.name
  ])].map(row=>row.map(quote).join(';')).join('\r\n')
}
