import test from 'node:test'
import assert from 'node:assert/strict'
import mode from './api/mode.js'
import message from './api/message.js'
import page from './api/page.js'

async function invoke(route,auth='',origin='https://portal.example.com'){
  const headers={host:'portal.example.com',origin,'content-type':'application/json',authorization:auth}
  const req={url:'/api/'+route,method:route==='mode'?'GET':'POST',headers,body:{message:'+910000000000',cursor:'abc'}}
  const res={headers:{},setHeader(k,v){this.headers[k]=v},writeHead(status){this.status=status},end(data){this.body=JSON.parse(data)}}
  await ({mode,message,page})[route](req,res)
  return res
}

test('Vercel demo needs no secrets, live requests require HTTPS and portal credentials',async t=>{
  for(const key of ['API_HOST','API_KEY','PORTAL_PASSWORD'])delete process.env[key]
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    calls.push([url,options.headers.Authorization,JSON.parse(options.body)])
    return Response.json({success:true,messages:['Name: Sample']})
  })
  assert.equal((await invoke('mode')).body.preview,true)
  assert.equal((await invoke('message')).body.messages.length,2)
  process.env.API_HOST='https://backend.invalid'
  process.env.API_KEY='mock'
  assert.equal((await invoke('message')).status,503)
  process.env.PORTAL_PASSWORD='test-password'
  const auth='Basic '+Buffer.from('trace:test-password').toString('base64')
  const challenge=await invoke('mode')
  assert.equal(challenge.status,401)
  assert.match(challenge.headers['WWW-Authenticate'],/^Basic/)
  assert.equal((await invoke('message','Basic wrong')).status,401)
  assert.equal((await invoke('page',auth,'https://other.invalid')).status,403)
  process.env.API_HOST='http://backend.invalid'
  assert.equal((await invoke('page',auth)).status,503)
  assert.equal(calls.length,0)
  process.env.API_HOST='https://backend.invalid'
  assert.equal((await invoke('mode',auth)).body.preview,false)
  for(const route of ['message','page'])assert.equal((await invoke(route,auth)).status,200)
  assert.deepEqual(calls,[
    ['https://backend.invalid/api/message','Bearer mock',{message:'+910000000000',pageLimit:1}],
    ['https://backend.invalid/api/page','Bearer mock',{cursor:'abc'}]
  ])
})
