import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat,realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=await realpath(fileURLToPath(new URL('../',import.meta.url)));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.elf':'application/octet-stream','.bin':'application/octet-stream','.md':'text/plain; charset=utf-8','.img':'application/octet-stream','.dtb':'application/octet-stream'};
const port=Number(process.env.PORT||8080);
const server=createServer(async(req,res)=>{
  try {
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    let target=await realpath(path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname)));
    if(target!==root&&!target.startsWith(root+path.sep))throw Error('Outside root');
    let info=await stat(target);if(info.isDirectory()){target=await realpath(path.join(target,'index.html'));if(!target.startsWith(root+path.sep))throw Error('Outside root');info=await stat(target);}
    if(!info.isFile())throw Error('Not a file');
    res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD')res.end();else createReadStream(target).pipe(res);
  } catch {res.writeHead(404,{'Content-Type':'text/plain'}).end('Not found');}
});
server.listen(port,'127.0.0.1',()=>console.log('WPU CPU: http://127.0.0.1:'+server.address().port));
