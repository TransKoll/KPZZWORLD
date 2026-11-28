const sceneArt=k=>k==='summit'?'summit.svg':k+'.jpg';
// Координаты центров стран на равнопромежуточной карте Natural Earth.
const atlasCentres={'Уганда':[32,1],'Казахстан':[67,48],'США':[-100,39],'Франция':[2,47],'Швейцария':[8,47],'Япония':[138,37],'Германия':[10,51],'Великобритания':[-2,55],'Швеция':[15,62],'Китай':[104,35],'ОАЭ':[54,24],'КНДР':[127,40]};
function councilAtlas(players){
 const hero=!players;
 const pins=(players||Object.keys(atlasCentres).map(country=>({country,alive:true}))).map(p=>{
  const pos=atlasCentres[p.country];if(!pos)return '';
  const x=(180+pos[0])*2,y=(82-pos[1])*2;
  return '<g transform="translate('+x+' '+y+')" class="atlas-pin '+(p.alive?'':'eliminated')+'"><title>'+escapeHTML(p.country+(p.name?' · '+p.name:''))+'</title>'+(p.alive?'<circle r="4.8"/><circle r="1.6"/>':'<path d="m-3-3 6 6m0-6-6 6"/>')+'</g>';
 }).join('');
 return '<svg class="council-atlas" viewBox="0 0 720 283" role="img" aria-label="'+(hero?'Карта двенадцати стран':'Страны текущей партии')+'"><image width="720" height="283" href="assets/summit.svg"/>'+(hero?'<g class="atlas-routes"><path pathLength="1" d="M160 86 Q250 -2 364 70 T568 94"/><path pathLength="1" d="M424 162 Q493 81 568 94 T636 90"/></g>':'')+pins+'</svg>';
}
function showEntrance(join){
 const blocked=join&&(netRoom.count>=12||netRoom.phase!=='lobby');
 main.innerHTML='<div class="net-entry"><section class="world atlas-cover"><div class="atlas-sheet">'+councilAtlas()+'</div><div class="world-caption"><h2>Мировой кризис</h2><p>Экономические реформы, тайные цели и переговоры президентов.</p></div></section><section class="entry-form"><h1>'+(join?'Вход в комнату':'Новая партия')+'</h1><p>'+(join?'Выберите ник, под которым будете представлять страну.':'Вы ведёте встречу. Пригласите по ссылке от 4 до 12 президентов и соберитесь в общем голосовом звонке.')+'</p>'+(join?'<p class="room-facts">'+netRoom.count+' из 12 мест занято</p>':'')+(blocked?'<p>Приём игроков завершён.</p>':'<form id="net-entry"><label for="nickname">Ваш ник</label><input id="nickname" autocomplete="nickname" maxlength="32" required value="'+escapeHTML(nickDraft)+'"><p class="form-error" role="alert">'+escapeHTML(netError)+'</p>'+netButton(join?'Войти в комнату':'Создать комнату')+'</form>')+'<div class="entry-foot">'+btn('rules','Как играть','text-button')+'<a href="?local=1">Игра на одном устройстве</a></div></section></div>';
}
function showSetup(){
 const rows=setup.names.map((n,i)=>'<div class="name-row"><span>'+pad(i+1)+'</span><input maxlength="32" aria-label="Имя игрока '+(i+1)+'" data-name="'+i+'" value="'+escapeHTML(n)+'">'+btn('remove','×','remove','aria-label="Убрать игрока" data-i="'+i+'" '+(setup.names.length<=4?'disabled':''))+'</div>').join('');
 main.innerHTML=heading('ОДНО УСТРОЙСТВО','Мировой кризис','Ведущий передаёт устройство президентам для тайного выбора.')+'<section class="panel players"><h2>Президенты · '+setup.names.length+' / 12</h2>'+rows+btn('add','Добавить игрока','secondary',setup.names.length===12?'disabled':'')+btn('start','Начать партию','primary')+'</section>';
}
function showGuide(){
 infoModal('Как играть в «Мировой кризис»','<p>Ведущий создаёт комнату и отправляет ссылку. От 4 до 12 президентов вводят ники и собираются в общем звонке. Ведущий передаёт слово и открывает этапы.</p><h3>Приветственный круг</h3><p>Изучите карточку страны, вынужденного союзника и тайного врага. За минуту представьте страну и предложите дипломатические отношения. После круга все обсуждают союзы 60–90 секунд. Участники публично созданного союза могут переписываться лично.</p><h3>Ночь</h3><p>Отправьте ведущему одно тайное решение: построить бомбу, построить щит или провести экономическую реформу. Придумайте её содержание. Любая реформа успешна. Можно дополнительно отправить любое число своих бомб в одну страну, даже союзную. Новую бомбу можно запустить сразу.</p><h3>Утро и прощание</h3><p>Каждому президенту даётся минута. Объявите ход и объясните его. После выступлений у всех есть 60–90 секунд на обсуждение. Затем ведущий объявляет последствия. Один щит перехватывает одну бомбу. Построенный этой ночью щит уже защищает страну. Если бомб больше, страна выбывает. У её президента есть 30 секунд на прощание.</p><h3>Очки и победа</h3><p>Пережив шестую реформу, страна становится неуязвимой. Первые три места дают 3, 2 и 1 очко. В ночь шестой реформы удар ещё может уничтожить страну. Выживший получает 2 очка за живого вынужденного союзника. Уничтоженный враг приносит 2 очка, живой отнимает 2.</p><p>Если несколько стран пережили шестую реформу одной ночью, места в этой версии идут по порядку утренних выступлений. При равенстве итоговых очков выжившие лидеры делят победу.</p><p>Игра завершается, когда три страны пережили шестую реформу или осталось не больше трёх президентов. Побеждает выжившая страна с наибольшим числом очков.</p><p><a href="https://www.youtube.com/watch?v=dxTTN_tQd7c&amp;t=467s" target="_blank" rel="noopener">Посмотреть объяснение ведущего в выпуске ↗</a></p>');
}
function worldBoard(){return '<section class="panel">'+councilAtlas(game.players)+'<h2>Страны за столом</h2>'+countryList()+'</section>';}
let serverClockOffset=0;
function clockLine(){
 const controls=!networkMode||netRoom.host?'<div class="timer-actions">'+btn('timerToggle','Пауза','secondary')+btn('timerExtend','+30 секунд','secondary')+btn('timerReset','Сначала','secondary','title="Запустить таймер этого этапа заново"')+'</div>':'';
 return '<section class="host-clock" aria-label="Таймер этапа"><div><small>Таймер этапа</small><strong data-clock role="timer"></strong><span data-clock-state></span></div>'+controls+'</section>';
}
function updateClock(){
 const el=$('[data-clock]');if(!el||!game)return;
 const left=Math.ceil(remainingTime(game,Date.now()+(networkMode?serverClockOffset:0))/1000);
 const paused=game.clock?.pausedMs!=null;
 el.closest('.host-clock').style.setProperty('--time-left',Math.min(1,left/timedSeconds(game.phase)));
 el.closest('.host-clock').classList.toggle('clock-paused',paused);
 el.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
 $('[data-clock-state]').textContent=paused?'На паузе':left?'':'Время вышло';
 const toggle=$('[data-act=timerToggle]');if(toggle)toggle.textContent=paused?'Продолжить':'Пауза';
}
setInterval(updateClock,500);
function allianceChat(id){
 const group=game.groups.find(g=>g.id===id);if(!group)return;
 infoModal('Личные переговоры · '+escapeHTML(group.name),'<ul id="messages" class="events"></ul><form id="alliance-chat" data-group="'+id+'"><label for="message-text">Сообщение союзникам</label><textarea required maxlength="600" id="message-text"></textarea><p class="form-error" role="alert"></p><button class="primary">Отправить</button></form>');
 refreshMessages();
}
function refreshMessages(){
 const form=$('#alliance-chat');if(!modal.open||!form||!game)return;
 const group=game.groups.find(g=>g.id===Number(form.dataset.group));
 $('#messages').innerHTML=(group?.messages||[]).map(m=>'<li><strong>'+escapeHTML(m.name)+'</strong> · '+escapeHTML(m.text)+'</li>').join('')||'<li>Пока нет сообщений.</li>';
}
function allianceTools(me){
 if(networkMode&&!me?.alive)return '';
 let actions=['intro','morning','negotiation','debate'].includes(game.phase)?btn('diplomacy','Предложить союз / ответить','secondary'):'';
 if(networkMode)actions+=game.groups.filter(g=>g.members.length>1&&g.members.includes(me.id)).map(g=>btn('allianceChat','Переписка · '+escapeHTML(g.name),'secondary','data-g="'+g.id+'"')).join('');
 return actions?'<section class="panel">'+panelHead('users','Союзы')+coalitionList()+actions+'</section>':'';
}
function decisionList(choices){
 return '<section class="panel"><h2>Ночные решения</h2><ul class="events">'+choices.map(c=>'<li><strong>'+game.players[c.id].country+'</strong> · '+({shield:'Построен щит',bomb:'Построена бомба',reform:'Реформа · '+escapeHTML(c.text)})[c.action]+(c.launch?' · Пуск: '+c.launch+' → '+game.players[c.target].country:'')+'</li>').join('')+'</ul></section>';
}
function showRender(){
 const g=game,host=!networkMode||netRoom.host,me=networkMode?g.players[netRoom.me]:null;
 const control=(a,label)=>host?btn(a,label,'primary'):'';
 switch(g.phase){
 case 'intro':{
  if(!networkMode){renderIntro();break;}
  const p=g.players[g.turn];
  main.innerHTML=heading('ПРИВЕТСТВЕННЫЙ КРУГ · '+(g.turn+1)+' / '+g.players.length,'Слово у '+escapeHTML(p.name),p.country)+clockLine(60)+(me?'<h2>Ваша страна · '+me.country+'</h2>'+secretCard(me):'')+((host||me?.id===p.id)?'<section class="panel"><label for="speech">Обращение президента (можно выступить вслух)</label><textarea maxlength="600" id="speech"></textarea>'+btn('intro','Завершить выступление','primary')+'</section>':'');break;
 }
 case 'negotiation':case 'debate':
  main.innerHTML=heading('ОБЩЕЕ ОБСУЖДЕНИЕ',g.round?'Обсуждение ночи '+g.round:'Первые переговоры','Обсудите услышанное и договоритесь о союзах.',g.phase==='debate'?control('countNight','Объявить последствия'):control('beginChoice','Начать первую ночь'))+clockLine(90)+worldBoard();break;
 case 'choice':
  if(!networkMode||me?.alive&&!g.choices[me.id])renderChoice(networkMode?me:nextVoter(g));
  else main.innerHTML=heading('НОЧЬ '+g.round,host?'Президенты принимают решения':me?.alive?'Решение принято':'Наблюдение','Выступления начнутся утром.')+progressNames(Object.keys(g.choices).map(Number));
  if(host&&g.hostChoices)main.innerHTML+=decisionList(g.hostChoices);
  break;
 case 'sealed':
  main.innerHTML=heading('НОЧЬ '+g.round,'Все ходы у ведущего','Утром каждый президент расскажет, что сделал.',control('reveal','Разбудить страны'))+(g.hostChoices?decisionList(g.hostChoices):'');break;
 case 'morning':{
  const p=roundOrder(g)[g.turn];
  main.innerHTML=heading('УТРО '+g.round+' · '+(g.turn+1)+' / '+survivors(g).length,p.country+' · '+escapeHTML(p.name),'Объявите ход. Оставшееся время можно посвятить переговорам.',control('nextSpeech',g.turn+1===survivors(g).length?'Открыть общее обсуждение':'Передать слово'))+clockLine(60)+decisionList(networkMode?g.spoken:disclosed(g));break;
 }
 case 'report':stage=4;renderReport();break;
 case 'farewell':{
  const p=g.players[g.last.lost[g.turn]];
  main.innerHTML=heading('ПРОЩАЛЬНОЕ СЛОВО',p.country+' · '+escapeHTML(p.name),'Страна выбывает. Президент может обратиться к остальным.',control('nextSpeech','Завершить прощание'))+clockLine(30);break;
 }
 case 'final':renderFinal();break;
 }
 if(!networkMode&&g.phase==='intro')main.insertAdjacentHTML('beforeend',clockLine());
 if(host&&['intro','morning','farewell'].includes(g.phase)){
  const order=g.phase==='intro'?g.players:g.phase==='morning'?roundOrder(g):g.last.lost.map(id=>g.players[id]);
  const upcoming=order.slice(g.turn+1);
  const queue='<aside class="speaker-queue"><strong>Дальше по очереди</strong><p>'+ (upcoming.length?upcoming.map(p=>escapeHTML(p.name)).join(' → '):'Это последнее выступление в круге.')+'</p></aside>';
  $('.host-clock')?.insertAdjacentHTML('afterend',queue);
 }
 if(host&&networkMode&&g.phase==='choice'){
  const waiting=survivors(g).filter(p=>!g.choices[p.id]);
  $('.ready-list')?.insertAdjacentHTML('beforebegin','<aside class="speaker-queue"><strong>Ждём ночной ход</strong><p>'+waiting.map(p=>escapeHTML(p.name)).join(', ')+'</p></aside>');
 }
 if(g.phase!=='final')main.insertAdjacentHTML('beforeend',allianceTools(me));
 updateClock();refreshMessages();
}

