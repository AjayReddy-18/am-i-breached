import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {Records,parseRecords} from './public/records.js'
import {demo} from './demo.js'

test('filters noise, preserves repeated fields, colons and leading zeros',()=>{
  const messages=['Results\nEmail:   \n📞Telephone: 0000\n🏘️Adres: One\n🏘️Adres: Two\n🇺🇸Stat: Test\nOther: 12:30\nhttps://example.org','No matches']
  assert.deepEqual(parseRecords({messages,response:messages.join('\n')}),[
    [['Telephone','0000'],['Address','One'],['Address','Two'],['State','Test'],['Other','12:30']]
  ])
})
test('bot footers never become records or fields on initial or cursor pages',async()=>{
  const footer='🪞 Mirror (in case of removal of the bot): @example_bot'
  const records=new Records()
  records.append({messages:['Name: A\n\n'+footer,'Backup bot: https://t.me/example_bot'],pagination:{nextCursor:'next'}})
  assert.equal(records.items.length,1)
  await records.next(()=>({response:footer+'\nEmail: test@example.com\nMirror: @another_bot'}))
  assert.deepEqual(records.items,[[['Full name','A']],[['Email','test@example.com']]])
  assert.equal(records.index,1)
  assert.equal(records.more,false)
})
test('fallback response and separate blocks',()=>{
  assert.equal(parseRecords({messages:[],response:'Name: A\r\n\r\nName: B'}).length,2)
})
test('local first, fetch once, navigate back and forward from cache',async()=>{
  const records=new Records()
  assert.equal(records.append(demo()),2)
  assert.equal(records.items[0].length,15)
  const calls=[]
  const page=cursor=>{calls.push(cursor);return demo(cursor)}
  await records.next(page)
  assert.deepEqual(calls,[])
  await records.next(page)
  assert.equal(records.index,2)
  assert.equal(records.more,false)
  records.index--
  await records.next(page)
  assert.deepEqual(calls,['sample-2'])
})
test('failed page can retry and a repeated cursor stops pagination',async()=>{
  const records=new Records()
  records.append({messages:['No data'],pagination:{nextCursor:'x'}})
  await assert.rejects(records.next(()=>Promise.reject(Error('down'))))
  assert.equal(records.cursor,'x')
  await records.next(()=>({messages:['Name: A'],pagination:{nextCursor:'x'}}))
  assert.equal(records.index,0)
  assert.equal(records.more,false)
})
test('server forwards only expected fields and uses server credentials',async t=>{
  process.env.API_HOST='https://backend.invalid/'
  process.env.API_KEY='test-key'
  process.env.PORT='3001'
  const {handler}=await import('./server.js')
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    calls.push([url,options.method,options.headers.Authorization,JSON.parse(options.body)])
    return Response.json({success:true,...demo()})
  })
  for(const url of ['/api/message','/api/page']){
    const req=Readable.from([JSON.stringify({message:'+910000000000',cursor:'abc',pageLimit:5})])
    Object.assign(req,{method:'POST',url,headers:{host:'localhost:3001',origin:'http://localhost:3001','content-type':'application/json'}})
    const res={writeHead(status){this.status=status},end(body){this.body=JSON.parse(body)}}
    await handler(req,res)
    assert.equal(res.status,200)
    assert.equal(res.body.pagination.nextCursor,'sample-2')
  }
  assert.deepEqual(calls,[
    ['https://backend.invalid/api/message','POST','Bearer test-key',{message:'+910000000000',pageLimit:1}],
    ['https://backend.invalid/api/page','POST','Bearer test-key',{cursor:'abc'}]
  ])
})

test('only a recognized calling code plus exactly ten digits reaches the backend',async t=>{
  process.env.API_HOST='https://backend.invalid'
  process.env.API_KEY='test-key'
  process.env.PORT='3001'
  const {handler}=await import('./server.js')
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    calls.push(JSON.parse(options.body).message)
    return Response.json({success:true,messages:[]})
  })
  async function lookup(message){
    const req={method:'POST',url:'/api/message',headers:{host:'localhost:3001',origin:'http://localhost:3001','content-type':'application/json'},body:{message}}
    const res={writeHead(status){this.status=status},end(){}}
    await handler(req,res)
    return res.status
  }
  for(const number of ['+91','+91123456789','+9112345678901','+91a123456789','1234567890','+9990123456789']){
    assert.equal(await lookup(number),400)
  }
  assert.deepEqual(calls,[])
  const valid=['+910123456789','+10123456789','+9710123456789']
  for(const number of valid)assert.equal(await lookup(number),200)
  assert.deepEqual(calls,valid)
})

test('country selector includes every supported prefix and defaults to India',async()=>{
  const {readFile}=await import('node:fs/promises')
  const {callingCodes}=await import('./public/phone.js')
  const html=await readFile(new URL('./public/index.html',import.meta.url),'utf8')
  const options=[...html.matchAll(/<option data-iso="([A-Z]{2})" value="(\+\d+)"( selected)?>\p{Regional_Indicator}{2} .+?<\/option>/gu)]
  assert.equal(new Set(options.map(o=>o[1])).size,245)
  assert.deepEqual(new Set(options.map(o=>o[2])),new Set(callingCodes))
  assert.deepEqual(options.filter(o=>o[3]).map(o=>o.slice(1,3)),[['IN','+91']])
})
