'use strict';
let netRoom=null, netBusy=false, netPolling=false, netEpoch=0, netError='', netScenario=RULES.scenarios[0];
let roomCode=new URLSearchParams(location.search).get('room')||'', pendingCode='', pendingKey='', pendingAction=null;
if(/^[0-9a-f]{24}https:\/\//.test(roomCode)){
 const clean=new URL(location.href);clean.searchParams.set('room',roomCode.slice(0,24));
 if(roomCode===roomCode.slice(0,24)+clean.href){roomCode=roomCode.slice(0,24);history.replaceState({},'',clean);}
}
let sessionKey='', nickDraft='', netDisposal=false;
const randomHex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');
const roomKey=code=>'five-reforms.room.'+code;
function loadKey(code){try{return localStorage.getItem(roomKey(code))||'';}catch{return '';}}
function remember(code,key){try{localStorage.setItem(roomKey(code),key);return true;}catch{return false;}}
function netStatus(text){$('#save-state').textContent=text;}
function netHeader(){
 header();
 const online=$('.online');online.innerHTML='<i class="status-dot"></i> '+(netRoom?.me!=null?escapeHTML(netRoom.members.find(m=>m.id===netRoom.me).name)+(netRoom.host?' · ведущий':''):'Игра по сети');
 if(!game)$('[data-act="journal"]').remove();
}
function netButton(text){return '<button class="primary" type="submit">'+text+' '+icon('arrow',18)+'</button>';}
function openRoomChat(){
 infoModal('Общий чат','<p>Сообщения видят ведущий и все игроки этой комнаты.</p><ol id="room-messages" role="log" aria-label="Сообщения комнаты"></ol><form id="room-chat"><label for="room-text">Сообщение</label><input id="room-text" maxlength="600" autocomplete="off" required><p class="form-error" role="alert"></p>'+netButton('Отправить')+'</form>');
 renderRoomMessages();$('#room-text').focus();
}
function renderRoomMessages(){
 const list=$('#room-messages');if(!modal.open||!list)return;
 const messages=netRoom.chat||[],last=messages.at(-1)?.id||0;
 if(list.dataset.last===String(last))return;
 const follow=!list.dataset.last||list.scrollHeight-list.scrollTop-list.clientHeight<32;
 list.dataset.last=last;
 const seen=Number(list.lastElementChild?.dataset.id||0);
 if(!seen)list.replaceChildren();
 if(!messages.length)list.textContent='Пока нет сообщений.';
 for(const m of messages.filter(m=>m.id>seen)){
  const li=document.createElement('li'),name=document.createElement('strong');
  li.dataset.id=m.id;if(seen)li.classList.add('message-arrival');name.textContent=m.name;li.append(name,document.createTextNode(m.text));list.append(li);
 }
 while(list.children.length>messages.length)list.firstElementChild.remove();
 if(follow)list.scrollTop=list.scrollHeight;
}
function entrance(join){
 const key=join?netRoom.scenario:netScenario,s=SCENARIOS[key];
 if(key==='summit'){showEntrance(join);return;}
 const blocked=join&&(netRoom.phase!=='lobby'||netRoom.count>=RULES.maxPlayers);
 const options=RULES.scenarios.map(id=>'<button type="button" class="scene-tab" data-act="netScenario" data-key="'+id+'" aria-pressed="'+(key===id)+'">'+icon(scenarioIcon[id],16)+SCENARIOS[id].title+'</button>').join('');
 main.innerHTML='<div class="net-entry"><section class="world"><img class="world-art" src="assets/'+key+'.jpg" alt=""><div class="world-caption"><h2>'+s.title+'</h2><p>'+s.short+'</p>'+btn('brief','Прочитать сводку '+icon('arrow',14),'brief-link')+'</div></section><section class="entry-form"><h1>'+(join?'Вход в комнату':'Новая партия')+'</h1><p>'+(join?'Вы в гостях у ведущего. Выберите, как вас будут видеть за столом.':'Создайте комнату и отправьте друзьям ссылку. Каждый играет со своего устройства.')+'</p>'+
 (join?'<div class="room-facts">'+netRoom.count+' из '+RULES.maxPlayers+' мест занято</div>':'<fieldset class="scenario-picker"><legend>Сценарий кризиса</legend>'+options+'</fieldset>')+
 (blocked?'<p class="room-message">'+(netRoom.phase==='lobby'?'Все места заняты.':'Партия уже началась. Вернуться на своё место можно из того же браузера.')+'</p>':'<form id="net-entry"><label for="nickname">Ваш ник</label><input autocomplete="nickname" id="nickname" maxlength="32" required placeholder="Например, Полярник" value="'+escapeHTML(nickDraft)+'"><p class="form-error" role="alert">'+escapeHTML(netError)+'</p>'+netButton(join?'Войти в комнату':'Создать комнату')+'</form>')+
 '<div class="entry-foot">'+(join?'<a href="./">Создать свою комнату</a>':'<span>4–12 игроков</span><a href="?local=1">Игра на одном устройстве</a>')+'</div></section></div>';
}
function netLobby(){
 const n=netRoom.count;
 main.innerHTML='<div class="room-title"><img class="room-landscape" alt="" src="assets/'+sceneArt(netRoom.scenario)+'"><div><h1>Комната сбора</h1><p>'+SCENARIOS[netRoom.scenario].title+' · '+(netRoom.host?'Вы ведёте партию':'Ведущий — '+escapeHTML(netRoom.members[0].name))+'</p></div></div>'+
 '<div class="room-layout"><section><h2>Игроки <small>'+n+' / '+RULES.maxPlayers+'</small></h2><ol class="delegate-list">'+netRoom.members.map((m,i)=>'<li><span>'+escapeHTML(m.name)+'</span><small>'+(i===0?'Ведущий':m.id===netRoom.me?'Вы':'Игрок')+'</small></li>').join('')+'</ol></section>'+
 '<section class="invitation"><h2>Пригласить друзей</h2><p>Отправьте ссылку или покажите QR-код тем, кто рядом.</p><label class="sr" for="invite-url">Ссылка на комнату</label><input id="invite-url" value="'+escapeHTML(inviteLink())+'" readonly><div class="invite-actions">'+btn('copy','Скопировать ссылку','secondary')+btn('roomQR','Показать QR-код','secondary')+'</div>'+
 '<div class="start-room"><p>'+(n<RULES.minPlayers?'Для старта нужно ещё игроков: '+(RULES.minPlayers-n)+'.':netRoom.host?'Все собрались? Начните раздачу стран.':'Ожидаем, когда ведущий начнёт партию.')+'</p>'+(netRoom.host?btn('start','Начать партию '+icon('arrow'),'primary',n<RULES.minPlayers?'disabled':''):'')+'</div></section></div>';
}
function inviteLink(){
 const url=new URL(location.pathname,location.origin);
 url.searchParams.set('room',netRoom.room);
 return url.href;
}
function showRoomQR(){
 const code=qrcode(0,'M');
 code.addData(inviteLink(),'Byte');
 code.make();
 infoModal('Вход по QR-коду','<div class="room-qr" role="img" aria-label="QR-код для входа в комнату">'+code.createSvgTag({cellSize:6,scalable:true})+'</div><p class="qr-help">Наведите камеру телефона на код, откройте ссылку и введите свой ник.</p>');
}
function progressNames(ids){
 const active=survivors(game);
 return '<div class="ready-list"><h2>Готовность стран <small>'+ids.length+' / '+active.length+'</small></h2><div class="ready-meter" aria-hidden="true">'+active.map(p=>'<i class="'+(ids.includes(p.id)?'filled':'')+'"></i>').join('')+'</div><ul>'+active.map(p=>'<li>'+escapeHTML(p.name)+' <span class="'+(ids.includes(p.id)?'confirmed':'')+'">'+ (ids.includes(p.id)?icon('check',14)+' Готово':'Ожидаем')+'</span></li>').join('')+'</ul></div>';
}
function netIntro(){
 const p=game.players[netRoom.me],done=netRoom.introduced.includes(p.id);
 main.innerHTML=heading('РАУНД 00 · ВАША СТРАНА',p.country,p.culture)+
 '<div class="lower"><div>'+secretCard(p)+(done?progressNames(netRoom.introduced):'<form class="panel" id="net-intro"><h2>Представьте страну</h2><p>Расскажите о своём политическом курсе и реакции на кризис. Можно выступить вслух или написать обращение для журнала.</p><label for="speech">Обращение к совету</label><textarea id="speech" maxlength="600"></textarea>'+netButton('Завершить представление')+'</form>')+'</div>'+scenarioBrief()+'</div>';
}
function netChoice(){
 const p=game.players[netRoom.me];
 if(p.alive&&!game.choices[p.id]){renderChoice(p);$('#reform').maxLength=4000;return;}
 main.innerHTML=heading('РАУНД '+pad(game.round),p.alive?'Решение принято':'Наблюдение за раундом','После подтверждения всех ходов ведущий раскроет решения.')+progressNames(Object.keys(game.choices).map(Number));
}
function netRender(){
 document.body.classList.add('network');document.body.classList.toggle('in-game',!!game);
 document.documentElement.style.setProperty('--scenario',SCENARIOS[netRoom?.scenario||netScenario].color);
 netHeader();
 if(roomCode&&!netRoom){main.innerHTML='<h1>Вход в комнату</h1><p role="status">'+escapeHTML(netError||'Проверяем ссылку…')+'</p><a class="back-link" href="./">К созданию комнаты</a>';return;}
 if(!netRoom||netRoom.me===null){entrance(!!netRoom);return;}
 if(!game){netLobby();return;}if(game.version===2){showRender();return;}
 switch(game.phase){
 case 'intro':netIntro();break;
 case 'negotiation':renderTable();if(!game.players[netRoom.me].alive)$('[data-act=diplomacy]')?.remove();break;
 case 'choice':netChoice();break;
 case 'sealed':renderSealed();break;
 case 'report':renderReport();break;
 case 'final':renderFinal();break;
 }
}
function adopt(snapshot){
 if(snapshot.unchanged||netRoom&&snapshot.revision<netRoom.revision)return;
 const old=netRoom,oldGame=game,changed=old?.phase!==snapshot.phase||old?.me!==snapshot.me||oldGame?.round!==snapshot.game?.round||oldGame?.turn!==snapshot.game?.turn;
 netRoom=snapshot;game=snapshot.game||null;refreshMessages();
 if(snapshot.serverNow)serverClockOffset=snapshot.serverNow-Date.now();
 if(!changed&&game)updateClock();
 $('#room-chat-button').hidden=snapshot.me==null;
 renderRoomMessages();
 if(!changed&&old?.playRevision!=null&&old.playRevision===snapshot.playRevision)return;
 if(changed){if(modal.open&&!$('#room-chat'))modal.close();clearTimeout(timer);stage=4;}
 const me=snapshot.me;
 if(!changed&&game?.version===2&&game.phase==='intro'&&($('#speech')?.value||document.activeElement?.id==='speech'))return;
 // Не заменяем набираемый текст, когда приходит подтверждение другого делегата.
 if(!changed&&me!=null&&((game?.phase==='choice'&&!game.choices[me]&&game.players[me]?.alive&&$('#choice-form'))||
   (game?.phase==='intro'&&!snapshot.introduced.includes(me)&&$('#net-intro'))||
   (game?.phase==='report')))return;
 if(!changed&&me===null&&$('#nickname')){
  nickDraft=$('#nickname').value;
  if(snapshot.phase==='lobby'&&snapshot.count<RULES.maxPlayers){
   $('.room-facts').textContent=snapshot.count+' из '+RULES.maxPlayers+' мест занято';
   return;
  }
 }
 if(changed&&game?.phase==='report'&&oldGame?.phase==='sealed'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)stage=0;
 netRender();
 if(changed&&game&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  $('.page-head')?.animate([{opacity:.4,transform:'translateX(-6px)'},{opacity:1,transform:'translateX(0)'}],{duration:240,easing:'ease-out'});
 }
 if(changed){window.scrollTo(0,0);if(!modal.open)main.focus({preventScroll:true});if(stage<4)tick();}
}
async function api(code,key,body,since){
 const headers=key?{Authorization:'Bearer '+key}:{};
 if(body)headers['Content-Type']='application/json';
 const apiOrigin=location.origin==='https://transkoll.github.io'?'https://pyat-reform-sovet.praiseworthyarbor4.chatgpt.site':'';
 const res=await fetch(apiOrigin+'/api/rooms/'+encodeURIComponent(code)+(since!=null?'?since='+since:''),{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(12000)});
 const result=await res.json();if(!res.ok)throw Error(result.error||'Сервер недоступен.');
 return result;
}
async function refresh(){
 if(!roomCode||netBusy||netPolling||netDisposal)return;
 const epoch=netEpoch;netPolling=true;
 try{const snap=await api(roomCode,sessionKey,null,netRoom?.revision);if(!netBusy&&epoch===netEpoch){netError='';adopt(snap);netStatus('Связь с комнатой установлена');}}
 catch(e){if(epoch===netEpoch){netError=e.message;netStatus('Восстанавливаем связь с комнатой');if(!netRoom)netRender();}}
 finally{netPolling=false;}
}
async function commit(data){
 if(netBusy)return;
 netBusy=true;netEpoch++;netError='';
 const creating=data.type==='create',entering=creating||data.type==='join';
 const code=creating?(pendingCode||=randomHex(12)):roomCode;
 const key=entering?(sessionKey||pendingKey||(pendingKey=randomHex(32))):sessionKey;
 const signature=JSON.stringify(data);
 if(!pendingAction||pendingAction.signature!==signature)pendingAction={signature,operation:randomHex(12)};
 const submitted=document.activeElement;const lock=submitted instanceof HTMLButtonElement;
 if(lock)submitted.disabled=true;
 try{
  if(entering&&!remember(code,key))throw Error('Разрешите хранение данных сайта, чтобы вернуться под своим ником.');
  const response=await api(code,key,{...data,operation:pendingAction.operation});
  if(entering){sessionKey=key;roomCode=code;history.replaceState({},'',location.pathname+'?room='+code);}
  pendingAction=null;netError='';adopt(response);if(modal.open&&['group','invite','leave','accept','decline'].includes(data.type))diplomacy();
  if(data.type==='message')allianceChat(data.group);
  if(data.type==='roomMessage'&&$('#room-text')?.value===data.text){$('#room-text').value='';$('#room-text').focus();}
  netStatus('Связь с комнатой установлена');
 }catch(e){
  netError=e.message;
  const box=modal.open?$('.form-error',modal):$('.form-error',main);
  if(box)box.textContent=netError;else infoModal('Действие не принято','<p>'+escapeHTML(netError)+'</p>');
 }finally{netBusy=false;if(lock&&submitted.isConnected)submitted.disabled=false;}
}
function netSubmit(form){
 if(form.id==='room-chat'){commit({type:'roomMessage',text:$('#room-text').value});return;}
 if(form.id==='net-entry'){nickDraft=$('#nickname').value;commit({type:roomCode?'join':'create',name:nickDraft,scenario:netScenario});return;}
 const when={phase:game.phase,round:game.round,turn:game.turn};
 if(form.id==='alliance-chat'){commit({...when,type:'message',group:Number(form.dataset.group),text:$('#message-text').value});return;}
 if(form.id==='net-intro')commit({...when,type:'intro',text:$('#speech').value});
 if(form.id==='choice-form')commit({...when,type:'choice',action:$('[name=action]:checked',form).value,text:$('#reform').value,launch:Number($('#launch').value),target:$('#target').value===''?null:Number($('#target').value)});
 if(form.id==='coal-form')commit({...when,type:'group',name:$('#gname').value,color:$('[name=color]:checked',form).value,invite:$$('[name=invite]:checked',form).map(i=>Number(i.value))});
}
async function netClick(a,el){
 if(a==='roomChat'){openRoomChat();return;}
 if(game?.version===2&&['intro','nextSpeech','countNight','beginChoice','advance','reveal'].includes(a)){await commit({type:a,phase:game.phase,round:game.round,turn:game.turn,text:$('#speech')?.value||''});return;}
 if(a==='roomQR'){showRoomQR();return;}
 if(a==='brief'){const s=SCENARIOS[netRoom?.scenario||netScenario];infoModal(s.title,'<p>'+escapeHTML(s.story)+'</p>');return;}
 if(a==='rules'){rules();return;}if(a==='journal'){journal();return;}if(a==='close'){modal.close();return;}
 if(a==='home'){main.focus();window.scrollTo(0,0);return;}
 if(a==='netScenario'){nickDraft=$('#nickname').value;netScenario=el.dataset.key;netRender();$('[data-key="'+netScenario+'"]').focus();return;}
 if(a==='copy'){
  const input=$('#invite-url');let copied=false;
  try{await navigator.clipboard.writeText(input.value);copied=true;}catch{input.focus();input.select();try{copied=document.execCommand('copy');}catch{}}
  el.textContent=copied?'Ссылка скопирована':'Выделите и скопируйте ссылку';return;
 }
 if(a==='diplomacy'){diplomacy();return;}
 if(a==='skip'){clearTimeout(timer);stage=4;renderReport();return;}
 if(a==='again'){netDisposal=true;location.assign(location.pathname);return;}
 if(['start','beginChoice','advance','reveal','accept','decline','leave'].includes(a))await commit({type:a,phase:game?.phase||'lobby',round:game?.round||0,group:Number(el.dataset.g)||null});
}
if(networkMode){
 sessionKey=roomCode?loadKey(roomCode):'';
 netStatus(roomCode?'Подключение к комнате':'Сетевая игра');
 netRender();refresh();setInterval(refresh,1200);
 window.addEventListener('online',refresh);window.addEventListener('focus',refresh);
}else render();
