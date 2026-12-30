import '@fontsource-variable/manrope/index.css'
import './style.css'
import {createIcons,createElement,CircleHelp,SlidersHorizontal,Braces,List,Search,Copy,Download,ArrowDownAZ,AtSign,Info,X,Square,ArrowUpRight,CircleCheck,Diamond,Tag,LockKeyhole} from 'lucide'
import {labels,generate,check,csv} from './core.js'
import {platform,desktop} from './platform.js'
const $ = id=>document.getElementById(id)
const node = (tag,cls,text)=>{
  const e=document.createElement(tag)
  if(cls) e.className=cls
  if(text!=null) e.textContent=text
  return e
}
createIcons({icons:{CircleHelp,SlidersHorizontal,Braces,List,Search,Copy,Download,ArrowDownAZ,AtSign,Info,X}})
let mode='mask', names=[], rows=[], visible=[], filter='all', sorted=false, active=false, run=0, timer
const types=['free','nft','sale','taken']
const icons=[CircleCheck,Diamond,Tag,LockKeyhole]
const short=['Незанятые*','В NFT','В продаже','Заняты']
const badges={free:'Вероятно свободно',nft:'В NFT',sale:'В продаже',taken:'Занято, не NFT',unknown:'Не определено'}
const details={'On auction':'Аукцион','For sale':'Прямая продажа','Taken':'Обычное имя','Sold':'Коллекционное имя'}
function notify(message){
  clearTimeout(timer)
  $('toast').textContent=message
  $('toast').hidden=false
  timer=setTimeout(()=>$('toast').hidden=true,2500)
}
function preview(){
  try{
    names=generate({mode,input:$(mode==='mask'?'expression':'batch').value,limit:Number($('limit').value),random:$('random').checked})
    $('count').textContent='К проверке · '+names.length
    $('examples').textContent=names.slice(0,3).map(n=>'@'+n).join('   ')+(names.length>3?'   …':'')
  }catch(e){
    names=[]
    $('count').textContent='Проверьте ввод'
    $('examples').textContent=e.message
  }
  $('examples').classList.toggle('error',!names.length)
  $('run').disabled=!names.length
}
for(const m of ['mask','list']) $(m).onclick=()=>{
  mode=m
  $('pattern').hidden=m!=='mask'
  $('names').hidden=m!=='list'
  $('limit').disabled=m==='list'
  for(const tab of ['mask','list']) $(tab).classList.toggle('selected',tab===m)
  preview()
}
$('example').onclick=()=>{
  $('batch').value='durov\nnews\ntelegram\norbitx9137\nalinoroozighafel'
  preview()
}
$('options').oninput=preview
for(const button of document.querySelectorAll('[data-insert]')) button.onclick=()=>{
  const input=$('expression')
  input.focus()
  input.setRangeText(button.dataset.insert,input.selectionStart,input.selectionEnd,'end')
  preview()
}
function choose(kind){
  filter=filter===kind?'all':kind
  render()
}
types.forEach((type,i)=>{
  const b=node('button','tile '+type)
  b.id=type
  b.title=labels[type]
  b.append(createElement(icons[i]),node('strong',null,'0'),node('span',null,short[i]))
  b.onclick=()=>choose(type)
  $('filters').append(b)
})
$('all').onclick=()=>choose('all')
$('unknown').onclick=()=>choose('unknown')
$('sort').onclick=()=>{sorted=!sorted;render()}
$('help').onclick=()=>$('guide').showModal()
$('close').onclick=()=>$('guide').close()
async function copy(text){
  try{await platform.copy(text);notify('Скопировано')}catch{notify('Буфер обмена недоступен')}
}
$('copy').onclick=()=>copy(visible.map(r=>'@'+r.name).join('\n'))
$('save').onclick=async()=>{
  try{if(await platform.save(csv(visible))) notify(desktop?'CSV сохранён':'CSV подготовлен')}
  catch{notify('Экспорт не выполнен')}
}
function entry(r){
  const line=node('div','entry '+r.kind)
  const link=node('button','user')
  const title=node('strong',null,'@'+r.name)
  title.append(createElement(ArrowUpRight))
  link.append(title,node('small',null,(details[r.detail]||r.detail)+(r.price?' · '+r.price+' TON':'')))
  link.onclick=()=>platform.open(r.name).catch(()=>notify('Не удалось открыть Fragment'))
  const copyOne=node('button','mini')
  copyOne.title='Скопировать @'+r.name
  copyOne.append(createElement(Copy))
  copyOne.onclick=()=>copy('@'+r.name)
  line.append(link,node('span','badge',badges[r.kind]),copyOne)
  return line
}
function render(){
  $('total').textContent=rows.length
  for(const t of types){
    $(t).querySelector('strong').textContent=rows.filter(r=>r.kind===t).length
    $(t).classList.toggle('current',filter===t)
    $(t).setAttribute('aria-pressed',String(filter===t))
  }
  const unknown=rows.filter(r=>r.kind==='unknown').length
  $('unknown').hidden=!unknown
  $('unknown').textContent='Неясно · '+unknown
  $('tools').hidden=!rows.length
  for(const t of ['all','unknown']) $(t).classList.toggle('on',filter===t)
  $('sort').classList.toggle('on',sorted)
  visible=rows.filter(r=>filter==='all'||filter===r.kind)
  if(sorted) visible.sort((a,b)=>a.name.localeCompare(b.name))
  $('save').disabled=$('copy').disabled=!visible.length
  $('empty').hidden=!!visible.length
  $('radar').classList.toggle('scanning',active)
  $('emptyTitle').textContent=active?'Ищем совпадения':filter==='all'?'Здесь появятся имена':'В этой категории пока пусто'
  $('emptyText').textContent=filter!=='all'?'Нажмите на категорию ещё раз, чтобы снять фильтр':active?'Проверяем ответы Fragment':'Задайте правила и начните поиск'
  $('items').replaceChildren(...visible.map(entry))
}
function finish(message){
  run++
  active=false
  $('state').textContent=message+' · '+rows.length+' из '+$('bar').max
  $('run').replaceChildren(createElement(Search),'Начать поиск')
  $('run').classList.remove('stop')
  $('options').disabled=false
  render()
}
$('rules').onsubmit=async e=>{
  e.preventDefault()
  if(active){finish('Остановлено');return}
  if(!names.length) return
  const id=++run, queue=names.slice()
  active=true
  filter='all'
  rows=[]
  $('options').disabled=true
  $('run').replaceChildren(createElement(Square),'Остановить')
  $('run').classList.add('stop')
  $('progress').hidden=false
  $('bar').max=queue.length
  $('bar').value=0
  render()
  for(const name of queue){
    if(id!==run) return
    $('state').textContent='Проверяем @'+name+' · '+rows.length+' из '+queue.length
    const result=await check(name,platform.request)
    if(id!==run) return
    rows.push(result)
    $('bar').value=rows.length
    render()
    if(result.stop){finish('Лимит сервиса, повторите позже');return}
    if(rows.length<queue.length) await new Promise(resolve=>setTimeout(resolve,1250))
  }
  finish('Готово')
}
preview()
render()
