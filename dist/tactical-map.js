// A reading map: sourced place membership, editorial layout, never surveyed streets.
const NS='http://www.w3.org/2000/svg';
const make=(tag,attrs,parent)=>{const e=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs||{}))e.setAttribute(k,v);parent?.append(e);return e;};
const label=(parent,text,x,y,cls,maxWidth)=>{const e=make('text',{x,y,class:cls},parent);e.textContent=text;if(maxWidth)e.dataset.fitWidth=String(maxWidth);return e;};
// Measure the translated glyphs, not the source-language character count. The
// observer also refits labels after i18n changes their text in an existing frame.
function fitTranslatedLabels(frame){
 let pending=false;
 const schedule=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;if(!frame.isConnected)return;for(const text of frame.querySelectorAll('text[data-fit-width]')){text.removeAttribute('textLength');text.removeAttribute('lengthAdjust');const limit=Number(text.dataset.fitWidth),natural=text.getComputedTextLength();if(natural>limit&&limit>0){text.setAttribute('textLength',String(limit));text.setAttribute('lengthAdjust','spacingAndGlyphs');}}});};
 const observer=new MutationObserver(schedule);observer.observe(frame,{subtree:true,childList:true,characterData:true});
 document.fonts?.ready.then(schedule);schedule();return schedule;
}
export const relationLabels={present:'当前地点',remote:'远程／场外',memory:'回忆场景',nonphysical:'非物理空间'};
export function factionColor(p) {
 const n=p.name||p.factionName||p.factionId;
 return /罗德|rhodes|调查|近卫|lungmen/i.test(n)?'#86dacf':/整合|reunion|深池|dublinn/i.test(n)?'#f1aa76':'#c5acd9';
}

const clamp=(v,min,max)=>Math.min(Math.max(min,v),max);
const intersects=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const rowHeight=84, headHeight=50;
const zoomBounds=({width:w,height:h})=>w<=720?{x:w-106,y:h-285,w:106,h:285}:{x:w-80,y:h-189,w:80,h:189};

// Fit each place label and its entire squad list together. Bounds include
// breathing room, so shared locations stay together even on portrait screens.
function nearestBox(point,w,h,canvas,occupied){
 const {width,height}=canvas;
 const x=clamp(point.x-w/2,12,width-w-12),y=clamp(point.y-24,12,height-h-12);
 const xs=[x,12,width-w-12],ys=[y,12,height-h-12];
 for(const b of occupied){xs.push(b.x-w,b.x+b.w);ys.push(b.y-h,b.y+b.h);}
 let best=null,cost=Infinity;
 for(const left of xs)for(const top of ys){
  if(left<11.99||top<11.99||left+w>width-11.99||top+h>height-11.99)continue;
  const d=(left-x)**2+(top-y)**2;
  if(d>=cost)continue;
  const box={x:left,y:top,w,h};
  if(!occupied.some(b=>intersects(box,b))){best=box;cost=d;}
 }
 return best;
}
export function layoutPlaces(spatial,{width=1200,height=740}={}){
 const narrow=width<=720;
 return spatial.places.map(p=>({...p,
  x:width*(.14+.72*(p.x-195)/830),
  y:height*((narrow ? .1 : .12)+.70*(p.y-160)/400),
  stops:spatial.nodes.filter(n=>n.placements.some(a=>a.locationId===p.id)).map(n=>n.index)
 }));
}
export function arrangeMarkers(placements,places,compact=false,canvas={width:1200,height:740}){
 const groups=new Map(),occupied=[zoomBounds(canvas)],positions=new Map();
 for(const p of placements){
  if(!groups.has(p.locationId))groups.set(p.locationId,[]);
  groups.get(p.locationId).push(p);
 }
 for(const [id,group] of [...groups].sort((a,b)=>b[1].length-a[1].length)){
  const point=places.find(l=>l.id===id);
  if(!point)throw Error('Missing story place '+id);
  const w=compact?308:292,h=headHeight+rowHeight*group.length+6;
  const box=nearestBox(point,w,h,canvas,occupied);
  if(!box)throw Error('Missing group space '+id);
  occupied.push(box);
  const headerWidth=clamp(72+point.label.length*(compact?26:23),178,w);
  const anchor={...point,x:box.x+28,y:box.y+25,box:{...box,w:headerWidth,h:headHeight}};
  group.forEach((p,i)=>{
   const b={x:box.x+7,y:box.y+headHeight+rowHeight*i,w:w-14,h:rowHeight-5};
   positions.set(p.key,{...p,anchor,box:b,x:b.x,y:b.y});
  });
 }
 return placements.map(p=>positions.get(p.key));
}
export function arrangePlaceLabels(places,actors,canvas){
 const occupied=[zoomBounds(canvas)],result=new Map();
 for(const {anchor,box} of actors){
  if(!result.has(anchor.id)){result.set(anchor.id,anchor);occupied.push(anchor.box);}
  occupied.push(box);
 }
 const compact=canvas.width<=720;
 const rest=places.filter(p=>!result.has(p.id)).sort((a,b)=>b.label.length-a.label.length);
 for(const p of rest){
  const width=clamp(65+p.label.length*(compact?23:20),compact?170:148,compact?294:310);
  let box;
  for(const ratio of [1,.87,.72,.58]){
   box=nearestBox(p,Math.ceil(width*ratio),compact?52:46,canvas,occupied);
   if(box)break;
  }
  if(!box){result.set(p.id,null);continue;}
  result.set(p.id,{...p,x:box.x+26,y:box.y+box.h/2,box});
  occupied.push(box);
 }
 return result;
}

// Only documented transfers between consecutive on-site appearances get
// arrows. A dotted reading trace can also span intervening scenes.
export function confirmedOrigin(spatial,index,p) {
 const m=p.movement;
 if(!index||p.relation!=='present'||!m?.sources?.length||m.toLocationId!==p.locationId||m.fromLocationId===p.locationId)return null;
 const from=spatial.nodes[index-1].placements.find(a=>a.key===p.key&&a.relation==='present'&&a.locationId===m.fromLocationId);
 return from?.locationId||null;
}
export function storyEdges(spatial,index){
 const edges=new Map();
 for(const p of spatial.nodes[index].placements){
  if(p.relation!=='present')continue;
  const origin=confirmedOrigin(spatial,index,p);
  for(const member of p.characters.length?p.characters:[null]){
   const history=[];
   for(const n of spatial.nodes.slice(0,index+1)){
    const at=n.placements.find(a=>a.relation==='present'&&(member?a.characters.includes(member):a.key===p.key));
    if(at&&history.at(-1)!==at.locationId)history.push(at.locationId);
   }
   for(let i=1;i<history.length;i++){
    const from=history[i-1],to=history[i],id=from+'/'+to;
    const movement=i===history.length-1&&origin===from;
    if(!edges.has(id))edges.set(id,{from,to,color:factionColor(p),movement,names:[],keys:[]});
    const edge=edges.get(id);
    edge.movement ||= movement;
    edge.names.push(member||p.name);
    edge.keys.push(p.key);
   }
  }
 }
 return [...edges.values()];
}
// A quiet contour margin keeps the plan flat. It carries no route information.
function backdrop(frame,defs,id,width,height){
 const grid=make('pattern',{id:'survey-'+id,width:64,height:64,patternUnits:'userSpaceOnUse'},defs);
 make('path',{d:'M0 64V0H64',fill:'none',stroke:'#7298a2','stroke-opacity':'.13'},grid);
 make('path',{d:'M29 32H35M32 29V35',stroke:'#71939b','stroke-opacity':'.22'},grid);
 make('rect',{width,height,fill:`url(#survey-${id})`},frame);
 const margin=make('g',{'aria-hidden':'true',fill:'none',stroke:'#769e9e','stroke-width':1,'stroke-opacity':.16},frame);
 for(const transform of [`translate(0 ${height}) scale(1 -1)`,`translate(${width} 0) scale(-1 1)`]){
  const corner=make('g',{transform},margin);
  for(let i=0;i<11;i++){
   const a=1-i*.072;
   make('path',{d:'M0 197 Q72 185 86 142 T182 103 C276 125 244 33 323 42 Q412 61 455 0',transform:`scale(${a} ${a})`},corner);
  }
 }
 const arrow=make('marker',{id:'move-arrow-'+id,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:4.4,markerHeight:4.4,orient:'auto'},defs);
 make('path',{d:'M0 0L10 5L0 10Z',fill:'#f4ce89'},arrow);
}

function drawActor(actors,defs,p,chapter,resolveImage,onActor){
 const {w,h}=p.box, color=factionColor(p), title=p.name||p.factionName||p.factionId;
 const g=make('g',{'data-actor':p.key,'data-location':p.locationId,'data-relation':p.relation,tabindex:0,role:'button',class:'tactical-actor',
  transform:`translate(${p.x} ${p.y})`,'aria-label':`${title} · ${p.anchor.label} · ${relationLabels[p.relation]}`},actors);
 g.style.setProperty('--team-color',color);
 make('rect',{x:0,y:0,width:w,height:h,rx:5,class:'actor-ink'},g);
 make('path',{d:`M1 9 V${h-9}`,stroke:color,'stroke-width':3},g);
 const portraits=make('g',{class:'actor-portraits','aria-hidden':'true'},g);
 const chars=p.characters.slice(0,2),pair=chars.length===2;
 (chars.length?chars:[null]).forEach((name,i)=>{
  const asset=name&&resolveImage(name),x=pair?38+i*43:45,r=pair?28:30,y=h/2;
  make('circle',{cx:x,cy:y,r:r+1,class:'actor-ring'},portraits);
  if(asset){
   const dims=asset.dimensions||[180,180],box=asset.focusBox||[0,0,...dims];
   const clipId=`avatar-${chapter.id}-${p.factionIndex}-${i}`;
   const clip=make('clipPath',{id:clipId},defs);
   make('circle',{cx:x,cy:y,r:r-1},clip);
   const crop=make('g',{'clip-path':`url(#${clipId})`},portraits);
   const svg=make('svg',{x:x-r,y:y-r,width:r*2,height:r*2,viewBox:box.join(' '),preserveAspectRatio:'xMidYMin slice'},crop);
   make('image',{href:asset.path,x:0,y:0,width:dims[0],height:dims[1]},svg);
  } else {
   const mark=make('g',{transform:`translate(${x} ${y})`,stroke:color,'stroke-width':2.6,fill:'none','stroke-linecap':'round'},portraits);
   make('path',{d:'M-15 12Q-15 2-5 2H2Q11 2 11 12ZM10-14Q19-10 11-4M13 2Q20 3 19 12H16'},mark);
   make('circle',{cx:-2,cy:-9,r:6},mark);
  }
 });
 const tx=pair?120:88,limit=w-tx-10;
 const members=chars.length?chars.join(' / '):'行动小队';
 label(g,title,tx,31,'actor-name',limit);
 label(g,p.relation==='present'?members:relationLabels[p.relation]+' · '+members,tx,59,'actor-members',limit);
 g.addEventListener('click',()=>onActor(p.key));
}

function drawStop(parent,at,chapter,index,animate){
 const active=at.stops.includes(index),target=active?index:at.stops[0];
 const g=make('g',{class:'journey-stop '+(active?'active':target<index?'visited':''),'data-place':at.id,'data-node':target,
  role:'button',tabindex:0,'aria-pressed':active,'aria-label':at.label+' · '+chapter.nodes[target].title},parent);
 const {x,y,box}=at;
 make('rect',{x:box.x+3,y:box.y+2,width:box.w-6,height:box.h-4,rx:5,class:'stop-hit'},g);
 if(active&&animate)make('circle',{cx:x,cy:y,r:18,fill:'none',stroke:'#ffdb99','stroke-width':2,class:'stop-pulse'},g);
 make('circle',{cx:x,cy:y,r:active?18:16,class:'stop-index'},g);
 label(g,String(target+1).padStart(2,'0'),x,y+6,'stop-number');
 label(g,at.label,x+28,y+8,'stop-title',box.w-64);
}

// A short visibility graph lets traces approach the edge of a label from
// either side. Team rows and unrelated stops stay out of the path.
export function routeBetween(from,to,labels,actors){
 const a=labels.get(from),b=labels.get(to);
 if(!a||!b)return [];
 const ports=at=>[
  {x:at.x-23,y:at.y},{x:at.x,y:at.y-23},{x:at.x,y:at.y+23},
  {x:at.box.x+at.box.w+2,y:at.y}
 ];
 const obstacles=[...labels.values(),...actors].filter(Boolean).map(({box})=>({
  left:box.x+5,top:box.y+3,right:box.x+box.w-5,bottom:box.y+box.h-3
 }));
 // Intersect the open segment with each rectangular footprint.
 function crosses(p,q,r){
  let enter=0,exit=1;
  for(const [v,delta,low,high] of [[p.x,q.x-p.x,r.left,r.right],[p.y,q.y-p.y,r.top,r.bottom]]){
   if(Math.abs(delta)<1e-6){if(v<=low||v>=high)return false;continue;}
   const t1=(low-v)/delta,t2=(high-v)/delta;
   enter=Math.max(enter,Math.min(t1,t2));exit=Math.min(exit,Math.max(t1,t2));
   if(enter>=exit)return false;
  }
  return true;
 }
 const points=[...ports(a),...ports(b)];
 for(const r of obstacles)for(const x of [r.left-2,r.right+2])for(const y of [r.top-2,r.bottom+2])points.push({x,y});
 const dist=points.map((_,i)=>i<4?0:Infinity),prev=[],done=new Set();
 while(true){
  let u=-1;
  for(let i=0;i<dist.length;i++)if(!done.has(i)&&dist[i]<(dist[u]??Infinity))u=i;
  if(u<0)return [];
  if(u>=4&&u<8){
   const path=[];
   for(let v=u;v!==undefined;v=prev[v])path.unshift(points[v]);
   return path;
  }
  done.add(u);
  const p=points[u];
  for(let i=4;i<points.length;i++){
   if(done.has(i))continue;
   const q=points[i],length=Math.hypot(p.x-q.x,p.y-q.y);
   if(i<8&&length<18)continue;
   const cost=dist[u]+length+12;
   if(cost>=dist[i]||obstacles.some(r=>crosses(p,q,r)))continue;
   prev[i]=u;dist[i]=cost;
  }
 }
}
function drawEdge(parent,edge,labels,actors,id,animate){
 const points=routeBetween(edge.from,edge.to,labels,actors);
 if(!points.length)return;
 const path=points.map(({x,y},i)=>`${i?'L':'M'}${x} ${y}`).join(' ');
 const common={d:path,fill:'none','stroke-linecap':'round','data-teams':edge.keys.join(' ')};
 let line;
 if(edge.movement){
  line=make('path',{...common,class:'movement-trace'+(animate?' move-reveal':''),stroke:'#f4ce89','stroke-width':4,'marker-end':`url(#move-arrow-${id})`,pathLength:1,'stroke-dasharray':'1 1'},parent);
 }else{
  line=make('path',{...common,class:'reading-trace',stroke:edge.color,'stroke-width':3,'stroke-dasharray':'1 10','stroke-opacity':.86},parent);
 }
 const title=make('title',{},line);
 const name=[...new Set(edge.names)].join(' / ');
 title.textContent=edge.movement
  ?name+' · '+labels.get(edge.from).label+' → '+labels.get(edge.to).label
  :name+'的剧情出场顺序 · 阅读连线';
}

export function createTacticalMap(root,chapter,spatial,resolveImage,{compact=false,onActor=()=>{},width=1200,height=740}={}){
 const canvas={width,height},localPlaces=layoutPlaces(spatial,canvas);
 const frame=make('g',{class:'tactical-frame','data-tactical-chapter':chapter.id},root);
 const defs=make('defs',{},frame);
 backdrop(frame,defs,chapter.id,width,height);
 const links=make('g',{class:'tactical-links','aria-hidden':'true'},frame);
 const places=make('g',{class:'tactical-places'},frame),actors=make('g',{class:'tactical-actors'},frame);
 const clips=make('defs',{},frame);
 const fit=fitTranslatedLabels(frame);
 let current=[],lastIndex=-1;
 function update(index,{animate=true}={}){
  const node=spatial.nodes[index],layout=arrangeMarkers(node.placements,localPlaces,compact,canvas);
  const labels=arrangePlaceLabels(localPlaces,layout,canvas);
  const edges=storyEdges(spatial,index);
  const moving=animate&&lastIndex+1===index&&lastIndex>=0;
  for(const layer of [links,places,actors,clips])layer.replaceChildren();
  for(const edge of edges)drawEdge(links,edge,labels,layout,chapter.id,moving);
  const changing=animate&&index!==lastIndex;
  for(const place of localPlaces){
   const at=labels.get(place.id);
   if(at)drawStop(places,at,chapter,index,changing);
  }
  const layer=changing?make('g',{class:'journey-enter'},actors):actors;
  for(const p of layout)drawActor(layer,clips,p,chapter,resolveImage,onActor);
  lastIndex=index;current=layout;fit();return current;
 }
 function select(key){
  const selected=current.find(a=>a.key===key);
  for(const edge of links.children)edge.classList.toggle('muted',!!selected&&!edge.dataset.teams.split(' ').includes(key));
  for(const g of actors.querySelectorAll('.tactical-actor'))g.classList.toggle('selected',g.dataset.actor===key);
  for(const g of places.children)g.classList.toggle('match',g.dataset.place===selected?.locationId);
  return selected;
 }
 return {update,select,frame,spatial};
}
