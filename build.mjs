import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const resources={};
const types={svg:'image/svg+xml',html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',jpg:'image/jpeg',ttf:'font/ttf',txt:'text/plain; charset=utf-8'};
const files=['index.html','style.css','network.css','engine.js','visual.js','app.js','show.js','online.js',...fs.readdirSync(path.join(root,'assets')).map(f=>'assets/'+f)];
for(const file of files){
 const type=file.split('.').at(-1),binary=['ttf','jpg'].includes(type);
 resources['/'+file]=[types[type],fs.readFileSync(path.join(root,file)).toString(binary?'base64':'utf8'),binary];
}
const handler=`
export default {async fetch(request,env){
 const pathname=new URL(request.url).pathname;
 if(pathname.startsWith('/api/')){
  if(request.headers.get('Origin')!=='https://transkoll.github.io')return roomsAPI(request,env.DB);
  const result=request.method==='OPTIONS'?new Response(null,{status:204}):await roomsAPI(request,env.DB);
  result.headers.set('Access-Control-Allow-Origin','https://transkoll.github.io');
  result.headers.set('Access-Control-Allow-Methods','GET, POST, OPTIONS');
  result.headers.set('Access-Control-Allow-Headers','Authorization, Content-Type');
  result.headers.set('Access-Control-Max-Age','600');
  result.headers.append('Vary','Origin');
  return result;
 }
 const file=resources[pathname==='/'?'/index.html':pathname];
 if(!Array.isArray(file))return new Response('Страница не найдена',{status:404});
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
 const [type,content,binary]=file;
 const body=request.method==='HEAD'?null:binary?Uint8Array.from(atob(content),c=>c.charCodeAt(0)):content;
 return new Response(body,{headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Cache-Control':binary?'public, max-age=86400':'no-cache'}});
}};
`;
fs.mkdirSync(path.join(root,'dist/server'),{recursive:true});
fs.mkdirSync(path.join(root,'dist/.openai'),{recursive:true});
fs.copyFileSync(path.join(root,'.openai/hosting.json'),path.join(root,'dist/.openai/hosting.json'));
fs.writeFileSync(path.join(root,'dist/server/index.js'),[read('engine.js'),read('server/rooms.js'),'const resources='+JSON.stringify(resources)+';',handler].join('\n'));
console.log('Готов сетевой сервер и '+files.length+' файлов интерфейса.');
