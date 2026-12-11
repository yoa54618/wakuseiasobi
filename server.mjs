import http from 'node:http';
import {stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
import {networkInterfaces} from 'node:os';
const root=process.cwd();
const lan=process.argv.includes('--lan');
const port=lan?5174:5173;
const modules=new Set(['app.js','audio.js','challenge-stages.js','engine.js','highscore.js','new-stages.js','objective-progress.js','orb-visuals.js','random-stage.js','skills.js','special-effect.js','stages.js']);
function isGameFile(name){
  return name==='/'||name==='/index.html'||name==='/style.css'||
    modules.has(name.slice(1))||/^\/assets\/audio\/delipra(?:BGM|SE)_[a-z_]+\.wav$/.test(name);
}

http.createServer(async(req,res)=>{try{
const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
if(lan&&!isGameFile(name)){res.writeHead(404).end('Not found');return;}
const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
const info=await stat(file);if(!info.isFile()){res.writeHead(404).end();return;}
const mime=({html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',wav:'audio/wav'})[file.split('.').pop()]||'application/octet-stream';
res.setHeader('Content-Type',mime);res.setHeader('Accept-Ranges','bytes');
let start=0,end=info.size-1;
if(req.headers.range){const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);if(!match||(!match[1]&&!match[2])){res.writeHead(416,{'Content-Range':'bytes */'+info.size}).end();return;}
if(!match[1])start=Math.max(0,info.size-Number(match[2]));else{start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}
if(start>end||start>=info.size){res.writeHead(416,{'Content-Range':'bytes */'+info.size}).end();return;}
res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${info.size}`);
}
res.setHeader('Content-Length',end-start+1);if(req.method==='HEAD'){res.end();return;}createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);
}catch{res.writeHead(404).end('Not found');}
}).listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
  console.log('http://127.0.0.1:'+port+'/');
  if(lan)for(const addresses of Object.values(networkInterfaces()))
    for(const address of addresses??[])
      if(address.family==='IPv4'&&!address.internal)console.log('http://'+address.address+':'+port+'/');
});
