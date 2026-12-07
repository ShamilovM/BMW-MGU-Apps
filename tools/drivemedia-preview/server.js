'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const previewConfig=require('./preview-config'),runtime=require('./model-runtime'),root=__dirname;
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.md':'text/markdown; charset=utf-8'};
const server=http.createServer((req,res)=>{
 let pathname,url;
 try{url=new URL(req.url,'http://localhost');pathname=decodeURIComponent(url.pathname);}catch(_){res.writeHead(400);return res.end('Bad request');}
 if(pathname==='/api/config'||pathname==='/api/providers'){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return res.end(JSON.stringify(previewConfig.createPreviewConfig()));}
 if(pathname==='/api/model'){
  const id=url.searchParams.get('provider')||'youtube',action=url.searchParams.get('action')||'state',args={};
  ['sectionId','query','id','title','type','area'].forEach(function(k){if(url.searchParams.has(k))args[k]=url.searchParams.get(k);});
  runtime.run(id,action,args).then(function(state){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(state));}).catch(function(error){res.writeHead(400,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({error:{code:error.code||'PREVIEW_ERROR',message:error.message}}));});
  return;
 }
 const relative=pathname==='/'?'index.html':pathname.replace(/^\/+/,''),file=path.resolve(root,relative);
 if(!file.startsWith(root+path.sep)&&file!==path.join(root,'index.html')){res.writeHead(403);return res.end('Forbidden');}
 fs.readFile(file,(err,data)=>{if(err){res.writeHead(err.code==='ENOENT'?404:500,{'Content-Type':'text/plain; charset=utf-8'});return res.end(err.code==='ENOENT'?'Not found':'Server error');}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; media-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});res.end(data);});
});
const port=Number(process.env.PORT)||4173;server.listen(port,'127.0.0.1',()=>process.stdout.write('DriveMedia Preview: http://localhost:'+port+'\n'));
