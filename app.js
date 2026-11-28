'use strict';
const $ = (s,root=document) => root.querySelector(s);
const $$ = (s,root=document) => [...root.querySelectorAll(s)];
const networkMode=location.protocol!=='file:' && !new URLSearchParams(location.search).has('local');
const SAVE='five-reforms.v1', DRAFT='five-reforms.lobby.v1';
function read(key) {try {return JSON.parse(localStorage.getItem(key));} catch {return null;}}
let game=networkMode?null:read(SAVE), setup=read(DRAFT) || {scenario:RULES.scenarios[0],names:['Игрок 1','Игрок 2','Игрок 3','Игрок 4']};
if(!game?.version || ![1,2].includes(game.version)) game=null;
if(!RULES.scenarios.includes(setup.scenario)) setup.scenario=RULES.scenarios[0];
let privateView=false, speechView=false, stage=4, timer=0, speaker=0, storageOK=true;
const main=$('#main'), modal=$('#modal');
const btn=(action,content,cls='secondary',attrs='')=>networkMode && ['beginChoice','advance','reveal'].includes(action) && !netRoom?.host ? '' : '<button type="button" data-act="'+action+'" class="'+cls+'" '+attrs+'>'+content+'</button>';
function save(key,value) {
  try {localStorage.setItem(key,JSON.stringify(value));storageOK=true;} catch {storageOK=false;}
  $('#save-state').textContent=storageOK?'Локальное сохранение':'Хранилище недоступно · партия в памяти';
}
function persist(){game.revision++;save(SAVE,game);}
function announce(msg){$('#announce').textContent=msg;}
function publicReset(){privateView=false;speechView=false;clearTimeout(timer);stage=4;if(modal.open)modal.close();}
function reloadPublic(){publicReset();game=read(SAVE);render();}
window.addEventListener('storage',e=>{if(!networkMode && e.key===SAVE)reloadPublic();});
window.addEventListener('pageshow',e=>{if(!networkMode && e.persisted)reloadPublic();});
document.addEventListener('visibilitychange',()=>{if(!networkMode && document.hidden && privateView){privateView=false;render();}});
function scene(){return SCENARIOS[game?.scenario || setup.scenario];}
function header(){
  $('#header').innerHTML='<div class="bar"><div class="brand">'+emblem+'<span>МИРОВОЙ КРИЗИС</span></div><span class="brand-line"></span><nav aria-label="Навигация">'+btn('home',icon('grid',15)+' Штаб','nav active')+btn('rules',icon('book',16)+' Как играть','nav')+btn('journal',icon('log',16)+' Журнал','nav')+'</nav><div class="online"><i class="status-dot"></i> Локальная сессия</div></div>';
}
function heading(kicker,title,sub,side=''){
  return '<div class="page-head"><div><div class="eyebrow"><span class="gold-line"></span>'+kicker+'</div><h1>'+title+'</h1><p>'+sub+'</p></div>'+side+'</div>'+phaseTrack();
}
function phaseTrack(){
 if(game?.version===2 || !game || game.phase==='intro' || game.phase==='final')return '';
 const current={negotiation:0,choice:1,sealed:2,report:stage<4?2:3}[game.phase];
 const labels=['Переговоры','Тайный выбор','Раскрытие','Итоги'];
 return '<ol class="phase-track" aria-label="Этапы раунда">'+labels.map((label,i)=>
  '<li '+(i===current?'aria-current="step"':i<current?'class="passed"':'')+'><span aria-hidden="true">'+(i<current?icon('check',13):i+1)+'</span>'+label+'</li>').join('')+'</ol>';
}
const panelHead=(ic,title,meta='')=>'<div class="panel-head"><h2>'+icon(ic,19)+title+'</h2>'+meta+'</div>';
function renderSetup(){
 if(setup.scenario==='summit'){showSetup();return;}

  const cards=RULES.scenarios.map((key,i)=>{
    const item=SCENARIOS[key], active=key===setup.scenario;
    return '<button type="button" class="scenario '+(active?'selected':'')+'" data-act="scenario" data-key="'+key+'" aria-pressed="'+active+'"><img src="assets/'+key+'.jpg" alt=""><span class="shade"></span><span class="card-top"><span class="tag">'+icon(scenarioIcon[key],14)+' СЦЕНАРИЙ '+pad(i+1)+'</span><span class="radio">'+(active?icon('check',13):'')+'</span></span><span class="card-copy"><strong>'+item.title+'</strong><span>'+item.short+'</span></span></button>';
  }).join('');
  const players=setup.names.map((name,i)=>'<div class="name-row"><span class="num">'+pad(i+1)+'</span><input autocomplete="off" maxlength="32" aria-label="Имя игрока '+(i+1)+'" value="'+escapeHTML(name)+'" data-name="'+i+'"><button class="remove" data-act="remove" data-i="'+i+'" aria-label="Убрать игрока '+(i+1)+'" '+(setup.names.length<=RULES.minPlayers?'disabled':'')+'>'+icon('x',14)+'</button></div>').join('');
  main.innerHTML=heading('КОМАНДНЫЙ ШТАБ','Подготовка партии','Выберите сценарий кризиса и соберите глав государств.',
    '<span class="head-meta">'+icon('monitor',17)+' Одно устройство</span>')+
    '<section class="scenarios" aria-labelledby="scenario-title"><div class="section-line"><h2 id="scenario-title">'+icon('globe',20)+' Сценарий кризиса</h2><span class="micro">СЦЕНАРИЙ '+pad(RULES.scenarios.indexOf(setup.scenario)+1)+' / '+pad(RULES.scenarios.length)+'</span></div><div class="card-grid">'+cards+'</div></section>'+
    '<div class="lower"><section class="panel players">'+panelHead('users','Участники','<span class="count"><b>'+pad(setup.names.length)+'</b> / '+RULES.maxPlayers+'</span>')+
    '<p class="hint">Введите имена игроков. Страны будут распределены случайно.</p><div class="names">'+players+'</div><div class="roster-bottom">'+btn('add',icon('plus',16)+' Добавить игрока','add',setup.names.length>=RULES.maxPlayers?'disabled':'')+'<span class="micro">'+RULES.minPlayers+'–'+RULES.maxPlayers+' ИГРОКОВ</span></div></section>'+
    '<aside class="panel briefing">'+panelHead('target','Задача партии')+'<div class="mission"><div class="mission-symbol">'+icon('flag',22)+'</div><div><strong>Проведите пять реформ</strong><p>Сохраните страну, учитывая интересы тайного союзника и врага.</p></div></div><div class="stock-info"><span>'+icon('shield',16)+' До '+RULES.shields+' щитов</span><span>'+icon('bomb',16)+' До '+RULES.bombs+' бомб</span></div>'+btn('start','Начать партию '+icon('arrow',19),'primary full')+'</aside></div>';
}
function infoModal(title,body,extra=''){
  modal.innerHTML='<div class="modal-head"><h2 id="modal-title">'+title+'</h2>'+btn('close',icon('x'),'icon-button','aria-label="Закрыть"')+'</div><div class="modal-body">'+body+'</div>'+extra;
  if(!modal.open)modal.showModal();
}
function rules(){
 if(!game||game.version===2){showGuide();return;}
 const r=RULES;
 infoModal('Правила партии','<p>Каждый игрок возглавляет страну. Чтобы победить, переживите кризис и наберите больше всех очков.</p>'+
 '<h3>Начало и переговоры</h3><p>В нулевом раунде изучите тайную карточку, затем представьте страну, её курс и реакцию на кризис. С первого раунда создавайте коалиции. Приглашения добровольны. Союзники могут вести личные переговоры и выбирать друг друга целью.</p>'+
 '<h3>Одно действие за раунд</h3><p>Напишите непустую реформу либо постройте щит или бомбу. На складе помещается до '+r.shields+' щитов и '+r.bombs+' бомб. Запасы сохраняются между раундами.</p>'+
 '<h3>Пуск и защита</h3><p>Дополнительно отправьте любое число доступных бомб в одну чужую действующую страну. Новую бомбу можно запустить сразу. Все решения вступают в силу одновременно. Каждый щит, включая новый, расходуется на один перехват. Любое попадание без щита выводит страну из игры. Её подтверждённый залп всё равно состоится.</p>'+
 '<h3>Пять реформ</h3><p>Пережив раунд пятой реформы, страна получает 3, 2 или 1 очко по очерёдности достижения и со следующего раунда становится неуязвимой. Она продолжает ходить. При общем месте все получают одинаковые очки и вместе занимают соответствующее число позиций.</p>'+
 '<h3>Финал и тайные карточки</h3><p>Партия завершается после полного расчёта, если порог пережили три страны или в игре осталось не более трёх. Выжившим начисляется +2 за выбывшего врага или −2 за выжившего, а также +2 за выжившего союзника или 0 за выбывшего. Победа при равенстве общая. При гибели всех стран победителя нет.</p>');
}
function journal(){
 const entries=game?.log || [];
 if(!entries.length){infoModal('Журнал событий','<p>Здесь появятся публичные выступления и результаты раскрытых раундов.</p>');return;}
 infoModal('Журнал событий','<label for="log-filter">Поиск по событиям</label><input type="search" id="log-filter" placeholder="Страна, коалиция или слово из реформы"><div id="log-rounds"></div>');
 journalRounds('');
}
function journalRounds(query){
 const rounds=new Map();
 for(const entry of game.log){
  if(!rounds.has(entry.round))rounds.set(entry.round,{events:[],summary:null});
  const round=rounds.get(entry.round);
  round.events.push(...entry.events);
  if(entry.summary)round.summary=entry.summary;
 }
 const needle=query.trim().toLocaleLowerCase('ru');
 const rows=[];
 for(const [number,round] of [...rounds].reverse()){
  const events=round.events.filter(t=>t.toLocaleLowerCase('ru').includes(needle));
  if(!events.length)continue;
  const s=round.summary;
  const caption=needle?'Совпадений: '+events.length:s?'Реформы: '+s.reforms+' · Залпы: '+s.launches+' · Потери: '+s.lost:'Событий: '+events.length;
  rows.push('<details class="log-round" '+(!rows.length||needle?'open':'')+'><summary><strong>'+(number?'Раунд '+pad(number):'Представление стран')+'</strong><small>'+caption+'</small></summary><ol>'+events.map(t=>'<li>'+escapeHTML(t)+'</li>').join('')+'</ol></details>');
 }
 $('#log-rounds').innerHTML=rows.join('')||'<p role="status">Совпадений нет. Попробуйте другое слово.</p>';
}
function renderTransfer(p,intro){
  const ready=intro?game.intro:Object.keys(game.choices).length, total=intro?game.players.length:survivors(game).length;
  main.innerHTML=heading('РАУНД '+pad(game.round),intro?'Представление стран':'Тайный выбор',intro?'Главы государств по очереди знакомятся со своими назначениями.':'Каждый глава государства подтверждает решение лично.')+
    '<section class="transfer panel"><div class="private-icon">'+icon('lock',30)+'</div><div class="micro">ПЕРЕДАЧА УСТРОЙСТВА</div><h2>Передайте устройство игроку<br><em>'+escapeHTML(p.name)+'</em></h2><p>Остальные игроки отворачиваются.</p>'+btn('unlock',intro?'Открыть мою карточку '+icon('arrow'):'Открыть мой ход '+icon('arrow'),'primary')+'</section>'+
    '<div class="readiness"><span class="micro">ГОТОВНОСТЬ '+pad(ready)+' / '+pad(total)+'</span><div>'+ (intro?game.players:survivors(game)).map(q=>'<span class="ready-name">'+icon((intro?q.id<game.intro:!!game.choices[q.id])?'check':'person',14)+' '+escapeHTML(q.name)+'</span>').join('')+'</div></div>';
}
function secretCard(p){
 return '<section class="panel secret">'+panelHead('lock','Тайная карточка')+'<div class="secrets"><div><span class="micro">ВЫНУЖДЕННЫЙ СОЮЗНИК</span><strong>'+(p.allyCountry||game.players[p.ally].country)+'</strong></div><div><span class="micro">ВРАГ</span><strong>'+(p.enemyCountry||game.players[p.enemy].country)+'</strong></div></div></section>';
}
function renderIntro(){
 const p=game.players[game.intro];
 if(!privateView && !speechView){renderTransfer(p,true);return;}
 if(privateView){
  main.innerHTML=heading('ЛИЧНОЕ ДОСЬЕ · '+escapeHTML(p.name),p.country,p.culture)+secretCard(p)+'<p class="hint">Запомните назначения. После закрытия карточки можно показать экран всем.</p>'+btn('speech','Скрыть карточку и представить страну '+icon('arrow'),'primary');return;
 }
 main.innerHTML=heading('РАУНД 00 · СЛОВО ДЕЛЕГАТУ',p.country,escapeHTML(p.name)+' · '+p.culture)+
 '<div class="lower"><section class="panel">'+panelHead('flag','Обращение к совету')+'<p>Представьте страну, обозначьте политический курс и расскажите, как вы ответите на кризис.</p><label for="speech">Тезисы выступления <small>по желанию</small></label><textarea id="speech" maxlength="600" placeholder="Наше первое решение…"></textarea>'+btn('introDone','Завершить выступление '+icon('arrow'),'primary')+'</section>'+scenarioBrief()+'</div>';
}
function scenarioBrief(){return '<aside class="panel scene-note"><img src="assets/'+sceneArt(game.scenario)+'" alt=""><div><span class="micro">СВОДКА КРИЗИСА</span><h2>'+scene().title+'</h2><p>'+scene().story+'</p></div></aside>';}
function countryList(){return '<div class="country-list">'+game.players.map(p=>'<article style="border-left:3px solid '+(game.groups.find(g=>g.members.length>1&&g.members.includes(p.id))?.color||'transparent')+'" class="country '+(!p.alive?'out':'')+'"><div><strong>'+p.country+'</strong><small>'+escapeHTML(p.name)+'</small></div><div class="country-progress" aria-label="Реформ: '+p.reforms+'">'+Array.from({length:reformGoal(game)},(_,i)=>'<i class="'+(i<p.reforms?'on':'')+'"></i>').join('')+'<small>'+p.reforms+' / '+reformGoal(game)+'</small></div><div class="stock">'+icon('shield',14)+p.shields+' '+icon('bomb',14)+p.bombs+'</div><span class="micro">'+(!p.alive?'ВЫБЫЛА':p.reformed!==null?'ИММУНИТЕТ':'В СТРОЮ')+'</span></article>').join('')+'</div>';}
function mapPanel(reveal=false){if(game.version===2)return worldBoard();return '<section class="map-panel"><div class="map-caption"><span>'+icon('globe',14)+' КАРТА РЕГИОНА</span><span>'+scene().title.toUpperCase()+'</span></div>'+tacticalMap(game,reveal?stage:4)+'</section>';}
function coalitionList(){
 return game.groups.length?game.groups.map(g=>'<div class="group-row"><i style="background:'+g.color+'"></i><div><strong>'+escapeHTML(g.name)+'</strong><small>'+g.members.map(i=>game.players[i].country+(game.players[i].alive?'':' (выбыла)')).join(', ')+'</small>'+(g.pending.length?'<small>Приглашены: '+g.pending.map(i=>game.players[i].country).join(', ')+'</small>':'')+'</div></div>').join(''):'<p class="hint">Пока нет коалиций. Предложите другим странам союз.</p>';
}
function renderTable(){
 main.innerHTML=heading('РАУНД '+pad(game.round)+' · ОБЩИЙ ЭКРАН','Переговоры','Обсудите реформы, предложите союз или договоритесь о личной встрече.',btn('beginChoice','К тайному выбору '+icon('arrow'),'primary'))+
 '<div class="table-layout"><div>'+mapPanel()+'<section class="panel">'+panelHead('flag','Состояние стран','<span class="count">'+survivors(game).length+' в строю</span>')+countryList()+'</section></div><div><section class="panel">'+panelHead('users','Коалиции')+coalitionList()+btn('diplomacy','Открыть переговоры '+icon('arrow'),'secondary full')+'</section><section class="panel">'+panelHead('log','Последние события')+'<ul class="recent">'+(game.log.at(-1)?.events || []).slice(-3).map(t=>'<li>'+escapeHTML(t)+'</li>').join('')+'</ul>'+btn('journal','Весь журнал','text-button')+'</section></div></div>';
}
const COALITION_COLORS=['#f0b553','#8abade','#9ac9a7','#ce94ac','#c4a6ea','#d38a65'];
function diplomacy(){
 const active=survivors(game);if(networkMode)speaker=netRoom.me;if(!active.some(p=>p.id===speaker))speaker=active[0].id;
 const myGroup=game.version===2&&game.groups.find(g=>g.members.includes(speaker));
 const groups=game.groups.map(g=>'<div class="group-row"><i style="background:'+g.color+'"></i><div><strong>'+escapeHTML(g.name)+'</strong><small>'+g.members.map(i=>game.players[i].country).join(', ')+'</small></div><div class="group-actions">'+(g.pending.includes(speaker)?btn('accept','Вступить','secondary','data-g="'+g.id+'"')+btn('decline','Отказаться','text-button','data-g="'+g.id+'"'):g.members.includes(speaker)?btn('leave','Выйти','text-button','data-g="'+g.id+'"'):'')+'</div></div>').join('');
 infoModal('Переговоры о коалициях',(networkMode?'<p>Делегат · '+escapeHTML(game.players[speaker].name)+' · '+game.players[speaker].country+'</p>':'<label for="speaker">Слово у делегата</label><select id="speaker">'+active.map(p=>'<option value="'+p.id+'" '+(p.id===speaker?'selected':'')+'>'+escapeHTML(p.name)+' · '+p.country+'</option>').join('')+'</select><p class="hint">Передайте устройство выбранному делегату. Он отвечает на свои приглашения и предлагает союзы.</p>')+groups+(myGroup?'<h3>Пригласить в свой союз</h3>'+active.filter(p=>!myGroup.members.includes(p.id)&&!myGroup.pending.includes(p.id)).map(p=>btn('invite',p.country,'secondary','data-g="'+myGroup.id+'" data-to="'+p.id+'"')).join(''):'<h3>Предложить коалицию</h3><form id="coal-form"><label for="gname">Название</label><input id="gname" required maxlength="40" placeholder="Название коалиции"><fieldset><legend>Цвет коалиции</legend><div class="swatches">'+COALITION_COLORS.map((c,i)=>'<label style="--swatch:'+c+'"><input type="radio" name="color" value="'+c+'" '+(!i?'checked':'')+'><span></span><b class="sr">'+['Янтарный','Голубой','Зелёный','Розовый','Сиреневый','Медный'][i]+'</b></label>').join('')+'</div></fieldset><fieldset><legend>Пригласить страны</legend>'+active.filter(p=>p.id!==speaker).map(p=>'<label class="check-row"><input type="checkbox" name="invite" value="'+p.id+'">'+p.country+' · '+escapeHTML(p.name)+'</label>').join('')+'</fieldset><p class="form-error" role="alert"></p><button class="primary">Отправить приглашения</button></form>'));
}
function renderChoice(p=nextVoter(game)){
 if(!networkMode && !privateView){renderTransfer(p,false);return;}
 main.innerHTML=heading('РАУНД '+pad(game.round)+' · ЛИЧНЫЙ ЭКРАН',p.country,escapeHTML(p.name)+' · '+p.culture)+
 '<div class="lower"><form class="panel" id="choice-form">'+panelHead('target','Основное действие')+'<fieldset><legend class="sr">Выберите одно действие</legend><div class="action-options">'+[['reform','file','Реформа',false],['shield','shield','Щит',game.version!==2&&p.shields>=RULES.shields],['bomb','bomb','Бомба',game.version!==2&&p.bombs>=RULES.bombs]].map(([val,ic,label,disabled],i)=>'<label><input type="radio" name="action" value="'+val+'" '+(disabled?'disabled':'')+' '+(!i?'checked':'')+'><span>'+icon(ic,21)+label+(disabled?'<small>Склад полон</small>':'')+'</span></label>').join('')+'</div></fieldset><div id="reform-field"><label for="reform">Текст реформы</label><textarea id="reform" required placeholder="Как изменится жизнь в стране?"></textarea></div><fieldset class="launch"><legend>Запуск бомб</legend><p class="hint">Весь залп направляется в одну страну.</p><div class="inline-inputs"><label>Количество<select id="launch"></select></label><label>Цель<select id="target"><option value="">Выберите страну</option>'+survivors(game).filter(q=>q.id!==p.id).map(q=>'<option value="'+q.id+'">'+q.country+(q.reformed!==null?' · неуязвима':'')+'</option>').join('')+'</select></label></div></fieldset><p class="form-error" role="alert"></p><button class="primary full">Подтвердить решение '+icon('check')+'</button></form><div>'+secretCard(p)+'<section class="panel">'+panelHead('shield','Запасы страны')+'<p>Щиты · '+p.shields+(game.version===2?'':' / '+RULES.shields)+'　 Бомбы · '+p.bombs+(game.version===2?'':' / '+RULES.bombs)+'</p><p>Принято реформ · '+p.reforms+'</p></section></div></div>';
 updateLaunch();
}
function updateLaunch(){
 const a=$('[name=action]:checked').value, select=$('#launch'), count=Number(select.value),max=(networkMode?game.players[netRoom.me]:nextVoter(game)).bombs+Number(a==='bomb');
 $('#reform-field').hidden=a!=='reform';$('#reform').required=a==='reform';
 select.innerHTML=Array.from({length:max+1},(_,i)=>'<option '+(i===Math.min(count,max)?'selected':'')+' value="'+i+'">'+i+'</option>').join('');
 $('#target').disabled=!Number(select.value);$('#target').required=!$('#target').disabled;
}
function renderSealed(){main.innerHTML=heading('РАУНД '+pad(game.round)+' · ОБЩИЙ ЭКРАН','Решения приняты','Все страны подтвердили свой ход. Ведущий может открыть решения.')+mapPanel()+'<section class="panel reveal-ready"><div>'+panelHead('lock','Пакеты решений запечатаны')+'<p>'+survivors(game).length+' из '+survivors(game).length+' делегатов готовы к раскрытию.</p></div>'+btn('reveal','Раскрыть решения '+icon('play',16),'primary')+'</section>';}
const stages=['Решения стран','Запуск бомб','Работа щитов','Итоги раунда'];
function renderReport(){
 const complete=stage>=4, events=complete?game.last.events.flat():game.last.events[stage];
 main.innerHTML=heading('РАУНД '+pad(game.round)+' · ОБЩЕЕ РАСКРЫТИЕ',complete?'Итоги раунда':stages[stage],complete?'Все решения исполнены одновременно.':'Раскрытие подтверждённых решений.',complete?btn('advance',game.version===2&&game.last.lost.length?'Дать прощальное слово':game.reason?'Подвести итоги '+icon('arrow'):'Следующая ночь '+icon('arrow'),'primary'):btn('skip','Пропустить анимацию','secondary'))+
 mapPanel(true)+'<div class="steps">'+stages.map((s,i)=>'<span class="'+(stage===i?'current':'')+'">'+pad(i+1)+' '+s+'</span>').join('')+'</div><section class="panel">'+panelHead('log',complete?'События раунда':stages[stage])+'<ul class="events">'+(events.length?events:['Событий в этой фазе нет.']).map(t=>'<li>'+escapeHTML(t)+'</li>').join('')+'</ul></section>';
}
function tick(){if(stage>=4||game?.phase!=='report')return;timer=setTimeout(()=>{stage++;renderReport();tick();},1600);}
function renderFinal(){
 const {rows,winners}=scoreboard(game);
 const title=winners.length>1?'Общая победа':winners.length?'Победитель партии':'Победителя нет';
 main.innerHTML=heading('ФИНАЛ · РАУНД '+pad(game.round),title,escapeHTML(game.reason)+'.',btn('again','Новая партия '+icon('arrow'),'secondary'))+
 (winners.length?'<section class="winner panel"><div class="private-icon">'+icon('flag',29)+'</div><div><div class="micro">ПОБЕДА · '+signed(winners[0].total)+' ОЧК.</div><h2>'+winners.map(r=>r.p.country).join(' · ')+'</h2><p>'+winners.map(r=>escapeHTML(r.p.name)).join(', ')+'</p></div></section>':'')+
 '<section class="panel">'+panelHead('log','Итоговый зачёт')+'<p class="hint">Тайные карточки раскрыты. Очки за союзника и врага начисляются выжившим.</p><div class="score-wrap"><table><thead><tr><th>Страна</th><th>Реформы</th><th>Союзник</th><th>Враг</th><th>Сумма</th></tr></thead><tbody>'+rows.map(r=>'<tr><th>'+r.p.country+'<small>'+escapeHTML(r.p.name)+' · '+(r.p.alive?'выжила':'выбыла')+'</small></th><td>'+signed(r.p.award)+'</td><td>'+game.players[r.p.ally].country+' <b>'+signed(r.ally)+'</b></td><td>'+game.players[r.p.enemy].country+' <b>'+signed(r.enemy)+'</b></td><td><strong>'+signed(r.total)+'</strong></td></tr>').join('')+'</tbody></table></div></section>';
}
function render(focus=false){
 if(networkMode){netRender();return;}
 document.documentElement.style.setProperty('--scenario',scene().color);
 document.body.classList.toggle('in-game',Boolean(game));
 header();
 if(!game)renderSetup();else if(game.version===2)showRender();else ({intro:renderIntro,negotiation:renderTable,choice:renderChoice,sealed:renderSealed,report:renderReport,final:renderFinal})[game.phase]();
 if(focus){window.scrollTo(0,0);main.focus({preventScroll:true});}
}
document.addEventListener('input',e=>{
 if(e.target.id==='log-filter')journalRounds(e.target.value);
 if(e.target.matches('[data-name]')){setup.names[Number(e.target.dataset.name)]=e.target.value;save(DRAFT,setup);}
});
document.addEventListener('change',e=>{
 if(e.target.id==='speaker'){speaker=Number(e.target.value);diplomacy();}
 if(e.target.name==='action'||e.target.id==='launch')updateLaunch();
});
document.addEventListener('submit',e=>{
 e.preventDefault();
 const f=e.target;
 if(networkMode){netSubmit(f);return;}
 if(f.id==='choice-form'){
  const c={action:$('[name=action]:checked',f).value,text:$('#reform').value,launch:Number($('#launch').value),target:$('#target').value===''?null:Number($('#target').value)};
  try{confirmChoice(game,nextVoter(game),c);}catch(err){$('.form-error',f).textContent=err.message;return;}
  privateView=false;persist();render(true);
 }
 if(f.id==='coal-form'){
  const invitations=$$('input[name=invite]:checked',f).map(i=>Number(i.value)), n=$('#gname').value.trim();
  if(!n || !invitations.length){$('.form-error',f).textContent='Введите название и пригласите хотя бы одну страну.';return;}
  const id=game.revision+1;game.groups.push({id,name:n,color:$('[name=color]:checked',f).value,members:[speaker],pending:invitations});
  game.log.push({round:game.round,events:[game.players[speaker].country+' предлагает коалицию «'+n+'».']});
  persist();render();diplomacy();
 }
});
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');if(!el || el.disabled)return;
 const a=el.dataset.act;
 if(['timerToggle','timerExtend','timerReset'].includes(a)){
  const command=a==='timerToggle'?(game.clock?.pausedMs!=null?'resume':'pause'):a==='timerExtend'?'extend':'reset';
  if(networkMode)commit({type:'timer',command,phase:game.phase,round:game.round,turn:game.turn});
  else{adjustTimer(game,command,Date.now());persist();updateClock();}
  return;
 }
 if(a==='allianceChat'){allianceChat(Number(el.dataset.g));return;}
 if(a==='invite'){
  const group=Number(el.dataset.g),target=Number(el.dataset.to);
  if(networkMode){commit({type:'invite',group,target,phase:game.phase,round:game.round});return;}
  game.groups.find(g=>g.id===group).pending.push(target);persist();render();diplomacy();return;
 }
 if(networkMode){netClick(a,el);return;}
 if(a==='close'){modal.close();return;}
 if(a==='rules'){rules();return;}
 if(a==='journal'){journal();return;}
 if(a==='home'){if(modal.open)modal.close();if(privateView){privateView=false;render(true);}else window.scrollTo(0,0);return;}
 if(a==='scenario'){setup.scenario=el.dataset.key;save(DRAFT,setup);render();$('.scenario.selected').focus({preventScroll:true});return;}
 if(a==='add'){if(setup.names.length<RULES.maxPlayers)setup.names.push('Игрок '+(setup.names.length+1));save(DRAFT,setup);render();const input=$$('[data-name]').at(-1);input.focus();input.select();return;}
 if(a==='remove'){if(setup.names.length>RULES.minPlayers)setup.names.splice(Number(el.dataset.i),1);save(DRAFT,setup);render();$('[data-act=add]').focus();return;}
 if(a==='start'){
  const missing=setup.names.findIndex(n=>!n.trim());if(missing>=0){const f=$('[data-name="'+missing+'"]');f.setCustomValidity('Введите имя игрока.');f.reportValidity();f.addEventListener('input',()=>f.setCustomValidity(''),{once:true});return;}
  game=newGame(setup.names,setup.scenario);publicReset();
 } else if(a==='unlock'){privateView=true;render(true);return;}
 else if(a==='speech'){privateView=false;speechView=true;render(true);return;}
 else if(a==='introDone'){
  const p=game.players[game.intro];p.speech=$('#speech').value.trim();
  game.log.push({round:0,events:[p.country+' · '+p.name+' представляет страну.'+(p.speech?' «'+p.speech+'»':'')]});
  game.intro++;speechView=false;if(game.version===2)nextSpeech(game);else if(game.intro===game.players.length){game.phase='negotiation';game.round=1;}
 }else if(a==='diplomacy'){diplomacy();return;}
 else if(['accept','decline','leave'].includes(a)){
  const g=game.groups.find(g=>g.id===Number(el.dataset.g));if(!g)return;
  if(a==='leave'){g.members=g.members.filter(i=>i!==speaker);if(!g.members.length)game.groups=game.groups.filter(x=>x!==g);}
  else {if(game.version===2&&a==='accept'&&game.groups.some(c=>c.members.includes(speaker))){infoModal('Вы уже в союзе','<p>Сначала выйдите из текущего союза.</p>');return;}if(!g.pending.includes(speaker))return;g.pending=g.pending.filter(i=>i!==speaker);if(a==='accept')g.members.push(speaker);}
  game.log.push({round:game.round,events:[game.players[speaker].country+({accept:' вступает в коалицию ',decline:' отклоняет приглашение в коалицию ',leave:' покидает коалицию '}[a])+'«'+g.name+'».']});
  persist();render();diplomacy();return;
 }else if(game?.version===2&&['beginChoice','reveal','nextSpeech','countNight','advance'].includes(a)){showStep(game,a);privateView=false;}
 else if(a==='beginChoice'){game.phase='choice';privateView=false;}
 else if(a==='reveal'){resolveRound(game);stage=matchMedia('(prefers-reduced-motion: reduce)').matches?4:0;persist();render(true);tick();return;}
 else if(a==='skip'){clearTimeout(timer);stage=4;render(true);return;}
 else if(a==='advance'){if(game.reason)game.phase='final';else{game.round++;game.phase='negotiation';}}
 else if(a==='again'){infoModal('Начать новую партию?','<p>Текущий итоговый зачёт и журнал сменятся новой партией. Имена игроков сохранятся.</p>', '<div class="modal-foot">'+btn('close','Оставить итоги')+btn('restart','Новая партия','primary')+'</div>');return;}
 else if(a==='restart'){modal.close();game=null;try{localStorage.removeItem(SAVE);}catch{}publicReset();render(true);return;}
 else return;
 persist();render(true);
});
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();}});

