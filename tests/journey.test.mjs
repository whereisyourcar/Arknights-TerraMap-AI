import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {layoutPlaces,arrangeMarkers,arrangePlaceLabels,storyEdges,confirmedOrigin,routeBetween} from '../dist/tactical-map.js';

const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
const chapters=JSON.parse(read('story-spatial.json')).chapters;
const overlap=(a,b)=>a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y;

test('all numbered scene stops fit with their teams and traces at each breakpoint',()=>{
 for(const [width,height] of [[720,610],[720,768],[720,923],[720,1104],[1200,378],[1200,420],[1200,552],[1200,915]]){
  const canvas={width,height};
  for(const chapter of chapters){
   const places=layoutPlaces(chapter,canvas);
   for(const node of chapter.nodes){
    const actors=arrangeMarkers(node.placements,places,width===720,canvas);
    const labels=arrangePlaceLabels(places,actors,canvas);
    const here=chapter.id+'/'+node.index+' at '+width+'x'+height;
    assert.equal(actors.length,node.placements.length);
    for(const p of places){
     const stop=labels.get(p.id);
     assert.ok(stop?.stops.length,here);
     assert.equal(stop.stops.includes(node.index),actors.some(a=>a.locationId===p.id));
    }
    const boxes=[...labels.values(),...actors].map(p=>p.box);
    boxes.forEach((a,i)=>{
     assert.ok(a.x>=0 && a.x+a.w<=width && a.y>=0 && a.y+a.h<=height,here);
     for(const b of boxes.slice(i+1))assert.equal(overlap(a,b),false,here);
    });
    for(const edge of storyEdges(chapter,node.index)){
     const path=routeBetween(edge.from,edge.to,labels,actors);
     assert.ok(path.length>=2,here);
     for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      for(let k=0;k<=40;k++){
       const x=a.x+(b.x-a.x)*k/40,y=a.y+(b.y-a.y)*k/40;
       for(const p of boxes)assert.ok(x<=p.x+5.01||x>=p.x+p.w-5.01||y<=p.y+3.01||y>=p.y+p.h-3.01,here);
      }
     }
    }
   }
  }
 }
});

test('only an adjacent, sourced transfer by the same group gets an arrow',()=>{
 const chapter=chapters[17],p=chapter.nodes[4].placements.find(a=>a.movement);
 assert.equal(confirmedOrigin(chapter,4,p),p.movement.fromLocationId);
 for(const a of [{...p,key:'someone-else'},{...p,relation:'memory'},{...p,movement:{...p.movement,sources:[]}}])assert.equal(confirmedOrigin(chapter,4,a),null);
 assert.equal(confirmedOrigin(chapter,3,p),null);
 const arrows=chapters.flatMap(c=>c.nodes.flatMap(n=>storyEdges(c,n.index))).filter(edge=>edge.movement);
 assert.equal(arrows.length,1);
 assert.equal(arrows[0].from,p.movement.fromLocationId);
 assert.equal(arrows[0].to,p.locationId);
 assert.ok(storyEdges(chapters[7],3).some(edge=>!edge.movement));
});

test('the star invitation is opt-in and links straight to the TerraMap repository',()=>{
 const page=read('index.html');
 assert.match(page,/class="star-tab" popovertarget="star-invite"/);
 assert.match(page,/id="star-invite" popover="auto"/);
 assert.match(page,/popovertarget="star-invite" popovertargetaction="hide"/);
 assert.match(page,/href="https:\/\/github\.com\/whereisyourcar\/Arknights-TerraMap-AI" target="_blank" rel="noopener noreferrer"/);
 assert.match(read('journey.css'),/prefers-reduced-motion:reduce/);
});
