import {createHash,timingSafeEqual} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {demo} from './demo.js'

function authorized(header,password){
  const expected='Basic '+Buffer.from('trace:'+password).toString('base64')
  const digest=value=>createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(header||''),digest(expected))
}
const files = new Map([['/','index.html'],['/style.css','style.css'],['/app.js','app.js'],['/records.js','records.js'],['/print.svg','print.svg']])
const types = {html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml'}

export async function handler(req,res){
  return handle(req,res,false)
}

export async function handle(req,res,local){
  const send = (status,data,type='application/json')=>{
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      'X-Content-Type-Options':'nosniff'})
    res.end(type==='application/json'?JSON.stringify(data):data)
  }
  try {
    const path=req.url.split('?')[0]
    const {API_HOST,API_KEY,PORTAL_PASSWORD}=process.env
    const preview=!API_HOST && !API_KEY
    const host=req.headers.host
    const port=process.env.PORT||3001
    if(local && !['localhost:'+port,'127.0.0.1:'+port].includes(host)) return send(403,{})
    if(local && req.method==='GET' && files.has(path)){
      const file=files.get(path)
      return send(200,await readFile(new URL('./public/'+file,import.meta.url)),types[file.split('.').pop()])
    }
    const mode=path==='/api/mode' && req.method==='GET'
    if(!mode){
      if(req.method!=='POST'||!['/api/message','/api/page'].includes(path)) return send(404,{})
      const origin=(local?'http://':'https://')+host
      if(!host || req.headers.origin!==origin || req.headers['content-type']?.split(';')[0]!=='application/json') return send(403,{})
    }
    if(!preview){
      if(!API_HOST||!API_KEY) return send(503,{error:'Configure both API_HOST and API_KEY.'})
      if(!local && (!/^https:\/\//i.test(API_HOST)||!PORTAL_PASSWORD?.trim())){
        return send(503,{error:'Configure an HTTPS API_HOST and PORTAL_PASSWORD before enabling live access.'})
      }
      if(PORTAL_PASSWORD && !authorized(req.headers.authorization,PORTAL_PASSWORD)){
        res.setHeader('WWW-Authenticate','Basic realm="Trace portal", charset="UTF-8"')
        return send(401,{error:'Sign in to access customer records.'})
      }
    }
    if(mode) return send(200,{preview})
    // Vercel may already have parsed the body. Local HTTP requests are streams.
    let input=req.body
    if(input===undefined){
      input=''
      req.setEncoding('utf8')
      for await(const chunk of req){
        input+=chunk
        if(input.length>8192) return send(413,{})
      }
    }
    if(Buffer.isBuffer(input)) input=input.toString()
    if(typeof input==='string'){
      try {input=JSON.parse(input)} catch {return send(400,{})}
    }
    if(JSON.stringify(input).length>8192) return send(413,{})
    const first=path==='/api/message'
    const value=input?.[first?'message':'cursor']
    if(typeof value!=='string'||!value.trim()||(first&&!/^\+?\d{5,15}$/.test(value))) return send(400,{})
    if(preview) return send(200,demo(first?null:value))
    const result=await fetch(API_HOST.replace(/\/+$/,'')+path,{
      method:'POST',headers:{Authorization:'Bearer '+API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify(first?{message:value,pageLimit:1}:{cursor:value}),
      redirect:'error', signal:AbortSignal.timeout(30000)
    })
    if(!result.ok) return send(502,{error:'Backend returned HTTP '+result.status+'. Check the connection and credentials.'})
    const {success,response,messages,pagination}=await result.json()
    if(success!==true) return send(502,{error:'The lookup failed. Please try again.'})
    send(200,{response,messages,pagination})
  } catch {
    send(502,{error:'Could not reach the backend or read its response. Check API_HOST and try again.'})
  }
}
