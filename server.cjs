const http = require('node:http')
const fs = require('node:fs')
const files = new Map(fs.readdirSync(__dirname+'/public').map(name=>['/'+name,'public/'+name]))
for(const name of ['three.module.js','three.core.js']) files.set('/'+name,'node_modules/three/build/'+name)
http.createServer((req,res)=>{
  const path=req.url.split('?')[0]
  const file=files.get(path==='/'?'/index.html':path)
  if(!file) return res.writeHead(404).end()
  res.setHeader('Content-Type', file.endsWith('.js')?'text/javascript':'text/html; charset=utf-8')
  fs.createReadStream(__dirname+'/'+file).pipe(res)
}).listen(process.env.PORT||8091,'0.0.0.0')
