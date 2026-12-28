import {pathToFileURL} from 'node:url'
import {createServer} from 'node:http'
import {handle} from './handler.js'
export const handler=(req,res)=>handle(req,res,true)

const {PORT=3001}=process.env
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) createServer(handler).listen(Number(PORT),'127.0.0.1',()=>console.log('Trace portal at http://localhost:'+PORT))
