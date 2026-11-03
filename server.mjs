import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root=new URL('./',import.meta.url);
const assets=new Map([['/lineup.js',['lineup.js','text/javascript']],['/app.js',['app.js','text/javascript']],['/styles.css',['styles.css','text/css']]]);
const server=http.createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 const [file,type]=assets.get(pathname)||['index.html','text/html'];
 try{const body=await readFile(fileURLToPath(new URL(file,root)));res.writeHead(200,{'Content-Type':`${type}; charset=utf-8`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(body);}catch{res.writeHead(500);res.end('Unable to load application.');}
});
server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+server.address().port));
