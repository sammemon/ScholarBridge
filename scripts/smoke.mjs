import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {chromium} from 'playwright-core';
import expressApp from '../apps/api/dist/app.js';

const root=resolve('apps/admin/dist');
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript'};
const frontend=createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost');
 const path=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
 if(!path.startsWith(root+sep)){res.writeHead(403).end();return;}
 const bytes=await readFile(path);
 res.writeHead(200,{'Content-Type':types[path.slice(path.lastIndexOf('.'))]??'application/octet-stream'}).end(bytes);
 }catch{res.writeHead(404).end();}
});
const backend=createServer(expressApp.createApp({}));
const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+server.address().port)));
let browser;
try{
 const [ui,api]=await Promise.all([listen(frontend),listen(backend)]);
 if((await (await fetch(api+'/health')).json()).status!=='ok')throw new Error('Health check failed');
 browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(ui);
 await page.getByRole('heading',{name:/Connect the dashboard|Administrator sign in/}).waitFor();
 if(errors.length)throw new Error(errors.join('\n'));
 console.log('Built API health and dashboard entry screen passed.');
}finally{await browser?.close();frontend.close();backend.close();}
