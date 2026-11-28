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
 const show=room.scenario==='summit', seat=id-(show?1:0);
 const result={show,room:room.id,scenario:room.scenario,revision:room.revision,phase,count:room.members.length-(show?1:0),me:member?seat:null,host:id===0};
 if(!member)return result;
 result.chat=room.chat||[];
 result.playRevision=room.playRevision??room.revision;
 result.members=room.members.map((m,i)=>({name:m.name,id:i-(show?1:0)}));
 if(!g)return result;
 result.serverNow=Date.now();
 result.game={version:g.version,turn:g.turn,startedAt:g.startedAt,spoken:show?disclosed(g):[],scenario:g.scenario,round:g.round,phase,groups:g.groups.map(({messages,...group})=>({...group,messages:group.members.includes(seat)?messages||[]:[]})),log:g.log,last:g.last,reason:g.reason,
  choices:Object.fromEntries(Object.keys(g.choices).map(i=>[i,true])),
  players:g.players.map(({ally,enemy,...p})=>{
   const known=seat===p.id||phase==='final'||(show&&id===0);
   if(show&&phase==='intro'&&p.id>g.turn&&seat!==p.id&&id!==0)p.country='Страна №'+(p.id+1);
   return known?{...p,ally,enemy,allyCountry:g.players[ally].country,enemyCountry:g.players[enemy].country}:p;
  })};
 if(show&&id===0)result.game.hostChoices=Object.entries(g.choices).map(([id,c])=>({id:Number(id),...c}));
 result.game.clock=g.clock;
 result.introduced=room.introduced;
 return result;
}
function changeRoom(room,id,d){
 const g=room.game,member=room.members[id];
 const host=()=>requireRoom(id===0,'Этим этапом управляет ведущий.',403);
 if(d.type==='start'){
  host();requireRoom(!g,'Партия уже началась.');
  room.game=newGame((room.scenario==='summit'?room.members.slice(1):room.members).map(m=>m.name),room.scenario);room.introduced=[];return;
 }
 requireRoom(g && d.phase===g.phase && d.round===g.round,'Этап изменился. Обновите комнату.');
 const show=g.version===2,seat=id-(show?1:0),p=g.players[seat];
 if(d.type==='timer'){
  host();requireRoom(show&&timedSeconds(g.phase)&&g.turn===d.turn,'Этот таймер уже закрыт.');
  requireRoom(['pause','resume','extend','reset'].includes(d.command),'Неизвестная команда таймера.',400);
  adjustTimer(g,d.command,Date.now());return;
 }
 if(show&&['beginChoice','reveal','advance','nextSpeech','countNight'].includes(d.type)){
  host();requireRoom(d.turn===g.turn,'Слово уже передано.');
  showStep(g,d.type);return;
 }
 if(show&&d.type==='intro'){
  requireRoom(g.phase==='intro'&&d.turn===g.turn&&(id===0||seat===g.turn),'Сейчас выступает другой президент.');
  const current=g.players[g.turn];current.speech=shortText(d.text||'',600,'Обращение',true);
  room.introduced.push(current.id);g.log.push({round:0,events:[current.country+' · '+current.name+' представляет страну.'+(current.speech?' «'+current.speech+'»':'')]});
  nextSpeech(g);return;
 }
 if(show&&d.type==='message'){
  const group=g.groups.find(c=>c.id===d.group);
  requireRoom(p?.alive&&g.phase!=='final'&&group?.members.includes(seat)&&group.members.length>1,'Личные переговоры доступны участникам союза.');
  (group.messages??=[]).push({name:p.name,text:shortText(d.text,600,'Сообщение')});
  return;
 }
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
 requireRoom(p?.alive&&(g.phase==='negotiation'||show&&['intro','morning','debate'].includes(g.phase)),'Переговоры сейчас закрыты.');
 if(show&&d.type==='invite'){
  const group=g.groups.find(c=>c.id===d.group&&c.members.includes(seat)),target=d.target;
  requireRoom(group&&Number.isInteger(target)&&g.players[target]?.alive&&!group.members.includes(target)&&!group.pending.includes(target),'Приглашение недоступно.');
  group.pending.push(target);return;
 }
 if(d.type==='group'){
  if(show)requireRoom(!g.groups.some(c=>c.members.includes(seat)),'Сначала выйдите из текущего союза.');
  const name=shortText(d.name,40,'Название');
  requireRoom(/^#[0-9a-f]{6}$/i.test(d.color),'Выберите цвет.',400);
  requireRoom(Array.isArray(d.invite)&&d.invite.length<=RULES.maxPlayers,'Выберите страны.',400);
  const invites=[...new Set(d.invite)];
  requireRoom(invites.length&&invites.every(i=>Number.isInteger(i)&&i!==seat&&g.players[i]?.alive),'Выберите другие действующие страны.');
  g.groups.push({id:room.revision+1,name,color:d.color,members:[seat],pending:invites});
  log(p.country+' предлагает коалицию «'+name+'».');return;
 }
 const group=g.groups.find(x=>x.id===d.group);
 requireRoom(group,'Коалиция больше не существует.');
 if(d.type==='leave'){
  requireRoom(group.members.includes(seat),'Вы не состоите в коалиции.');
  group.members=group.members.filter(i=>i!==seat);if(!group.members.length)g.groups=g.groups.filter(x=>x!==group);
  log(p.country+' покидает коалицию «'+group.name+'».');return;
 }
 requireRoom(['accept','decline'].includes(d.type)&&group.pending.includes(seat),'Приглашение недоступно.');
 if(show&&d.type==='accept')requireRoom(!g.groups.some(c=>c.members.includes(seat)),'Сначала выйдите из текущего союза.');
 group.pending=group.pending.filter(i=>i!==seat);if(d.type==='accept')group.members.push(seat);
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
    requireRoom(room.members.length<RULES.maxPlayers+(room.scenario==='summit'?1:0),'Все места заняты.');
    const name=shortText(data.name,32,'Ник');
    requireRoom(!room.members.some(m=>m.name.toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru')),'Этот ник занят. Выберите другой.');
    id=room.members.length;room.members.push({key,name,operation:data.operation});
   }else{
    requireRoom(id>=0,'Войдите в комнату под своим ником.',403);
    if(data.type==='create' && id===0)return json(view(room,id));
    if(data.type==='roomMessage'){
     const text=shortText(data.text,600,'Сообщение');
     room.playRevision??=room.revision;
     const chat=room.chat??=[];
     chat.push({id:room.revision+1,name:room.members[id].name,text});
     if(chat.length>100)chat.shift();
    }else changeRoom(room,id,data);
    room.members[id].operation=data.operation;
   }
   room.revision++;
   if(data.type!=='roomMessage')room.playRevision=room.revision;
   const res=await db.prepare('UPDATE rooms SET revision=?,body=? WHERE id=? AND revision=?').bind(room.revision,JSON.stringify(room),roomId,found.revision).run();
   if(res.meta.changes)return json(view(room,id));
  }
  throw new RoomError(409,'Комната обновляется. Повторите действие.');
 }catch(e){
  if(e instanceof RoomError)return json({error:e.message},e.status);
  if(['Этот ход уже закрыт.','Выберите одно основное действие.','Напишите текст реформы.','Склад заполнен.','Проверьте количество бомб.','Выберите одну чужую действующую страну.','Ожидаются решения игроков.','Этап изменился. Обновите комнату.','Проверьте имена и сценарий.'].includes(e.message))return json({error:e.message},409);
  console.error('Room request failed',e.message);return json({error:'Комната временно недоступна. Попробуйте ещё раз.'},500);
 }
}
