import {callingCodes,isLookupNumber} from './phone.js'
import {Records} from './records.js'
const $=s=>document.querySelector(s)
const icons={
 phone:'M6 3h3l2 5-3 2q2 4 6 6l2-3 5 2v3q0 3-3 3C10 20 4 14 3 6q0-3 3-3Z',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2.2q-2 1-2 2.8M12 17h.01',
 left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',
 copy:'M9 9h12v12H9zM5 15H3V3h12v2',
 person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2q0-5 8-5t8 5v2',
 pin:'M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 other:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'
}
function icon(key){
 const i=document.createElement('i')
 i.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>'
 return i
}
document.querySelectorAll('[data-icon]').forEach(i=>i.replaceWith(icon(i.dataset.icon)))
function add(parent,tag,value='',cls=''){
 const el=document.createElement(tag)
 el.className=cls
 el.textContent=value
 parent.append(el)
 return el
}
let records=new Records(),busy=true,preview=false
const card=$('article'), input=$('input'), code=$('#code')
for(const prefix of callingCodes){
 if(prefix!=='+91')code.add(new Option(prefix,prefix))
}
function updateSearch(){
 $('#search').disabled=busy||!isLookupNumber(code.value+input.value)
}
input.oninput=()=>{
 const digits=input.value.replace(/\D/g,'').slice(0,10)
 if(input.value!==digits)input.value=digits
 updateSearch()
}
code.onchange=updateSearch
const groups=[
 ['phone','Contact details',['Mobile phone','Email','Telephone','Phone']],
 ['person','Personal details',['Date of birth','Father’s name','Registration date']],
 ['pin','Address details',['Address','City','State','Postal code','Country']],
 ['other','Additional details',[]]
]
function notice(value=''){
 $('#notice').hidden=!value
 $('#notice').textContent=value
}
function render(){
 const {index,items,more,cursor}=records
 const fields=items[index]
 $('#prev').disabled=busy||!index
 $('#next').disabled=busy||!more
 updateSearch()
 $('#count').textContent=fields?'Record '+(index+1)+' of '+items.length+(cursor?'+':''):''
 card.replaceChildren()
 if(!fields){
   const empty=add(card,'div','','empty')
   empty.append(icon('search'))
   add(empty,'h2',busy&&!$('#notice').hidden?'Portal unavailable':busy?'Searching…':cursor?'No fields on this page':'No records to display')
   add(empty,'p',cursor?'Select Next to check the next page.':'Search for a customer by phone number.')
   return
 }
 const map=new Map()
 for(const [key,value] of fields){
   if(!map.has(key))map.set(key,[])
   map.get(key).push(value)
 }
 const take=key=>{const value=map.get(key)?.join(' · ');map.delete(key);return value}
 const name=take('Full name')||'Customer record',status=take('Status'),type=take('Type')
 const head=add(card,'div','','row head')
 add(head,'span',name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase(),'avatar')
 const info=add(head,'div','','info')
 const title=add(info,'div','','row')
 add(title,'h2',name)
 if(status)add(title,'span',status,status.toLowerCase()==='active'?'active':'status')
 if(type)add(info,'p',type)
 const copy=add(head,'button','Copy record','copy')
 copy.setAttribute('aria-label','Copy record')
 copy.prepend(icon('copy'))
 copy.onclick=async()=>{
   try{
     await navigator.clipboard.writeText(fields.map(f=>f.join(': ')).join('\n'))
     copy.textContent='Copied'
     copy.prepend('✓')
     setTimeout(()=>copy.replaceChildren(icon('copy'),'Copy record'),1600)
   }catch{notice('Clipboard unavailable. Select the text to copy it manually.')}
 }
 for(const [key,label,keys] of groups){
   const shown=keys.length?keys.filter(k=>map.has(k)):[...map.keys()]
   if(!shown.length)continue
   const section=add(card,'section')
   add(section,'h3',label).prepend(icon(key))
   const grid=add(section,'dl')
   for(const k of shown){
     const values=map.get(k)
     map.delete(k)
     const cell=add(grid,'div','',k==='Address'?'wide':'')
     add(cell,'dt',k)
     for(const v of values)add(cell,'dd',v)
   }
 }
}
async function request(path,body){
 const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'Request failed. Please try again.')
 return data
}
async function run(action){
 if(busy)return
 busy=true
 notice()
 render()
 try{await action()}catch(e){notice(e.message)}finally{busy=false;render()}
}
$('form').onsubmit=e=>{
 e.preventDefault()
 if(busy)return
 const message=code.value+input.value
 if(!isLookupNumber(message))return notice('Enter exactly 10 digits.')
 records=new Records()
 run(async()=>{
   records.append(await request('message',{message,pageLimit:1}))
   if(preview)notice('Demo mode shows the same fictional records for every search.')
   else if(!records.items.length)notice('No matching fields found.')
 })
}
$('#prev').onclick=()=>{records.index--;notice();render()}
$('#next').onclick=()=>run(async()=>{
 notice('Loading next record…')
 const count=await records.next(cursor=>request('page',{cursor}))
 notice(count===0?'No additional fields found on this page.':'')
})
$('#help').onclick=()=>$('dialog').showModal()
$('#close').onclick=()=>$('dialog').close()
$('#search').disabled=true
const mode=$('#mode')
try{
 const response=await fetch('/api/mode',{cache:'no-store'})
 const config=await response.json().catch(()=>null)
 if(!response.ok || typeof config?.preview!=='boolean'){
   mode.textContent=response.status===401?'Sign in required':response.status===503?'Setup required':'Unavailable'
   throw Error(config?.error||'Could not verify the portal mode.')
 }
 preview=config.preview
 if(preview){input.value='0000000000';records.append(await request('message',{message:'+910000000000',pageLimit:1}))}
 mode.textContent=preview?'Demo mode':'API mode'
 busy=false
}catch(e){
 if(mode.textContent==='Checking…')mode.textContent='Unavailable'
 mode.dataset.error='true'
 notice(e.message+' Refresh to retry.')
}
render()
