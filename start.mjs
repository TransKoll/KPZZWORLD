import './build.mjs';
import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url)), dir=process.env.ROOM_DATA_DIR||path.join(root,'.local');
fs.mkdirSync(dir,{recursive:true});
const sqlite=new DatabaseSync(path.join(dir,'rooms.sqlite'));
sqlite.exec(fs.readFileSync(path.join(root,'drizzle/0000_rooms.sql'),'utf8').replace('CREATE TABLE rooms','CREATE TABLE IF NOT EXISTS rooms'));
const db={prepare(sql){const q=sqlite.prepare(sql);return {bind(...args){return {first:()=>q.get(...args),run:()=>({meta:q.run(...args)})};}};}};
const worker=(await import(pathToFileURL(path.join(root,'dist/server/index.js')).href)).default;
const server=http.createServer(async(req,res)=>{
 try{
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>48000){res.writeHead(413);res.end();return;}chunks.push(chunk);}
  const request=new Request('http://localhost'+req.url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)});
  const response=await worker.fetch(request,{DB:db});
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end('Ошибка сервера');}
});
const port=Number(process.env.PORT||4173);
server.listen(port,process.env.HOST||'0.0.0.0',()=>console.log('Сетевая игра: http://localhost:'+server.address().port));
