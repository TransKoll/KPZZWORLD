// Собирается вместе с engine.js в Worker. На клиент уходит только представление его игрока.
class RoomError extends Error {
 constructor(status,message){super(message);this.status=status;}
}
function requireRoom(condition,message,status=409){if(!condition)throw new RoomError(status,message);}
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
function shortText(value,max,label,allowEmpty=false){
 requireRoom(typeof value==='string','Проверьте поле «'+label+'».',400);
 const text=value.normalize('NFC').trim();
 requireRoom((allowEmpty||text.length>0)&&text.length<=max,'Проверьте длину поля «'+label+'» (до '+max+' знаков).',400);
 return text;
}
async function identity(request){
 const value=request.headers.get('Authorization')||'';
 if(!/^Bearer [0-9a-f]{64}$/.test(value))return null;
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value.slice(7)));
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
function view(room,id){
 const g=room.game,member=room.members[id],phase=g?.phase||'lobby';
 const result={room:room.id,scenario:room.scenario,revision:room.revision,phase,count:room.members.length,me:member?id:null,host:id===0};
 if(!member)return result;
 result.members=room.members.map((m,i)=>({name:m.name,id:i}));
 if(!g)return result;
 result.game={scenario:g.scenario,round:g.round,phase,groups:g.groups,log:g.log,last:g.last,reason:g.reason,
  choices:Object.fromEntries(Object.keys(g.choices).map(i=>[i,true])),
  players:g.players.map(({ally,enemy,...p})=>id===p.id||phase==='final'?{...p,ally,enemy}:p)};
 result.introduced=room.introduced;
 return result;
}
function changeRoom(room,id,d){
 const g=room.game,member=room.members[id];
 const host=()=>requireRoom(id===0,'Этим этапом управляет ведущий.',403);
 if(d.type==='start'){
  host();requireRoom(!g,'Партия уже началась.');
  room.game=newGame(room.members.map(m=>m.name),room.scenario);room.introduced=[];return;
 }
 requireRoom(g && d.phase===g.phase && d.round===g.round,'Этап изменился. Обновите комнату.');
 const p=g.players[id];
 const log=text=>g.log.push({round:g.round,events:[text]});
 switch(d.type){
 case 'intro':
  requireRoom(g.phase==='intro'&&!room.introduced.includes(id),'Выступление уже принято.');
  p.speech=shortText(d.text,600,'Обращение',true);room.introduced.push(id);
  log(p.country+' · '+member.name+' представляет страну.'+(p.speech?' «'+p.speech+'»':''));
  if(room.introduced.length===room.members.length){g.round=1;g.phase='negotiation';}return;
 case 'beginChoice':
  host();requireRoom(g.phase==='negotiation','Переговоры завершены.');g.phase='choice';return;
 case 'choice':{
  const choice={action:d.action,launch:d.launch,target:d.target,text:d.action==='reform'?shortText(d.text,4000,'Реформа'):''};
  confirmChoice(g,p,choice,true);return;
 }
 case 'reveal':host();resolveRound(g);return;
 case 'advance':
  host();requireRoom(g.phase==='report','Раскройте решения.');
  if(g.reason)g.phase='final';else{g.round++;g.phase='negotiation';}return;
 }
 requireRoom(p.alive&&g.phase==='negotiation','Переговоры сейчас закрыты.');
 if(d.type==='group'){
  const name=shortText(d.name,40,'Название');
  requireRoom(/^#[0-9a-f]{6}$/i.test(d.color),'Выберите цвет.',400);
  requireRoom(Array.isArray(d.invite)&&d.invite.length<=RULES.maxPlayers,'Выберите страны.',400);
  const invites=[...new Set(d.invite)];
  requireRoom(invites.length&&invites.every(i=>Number.isInteger(i)&&i!==id&&g.players[i]?.alive),'Выберите другие действующие страны.');
  g.groups.push({id:room.revision+1,name,color:d.color,members:[id],pending:invites});
  log(p.country+' предлагает коалицию «'+name+'».');return;
 }
 const group=g.groups.find(x=>x.id===d.group);
 requireRoom(group,'Коалиция больше не существует.');
 if(d.type==='leave'){
  requireRoom(group.members.includes(id),'Вы не состоите в коалиции.');
  group.members=group.members.filter(i=>i!==id);if(!group.members.length)g.groups=g.groups.filter(x=>x!==group);
  log(p.country+' покидает коалицию «'+group.name+'».');return;
 }
 requireRoom(['accept','decline'].includes(d.type)&&group.pending.includes(id),'Приглашение недоступно.');
 group.pending=group.pending.filter(i=>i!==id);if(d.type==='accept')group.members.push(id);
 log(p.country+(d.type==='accept'?' вступает в коалицию «':' отклоняет приглашение в коалицию «')+group.name+'».');
}
async function roomsAPI(request,db){
 try{
  const url=new URL(request.url),match=/^\/api\/rooms\/([a-f0-9]{24})$/.exec(url.pathname);
  requireRoom(match,'Комната не найдена.',404);
  const roomId=match[1],key=await identity(request),write=request.method==='POST';
  requireRoom(write||request.method==='GET','Метод недоступен.',405);
  let data;
  if(write){
   requireRoom(key,'Откройте комнату ещё раз.',401);
   const raw=await request.text();requireRoom(raw.length<=12000,'Сообщение слишком длинное.',413);
   try{data=JSON.parse(raw);}catch{throw new RoomError(400,'Некорректное сообщение.');}
   requireRoom(data && /^[0-9a-f]{24}$/.test(data.operation),'Повторите действие.',400);
  }
  for(let retry=0;retry<24;retry++){
   const found=await db.prepare('SELECT revision,body FROM rooms WHERE id=?').bind(roomId).first();
   if(!found){
    requireRoom(write&&data.type==='create','Комната не найдена. Проверьте ссылку.',404);
    const name=shortText(data.name,32,'Ник');
    requireRoom(RULES.scenarios.includes(data.scenario),'Выберите сценарий.',400);
    const room={id:roomId,scenario:data.scenario,revision:1,members:[{key,name,operation:data.operation}],game:null};
    const res=await db.prepare('INSERT OR IGNORE INTO rooms(id,revision,body) VALUES(?,?,?)').bind(roomId,1,JSON.stringify(room)).run();
    if(res.meta.changes)return json(view(room,0));continue;
   }
   const room=JSON.parse(found.body);
   let id=key?room.members.findIndex(m=>m.key===key):-1;
   if(!write){
    if(String(room.revision)===url.searchParams.get('since'))return json({unchanged:true});
    return json(view(room,id));
   }
   if(id>=0&&room.members[id].operation===data.operation)return json(view(room,id));
   if(data.type==='join'){
    if(id>=0)return json(view(room,id));
    requireRoom(!room.game,'Партия уже началась.');
    requireRoom(room.members.length<RULES.maxPlayers,'Все места заняты.');
    const name=shortText(data.name,32,'Ник');
    requireRoom(!room.members.some(m=>m.name.toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru')),'Этот ник занят. Выберите другой.');
    id=room.members.length;room.members.push({key,name,operation:data.operation});
   }else{
    requireRoom(id>=0,'Войдите в комнату под своим ником.',403);
    if(data.type==='create' && id===0)return json(view(room,id));
    changeRoom(room,id,data);room.members[id].operation=data.operation;
   }
   room.revision++;
   const res=await db.prepare('UPDATE rooms SET revision=?,body=? WHERE id=? AND revision=?').bind(room.revision,JSON.stringify(room),roomId,found.revision).run();
   if(res.meta.changes)return json(view(room,id));
  }
  throw new RoomError(409,'Комната обновляется. Повторите действие.');
 }catch(e){
  if(e instanceof RoomError)return json({error:e.message},e.status);
  if(['Этот ход уже закрыт.','Выберите одно основное действие.','Напишите текст реформы.','Склад заполнен.','Проверьте количество бомб.','Выберите одну чужую действующую страну.','Ожидаются решения игроков.','Проверьте имена и сценарий.'].includes(e.message))return json({error:e.message},409);
  console.error('Room request failed',e.message);return json({error:'Комната временно недоступна. Попробуйте ещё раз.'},500);
 }
}
