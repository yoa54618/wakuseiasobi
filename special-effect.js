const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// Closest targets first; two specials share the work by nearest source.
export function ringSchedule(targets,sources){
const distance=(a,b)=>Math.hypot(a%9-b%9,Math.floor(a/9)-Math.floor(b/9));
return [...new Set(targets)].map(target=>{const source=sources.reduce((a,b)=>distance(target,a)<=distance(target,b)?a:b);return {target,source,distance:distance(target,source)};}).sort((a,b)=>a.distance-b.distance||a.target-b.target);
}

export async function playSpecialRings(boardEl,layer,targets,sources,options={}){
const schedule=ringSchedule(targets,sources),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(options.sourceElement){const origin=options.sourceElement.getBoundingClientRect();const distance=i=>{const r=boardEl.children[i].getBoundingClientRect();return Math.hypot(r.left+r.width/2-origin.left-origin.width/2,r.top+r.height/2-origin.top-origin.height/2);};schedule.sort((a,b)=>distance(a.target)-distance(b.target));}
if(options.sourceByTarget)for(const item of schedule)item.source=options.sourceByTarget.get(item.target)??item.source;
const flights=[];
layer.replaceChildren();
try{
for(let k=0;k<schedule.length;k++){
const {target,source}=schedule[k],bounds=layer.getBoundingClientRect(),to=boardEl.children[target].getBoundingClientRect(),from=(options.sourceElement??boardEl.children[source]).getBoundingClientRect();
const ring=document.createElement('div');ring.className='special-target-ring';ring.setAttribute('aria-hidden','true');
ring.style.left=(to.left+to.width/2-bounds.left)/bounds.width*100+'%';ring.style.top=(to.top+to.height/2-bounds.top)/bounds.height*100+'%';ring.style.width=to.width/bounds.width*100+'%';ring.style.height=to.height/bounds.height*100+'%';
const visual=document.createElement('span');visual.className=options.lineTypes?'special-ring-visual bonus-line-ring '+(options.lineTypes.get(target)==='v'?'vertical':'horizontal'):'special-ring-visual';ring.append(visual);layer.append(ring);
if(!reduced){const dx=from.left+from.width/2-to.left-to.width/2,dy=from.top+from.height/2-to.top-to.height/2;
const flight=visual.animate([{transform:`translate(${dx}px,${dy}px) scale(.4)`,opacity:.6},{transform:'translate(0,0) scale(1)',opacity:1}],{duration:340,easing:'cubic-bezier(.2,.45,.4,1)'});
flights.push(flight.finished.then(()=>options.onArrival?.(target)));
if(k<schedule.length-1)await pause(40);
}else options.onArrival?.(target);
}
await Promise.all(flights);
await pause(1000);
}finally{layer.replaceChildren();}
}
