import {pathToFileURL} from 'node:url'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {demo} from './demo.js'

const {API_HOST, API_KEY, PORT=3001} = process.env
const preview = !API_HOST && !API_KEY
const files = new Map([['/','index.html'],['/style.css','style.css'],['/app.js','app.js'],['/records.js','records.js'],['/print.svg','print.svg']])
const types = {html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml'}

export async function handler(req,res){
  const send = (status,data,type='application/json')=>{
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      'X-Content-Type-Options':'nosniff'})
    res.end(type==='application/json'?JSON.stringify(data):data)
  }
  try {
    const path=req.url
    if(req.method==='GET' && files.has(path)){
      const file=files.get(path)
      return send(200,await readFile(new URL('./public/'+file,import.meta.url)),types[file.split('.').pop()])
    }
    if(path==='/mode') return send(200,{preview})
    if(req.method!=='POST'||!['/api/message','/api/page'].includes(path)) return send(404,{})
    if(!['localhost:'+PORT,'127.0.0.1:'+PORT].includes(req.headers.host) ||
       req.headers.origin!=='http://'+req.headers.host || req.headers['content-type']!=='application/json') return send(403,{})
    let raw=''
    req.setEncoding('utf8')
    for await(const chunk of req){
      raw+=chunk
      if(raw.length>8192) return send(413,{})
    }
    let input
    try {input=JSON.parse(raw)} catch {return send(400,{})}
    const first=path==='/api/message'
    const value=input?.[first?'message':'cursor']
    if(typeof value!=='string'||!value.trim()||(first&&!/^\+?\d{5,15}$/.test(value))) return send(400,{})
    if(preview) return send(200,demo(first?null:value))
    if(!API_HOST||!API_KEY) return send(503,{error:'Set both API_HOST and API_KEY in .env and restart the portal.'})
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

if(import.meta.url===pathToFileURL(process.argv[1]).href) createServer(handler).listen(Number(PORT),'127.0.0.1',()=>console.log('Trace portal at http://localhost:'+PORT))
