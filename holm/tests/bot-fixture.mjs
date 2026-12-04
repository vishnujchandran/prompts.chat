// Loopback UI test fixture. Exercises the built server and client using synthetic
// identities and isolated in-memory DS realms. Never deploy this file in a package.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import handler from '../dist/package/api/main.js';
const root=fileURLToPath(new URL('../dist/package/',import.meta.url));
function realm(){let tables={},n=0;function api(t){const rows=k=>t[k]??=[],match=(r,q)=>Object.entries(q).every(([k,v])=>r[k]===v);return {
 find:(k,q,o={})=>{const found=rows(k).filter(r=>match(r,q));if(o.order==='desc')found.reverse();return found.slice(o.offset||0,(o.offset||0)+(o.limit||100))},findOne:(k,q)=>rows(k).find(r=>match(r,q)),count:(k,q)=>rows(k).filter(r=>match(r,q)).length,
 insert:(k,v)=>rows(k).push({...v,id:String(++n)}),update:(k,q,v)=>Object.assign(rows(k).find(r=>match(r,q)),v.$set),delete:(k,q)=>{t[k]=rows(k).filter(r=>!match(r,q))}
 }}return {find:(...a)=>api(tables).find(...a),findOne:(...a)=>api(tables).findOne(...a),count:(...a)=>api(tables).count(...a),transaction:fn=>{const next=structuredClone(tables),v=fn(api(next));tables=next;return v;}}}
const shared=realm(),members={alice:realm(),bob:realm()};
function file(folder,name){const base=path.join(root,folder),f=path.resolve(base,name);if(f!==base&&!f.startsWith(base+path.sep))throw Error('bad fixture path');return f;}
const server=http.createServer(async(req,res)=>{try{
 const base='http://127.0.0.1:'+server.address().port;if(req.headers.host!==new URL(base).host){res.writeHead(400).end();return;}
 const url=new URL(req.url,base),id=req.headers.cookie?.match(/(?:^|; )fixture=(alice|bob)(?:;|$)/)?.[1],member=id?{id,name:id}:null;
 const web=file('web','.'+url.pathname);if(fs.existsSync(web)&&fs.statSync(web).isFile()){res.setHeader('Content-Type',({'.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.webmanifest':'application/manifest+json'})[path.extname(web)]||'application/octet-stream');res.end(fs.readFileSync(web));return;}
 const chunks=[];for await(const c of req)chunks.push(c);const h={app:{ds:shared,member:{ds:members[id]}},auth:{getMember:()=>member,isLoggedIn:()=>!!member,getLoginURL:r=>'/auth/login?return='+encodeURIComponent(r),getLogoutURL:()=>'/auth/logout',getAccountURL:()=>'/auth/account'},env:{get:()=> '[]'},private:{read:k=>fs.readFileSync(file('api',k),'utf8'),readJSON:k=>JSON.parse(fs.readFileSync(file('api',k),'utf8'))}};
 const response=await handler.fetch(new Request(url,{method:req.method,headers:req.headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})}),{holm:h});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
}catch(e){console.error(e);res.writeHead(500).end('Fixture error');}});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port));
