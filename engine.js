/* Настройки адаптации. Набор сценариев можно менять независимо от механики. */
const RULES = Object.freeze({
  scenarios: ['winter', 'flood', 'sun'], minPlayers: 4, maxPlayers: 12,
  bombs: 5, shields: 5, threshold: 5, reformAwards: [3, 2, 1],
  finishAtReformed: 3, finishAtSurvivors: 3
});
const SCENARIOS = {
  winter: {title:'Долгая зима', color:'#a8c9e3', type:'Климатический кризис',
    short:'Лето так и не пришло. Города учатся жить среди льда.',
    story:'Шестой год подряд пролив не оттаял. Южные теплицы требуют угля, а портовые города просят открыть границы. Сегодня совет решит, кому достанется последний состав с зерном.'},
  flood: {title:'Великий потоп', color:'#8fc9b4', type:'Океанический кризис',
    short:'Море стирает границы. Суша становится привилегией.',
    story:'Старые столицы ушли под воду. Караваны пришвартованы к крышам, а на перевалах уже стоят таможни. Делегации собираются на плавучем вокзале, чтобы разделить оставшуюся сушу.'},
  sun: {title:'Солнечная буря', color:'#eeb889', type:'Геомагнитный кризис',
    short:'Связь оборвалась. Мир остался один на один с Солнцем.',
    story:'Третья вспышка погасила континентальную сеть. Между станциями ходят курьеры, в обсерваториях дежурят вручную. Решите, кому доверить чертежи первой защищённой линии связи.'}
};
const COUNTRIES = [
  ['Вельмар','Республика полярных верфей'], ['Орсена','Союз горных кантонов'],
  ['Тарвин','Федерация речных гаваней'], ['Лиорра','Содружество островных садов'],
  ['Эсвик','Северная лига инженеров'], ['Мерид','Республика соляных озёр'],
  ['Кардаль','Княжество медных хребтов'], ['Равенаар','Союз пограничных городов'],
  ['Андера','Республика степных караванов'], ['Сивель','Совет лесных общин'],
  ['Норвейн','Вольные земли тундры'], ['Истрель','Федерация маячных островов']
];
function shuffled(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; --i) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function newGame(names, scenario) {
  if (!RULES.scenarios.includes(scenario) || names.length < RULES.minPlayers || names.length > RULES.maxPlayers || names.some(n => !n.trim())) throw Error('Проверьте имена и сценарий.');
  const countries = shuffled(COUNTRIES);
  const players = names.map((name,id) => ({id,name:name.trim(),country:countries[id][0],culture:countries[id][1],alive:true,bombs:0,shields:0,reforms:0,award:0,reformed:null,speech:''}));
  for (const p of players) {
    [p.ally,p.enemy] = shuffled(players.filter(q => q.id !== p.id).map(q => q.id));
  }
  return {version:1,scenario,players,phase:'intro',intro:0,round:0,choices:{},groups:[],log:[],last:null,reason:'',revision:0};
}
const survivors = game => game.players.filter(p => p.alive);
const nextVoter = game => survivors(game).find(p => !game.choices[p.id]);
function validateChoice(game,p,choice,simultaneous=false) {
  if (!p?.alive || game.phase !== 'choice' || game.choices[p.id] || (!simultaneous && p !== nextVoter(game))) throw Error('Этот ход уже закрыт.');
  if (!['reform','bomb','shield'].includes(choice.action)) throw Error('Выберите одно основное действие.');
  if (choice.action === 'reform' && !choice.text?.trim()) throw Error('Напишите текст реформы.');
  if (choice.action === 'bomb' && p.bombs >= RULES.bombs || choice.action === 'shield' && p.shields >= RULES.shields) throw Error('Склад заполнен.');
  const available = p.bombs + Number(choice.action === 'bomb');
  if (!Number.isInteger(choice.launch) || choice.launch < 0 || choice.launch > available) throw Error('Проверьте количество бомб.');
  if (choice.launch && (!game.players[choice.target]?.alive || !Number.isInteger(choice.target) || choice.target === p.id)) throw Error('Выберите одну чужую действующую страну.');
}
function confirmChoice(game,p,choice,simultaneous=false) {
  validateChoice(game,p,choice,simultaneous);
  game.choices[p.id] = {action:choice.action,text:choice.action === 'reform' ? choice.text.trim() : '',launch:choice.launch,target:choice.launch ? choice.target : null};
  if (!nextVoter(game)) game.phase = 'sealed';
}
function resolveRound(game) {
  if (game.phase !== 'sealed' || nextVoter(game)) throw Error('Ожидаются решения игроков.');
  const active = survivors(game), before = active.filter(p => p.reformed !== null).length;
  const events = [[],[],[],[]], flights = [], incoming = new Map();
  const beforePlayers = game.players.map(p => ({id:p.id,alive:p.alive,reformed:p.reformed,reforms:p.reforms}));
  for (const p of active) {
    const c = game.choices[p.id];
    if (c.action === 'reform') {p.reforms++; events[0].push(p.country + ' принимает реформу «' + c.text + '».');}
    if (c.action === 'shield') {p.shields++; events[0].push(p.country + ' строит щит.');}
    if (c.action === 'bomb') {p.bombs++; events[0].push(p.country + ' строит бомбу.');}
    if (c.launch) {
      p.bombs -= c.launch;
      flights.push({from:p.id,to:c.target,count:c.launch});
      incoming.set(c.target,(incoming.get(c.target) || 0) + c.launch);
      events[1].push(p.country + ' → ' + game.players[c.target].country + ' · бомб отправлено: ' + c.launch + '.');
    }
  }
  const blocked = [], lost = [];
  for (const [id,count] of incoming) {
    const p = game.players[id];
    // Неуязвимая страна остаётся действующей. Попадания не расходуют её щиты.
    if (p.reformed !== null) {events[2].push(p.country + ' сохраняет неуязвимость.'); blocked.push(id); continue;}
    const intercepted = Math.min(count,p.shields);
    p.shields -= intercepted;
    if (intercepted) {events[2].push(p.country + ' перехватывает бомбы: ' + intercepted + '.'); blocked.push(id);}
    if (intercepted < count) {p.alive = false; lost.push(id); events[3].push(p.country + ' выбывает.');}
  }
  // Общий ранг занимает столько позиций, сколько стран разделили место.
  const award = RULES.reformAwards[before] || 0;
  for (const p of survivors(game).filter(p => p.reformed === null && p.reforms >= RULES.threshold)) {
    p.reformed = game.round; p.award = award;
    events[3].push(p.country + ' достигает порога. Место: ' + (before + 1) + ', очки: +' + award + '.');
  }
  if (!events[3].length) events[3].push('Все действующие страны сохранили свои позиции.');
  const living = survivors(game), reasons = [];
  if (living.filter(p => p.reformed !== null).length >= RULES.finishAtReformed) reasons.push('Порога реформ достигли как минимум три страны');
  if (living.length <= RULES.finishAtSurvivors) reasons.push(living.length ? 'Осталось действующих стран: ' + living.length : 'Все страны выбыли одновременно');
  game.reason = reasons.join('. ');
  game.last = {round:game.round,events,flights,blocked,lost,beforePlayers};
  const summary = {reforms:active.filter(p => game.choices[p.id].action === 'reform').length,
    launches:flights.length, lost:lost.length};
  game.log.push({round:game.round,events:events.flat(),summary});
  game.choices = {}; game.phase = 'report';
}
function scoreboard(game) {
  const rows = game.players.map(p => {
    const ally = p.alive && game.players[p.ally].alive ? 2 : 0;
    const enemy = p.alive ? (game.players[p.enemy].alive ? -2 : 2) : 0;
    return {p,ally,enemy,total:p.award + ally + enemy};
  }).sort((a,b) => Number(b.p.alive)-Number(a.p.alive) || b.total-a.total || a.p.id-b.p.id);
  // Все лидеры делят победу. Если никто не выжил, множество победителей пусто.
  return {rows,winners:rows.filter(r => r.p.alive && r.total === rows[0].total)};
}
if (typeof module !== 'undefined') module.exports = {RULES,SCENARIOS,newGame,survivors,nextVoter,confirmChoice,resolveRound,scoreboard};
