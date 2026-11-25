// Общий набор условных знаков штаба.
const GLYPHS = {
 grid:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
 book:'<path d="M12 5C8 3 5 3 2 4v15c4-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-6-1-10 1v15"/>',
 log:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
 users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m1 3c3 0 4 2 4 5"/>',
 person:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
 snow:'<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4m10 12-1-4 4-1M4 13l4 1-1 4m10-12-1 4 4 1"/>',
 wave:'<path d="M2 7q2 3 5 0 2 3 5 0 2 3 5 0 2 3 5 0M2 12q2 3 5 0 2 3 5 0 2 3 5 0 2 3 5 0M2 17q2 3 5 0 2 3 5 0 2 3 5 0 2 3 5 0"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',check:'<path d="m5 12 4 4L19 6"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
 shield:'<path d="m12 2 8 3v6c0 5-3 8-8 11-5-3-8-6-8-11V5z"/>',
 bomb:'<circle cx="10" cy="14" r="7"/><path d="m14 7 3-3 2 2-3 3m2-5c0-2 2-3 4-2"/>',
 file:'<path d="M5 2h9l5 5v15H5zM14 2v6h5M8 12h8m-8 4h6"/>',
 lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
 flag:'<path d="M5 22V3m0 1c6-4 8 5 15 0v10c-7 5-9-4-15 0"/>',
 target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
 monitor:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>',
 globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4.5" ry="9"/><path d="M3 12h18"/>',
 chevron:'<path d="m8 4 8 8-8 8"/>',play:'<path d="m7 3 14 9-14 9z"/>'
};
const icon = (name,size=18) => '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(GLYPHS[name]||'')+'</svg>';
const emblem = '<svg class="emblem" viewBox="0 0 46 41" aria-hidden="true"><g fill="currentColor"><path d="M1 28 19 3h7L8 28zM8 38 33 3h8L16 38zM22 38l20-28v12L31 38z"/></g></svg>';
const scenarioIcon = {winter:'snow',flood:'wave',sun:'sun'};
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2,'0');
const signed = n => n > 0 ? '+'+n : String(n).replace('-','−');
const sites = [[140,73],[393,122],[632,72],[293,192],[511,47],[84,181],[739,153],[271,62],[546,199],[432,216],[666,216],[61,118]];
// Ломаные задают материки и проливы; дробление добавляет детали береговой линии.
const shores=[
 [[-14,10],[63,15],[83,27],[145,12],[195,38],[191,55],[167,64],[184,78],[222,75],[232,107],[193,97],[177,127],[128,140],[117,161],[139,176],[111,184],[88,174],[67,199],[20,216],[-16,207]],
 [[231,-10],[359,-8],[388,20],[364,36],[403,45],[400,68],[374,80],[397,100],[430,96],[441,121],[409,145],[353,145],[337,161],[343,187],[319,208],[282,219],[267,201],[292,176],[286,150],[252,132],[266,108],[244,82],[257,59],[230,43]],
 [[472,-8],[596,-8],[572,21],[594,36],[557,47],[539,69],[507,63],[484,77],[468,52],[478,25],[451,20]],
 [[814,15],[816,231],[773,237],[743,214],[713,232],[674,225],[649,244],[624,225],[634,198],[608,177],[572,185],[556,163],[521,176],[503,161],[536,141],[571,147],[584,130],[562,113],[583,91],[606,108],[625,91],[613,76],[631,47],[657,58],[684,37],[710,46],[752,26]],
 [[403,200],[428,184],[452,193],[478,214],[462,233],[436,241],[418,229],[388,241],[394,220]],
 [[515,195],[543,182],[567,200],[550,220],[529,217]],[[155,200],[164,194],[178,199],[169,211]],[[708,5],[726,10],[720,20],[704,18]]
];
function coast(points,seed){
 let vertices=points;
 for(let pass=0;pass<3;pass++){
  const result=[];
  for(let i=0;i<vertices.length;i++){
   const [x,y]=vertices[i],[a,b]=vertices[(i+1)%vertices.length];
   const bend=Math.sin((i+1)*13.083+seed*2.17+pass)*.19;
   result.push([x,y],[(x+a)/2+(b-y)*bend,(y+b)/2-(a-x)*bend]);
  }
  vertices=result;
 }
 return 'M'+vertices.map(([x,y])=>x.toFixed(1)+','+y.toFixed(1)).join('L')+'Z';
}
const coastlines=shores.map(coast).join('');
function tacticalMap(game,stage=4) {
  const last=game.last, reveal=game.phase==='report';
  const terrain='<defs><clipPath id="shore"><path d="'+coastlines+'"/></clipPath><pattern id="relief" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5 5 0" stroke="#72807b" opacity=".14"/></pattern></defs><path d="'+coastlines+'" fill="#35413f" stroke="#53615e"/><path d="'+coastlines+'" fill="url(#relief)"/><g clip-path="url(#shore)" fill="none" stroke="#79867d" stroke-width="1" stroke-dasharray="3 3" opacity=".8"><path d="m15 25 43 41 46 9 9 24 34 10 28 36M12 166l42-17 25 10 39-20 30-29m107-43 45 17 17 27 45 2 43-26m-88 24-5 36 20 27M577 117l62 13 25-17 48 19 30-30 42 7m-120 4 9-27-18-21 30-28m-14 88 8 34-23 35-40 14"/></g>';
  const routes=reveal && stage===1 ? last.flights.map(({from,to,count})=>{
    const [x,y]=sites[from],[a,b]=sites[to],d='M'+x+' '+y+' Q'+((x+a)/2)+' '+(Math.min(y,b)-40)+' '+a+' '+b;
    return '<path class="trajectory" d="'+d+'"/><circle r="4" fill="#ffb358"><animateMotion dur="1.4s" repeatCount="indefinite" path="'+d+'"/></circle><text x="'+((x+a)/2)+'" y="'+((y+b)/2-24)+'" fill="#ffcb7b">×'+count+'</text>';
  }).join(''):'';
  const nodes=game.players.map(p=>{
    const [x,y]=sites[p.id], old=reveal && stage<3 ? last.beforePlayers[p.id] : p;
    const shield=reveal && stage===2 && last.blocked.includes(p.id);
    const improved=reveal && stage===0 && p.reforms>old.reforms;
    return '<g transform="translate('+x+' '+y+')" class="'+(old.alive?'map-live':'map-dead')+'">'+(shield?'<circle class="intercept" r="18"/>':'')+(improved?'<text class="reform-pop" x="0" y="-14" text-anchor="middle">+1</text>':'')+'<circle r="8" fill="#192022" stroke="currentColor"/>'+(old.alive?'<circle r="3" fill="currentColor"/>':'<path d="m-3-3 6 6m0-6-6 6" stroke="currentColor"/>')+'<text y="22" text-anchor="middle">'+escapeHTML(p.country)+'</text></g>';
  }).join('');
  return '<svg class="tactical-map" viewBox="0 0 810 260" role="img" aria-label="Карта стран">'+terrain+routes+nodes+'</svg>';
}
