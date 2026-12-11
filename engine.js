export const SIZE=9;
export const orb=(color,special=null)=>({color,special});
export const isOrb=x=>x&&!x.hp&&!x.kind;
export const isLine=x=>isOrb(x)&&(x.special==='v'||x.special==='h');
export const adjacent=(a,b)=>Math.abs(a%9-b%9)+Math.abs(Math.floor(a/9)-Math.floor(b/9))===1;
export function matches(board){const runs=[];for(const vertical of [false,true])for(let line=0;line<9;line++){let run=[];const flush=()=>{if(run.length>=3)runs.push({cells:run,vertical});run=[];};for(let k=0;k<9;k++){const i=vertical?k*9+line:line*9+k,x=board[i];if(!isOrb(x)||x.special==='s'){flush();continue;}if(run.length&&board[run[0]].color!==x.color)flush();run.push(i);}flush();}for(let row=0;row<8;row++)for(let col=0;col<8;col++){const i=row*9+col,cells=[i,i+1,i+9,i+10],x=board[i];if(isOrb(x)&&x.special!=='s'&&cells.every(j=>isOrb(board[j])&&board[j].special!=='s'&&board[j].color===x.color))runs.push({cells,square:true});}return runs;}
export const baseScore=n=>n<3?n*20:(n-2)*60;
export function plan(board,runs,preferred=[]){
const clear=new Set(runs.flatMap(r=>r.cells)),created=new Map(),remaining=new Set(clear);
// Group connected, same-color matched cells. Count intersections only once.
while(remaining.size){const first=remaining.values().next().value,cells=[first];remaining.delete(first);
for(let k=0;k<cells.length;k++){const i=cells[k];for(const j of [i-9,i+9,i-1,i+1])if(remaining.has(j)&&adjacent(i,j)&&board[j].color===board[first].color){remaining.delete(j);cells.push(j);}}
const groupRuns=runs.filter(r=>r.cells.some(i=>cells.includes(i))),straight=cells.every(i=>Math.floor(i/9)===Math.floor(first/9))||cells.every(i=>i%9===first%9);
const candidates=[];
// Every qualifying straight run contributes its rewards, even at intersections.
for(const r of groupRuns.filter(r=>!r.square))if(r.cells.length>=5)candidates.push({special:'s',cells:r.cells});
if(groupRuns.some(r=>r.square)||(cells.length>=5&&!straight))candidates.push({special:'b',cells});
for(const r of groupRuns.filter(r=>!r.square))if(r.cells.length>=4)candidates.push({special:r.vertical?'h':'v',cells:r.cells});
const anchor=preferred.find(i=>cells.includes(i))??cells[0];
const distance=i=>Math.abs(i%9-anchor%9)+Math.abs(Math.floor(i/9)-Math.floor(anchor/9));
for(const candidate of candidates){const positions=[...candidate.cells].sort((a,b)=>distance(a)-distance(b)||a-b);const at=positions.find(i=>!created.has(i));if(at!==undefined)created.set(at,orb(board[at].color,candidate.special));}

}return {clear,created};}
export function blast(board,initial,created=new Map(),cross=null,barriers=null){
const clear=new Set(initial),damage=new Set(),lasers=[],bombs=[],queue=[...clear],depth=new Map(queue.map(i=>[i,0])),causes=new Map(),adjacencySources=new Set(initial),events=[];
const event=stage=>events[stage]??(events[stage]={clear:new Set(),damage:new Set(),lasers:[],bombs:[],areaBombs:[],specials:[]});
for(const i of clear)event(0).clear.add(i);
const hit=(i,stage,color)=>{if(!clear.has(i)){clear.add(i);queue.push(i);depth.set(i,stage+1);const special=board[i]?.special==='s'&&color!==undefined;if(special)causes.set(i,color);const pending=special||isLine(board[i])||board[i]?.special==='b';event(pending?stage+1:stage).clear.add(i);}};
const laserHits=new Set();
const hurt=(i,stage)=>{if(board[i]?.kind==='metal'&&!laserHits.has(i))return;if(!damage.has(i)){damage.add(i);event(stage).damage.add(i);}};
const laser=(index,vertical,stage,color=board[index]?.color)=>{const item={index,vertical};lasers.push(item);event(stage).lasers.push(item);for(let k=0;k<9;k++){const j=vertical?k*9+index%9:Math.floor(index/9)*9+k;laserHits.add(j);if(board[j]?.kind==='metal')hurt(j,stage);hit(j,stage,color);}};
if(cross?.area){bombs.push(cross.center);event(0).areaBombs.push({center:cross.center,radius:cross.radius});const row=Math.floor(cross.center/9),col=cross.center%9;for(let dr=-cross.radius;dr<=cross.radius;dr++)for(let dc=-cross.radius;dc<=cross.radius;dc++){const r=row+dr,c=col+dc;if(r>=0&&r<9&&c>=0&&c<9)hit(r*9+c,0,board[cross.center]?.color);}}
else if(cross)for(const vertical of [false,true])for(let offset=-(cross.radius??0);offset<=(cross.radius??0);offset++){const axis=(vertical?cross.center%9:Math.floor(cross.center/9))+offset;if(axis<0||axis>=9)continue;laser(vertical?Math.floor(cross.center/9)*9+axis:axis*9+cross.center%9,vertical,0,board[cross.center]?.color);}
for(let q=0;q<queue.length;q++){
const i=queue[q],x=board[i],stage=depth.get(i);if(!x)continue;
if(x.hp){hurt(i,Math.max(0,stage-1));continue;}
if(isLine(x)&&!cross?.suppressed.includes(i))laser(i,x.special==='v',stage);
if(x.special==='b'&&!cross?.suppressed.includes(i)){bombs.push(i);event(stage).bombs.push(i);const row=Math.floor(i/9),col=i%9;for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const r=row+dr,c=col+dc;if(r>=0&&r<9&&c>=0&&c<9)hit(r*9+c,stage,x.color);}}
if(x.special==='s'&&causes.has(i)){const color=causes.get(i),targets=[i];for(let j=0;j<81;j++)if(isOrb(board[j])&&board[j].color===color&&!clear.has(j)){targets.push(j);adjacencySources.add(j);hit(j,stage);}event(stage).specials.push({source:i,color,targets});}
if(adjacencySources.has(i))for(const j of [i-9,i+9,i-1,i+1])if(j>=0&&j<81&&adjacent(i,j)&&board[j]?.hp)hurt(j,Math.max(0,stage-1));
}
const barrierDamage=new Set();let count=0;for(const i of clear)if(isOrb(board[i])){if(barriers?.[i]>0){barriers[i]--;barrierDamage.add(i);count++;}count++;board[i]=null;}for(const i of damage){count++;if(--board[i].hp===0)board[i]=null;}for(const [i,x] of created)board[i]=x;
return {count,lasers,bombs,clear,damage,barrierDamage,events:events.filter(Boolean)};
}
export function singleClearedColumn(before,board){
  let column;
  for(let i=0;i<board.length;i++){
    if(!before[i]||board[i])continue;
    if(column!==undefined&&column!==i%SIZE)return undefined;
    column=i%SIZE;
  }
  return column;
}
export function gravityStep(board,random=Math.random,verticalColumn){let moved=false;for(let row=8;row>0;row--)for(let col=0;col<9;col++){const i=row*9+col;if(board[i])continue;const above=i-9;if(isOrb(board[above])){board[i]=board[above];board[above]=null;moved=true;continue;}
if(col===verticalColumn){
  let source=above;
  while(source>=0&&!board[source])source-=SIZE;
  if(source<0||isOrb(board[source]))continue;
}
for(const dc of (row%2?[ -1,1 ]:[1,-1])){const c=col+dc,j=above+dc;if(c<0||c>=9||!isOrb(board[j]))continue;if(board[i+dc]===null)continue;board[i]=board[j];board[j]=null;moved=true;break;}}
for(let c=0;c<9;c++)if(!board[c]){board[c]=orb(Math.floor(random()*6));moved=true;}return moved;}
export function validMove(board,a,b){if(!adjacent(a,b)||!isOrb(board[a])||!isOrb(board[b]))return false;if(board[a].special==='s'||board[b].special==='s'||(isLine(board[a])&&isLine(board[b]))||(isLine(board[a])&&board[b].special==='b')||(board[a].special==='b'&&isLine(board[b]))||(board[a].special==='b'&&board[b].special==='b'))return true;[board[a],board[b]]=[board[b],board[a]];const ok=matches(board).some(r=>r.cells.includes(a)||r.cells.includes(b));[board[a],board[b]]=[board[b],board[a]];return ok;}
export function findMove(board){for(let i=0;i<81;i++)for(const j of [i+1,i+9])if(j<81&&validMove(board,i,j))return [i,j];return null;}
export function makeBoard(blocks=true,random=Math.random){let b;do{b=Array.from({length:81},()=>orb(Math.floor(random()*6)));for(const [i,hp] of (Array.isArray(blocks)?blocks:blocks?[[30,1],[32,1],[39,2],[41,2],[48,3],[50,3]]:[]))b[i]=typeof hp==='object'?{...hp}:{hp};for(let i=0;i<81;i++)if(isOrb(b[i])){let tries=0;while(matches(b).some(r=>r.cells.includes(i))&&tries++<30)b[i]=orb((b[i].color+1)%6);}}while(matches(b).length||!findMove(b));return b;}
export function shuffleOrbs(board,random=Math.random){const positions=board.flatMap((x,i)=>isOrb(x)?[i]:[]),original=positions.map(i=>board[i]);for(let attempt=0;attempt<5000;attempt++){const pool=[...original];for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}positions.forEach((p,i)=>board[p]=pool[i]);if(!matches(board).length&&findMove(board))return true;}positions.forEach((p,i)=>board[p]=original[i]);return false;}


export function combination(board,a,b,random=Math.random){
const x=board[a],y=board[b],initial=new Set([a,b]),transforms=new Map(),sources=[];let cross=null;
if(x.special==='s'||y.special==='s'){
if(x.special==='s')sources.push(a);if(y.special==='s')sources.push(b);
if(sources.length===2){board.forEach((v,i)=>{if(v)initial.add(i);});}
else{const other=x.special==='s'?y:x;board.forEach((v,i)=>{if(isOrb(v)&&v.color===other.color){initial.add(i);if(other.special==='b')transforms.set(i,'b');else if(isLine(other))transforms.set(i,random()<.5?'v':'h');}});}
}else if(x.special==='b'&&y.special==='b')cross={center:b,radius:2,area:true,suppressed:[a,b]};
else if(isLine(x)&&isLine(y))cross={center:b,suppressed:[a,b]};
else if((isLine(x)&&y.special==='b')||(x.special==='b'&&isLine(y)))cross={center:b,radius:1,suppressed:[a,b]};
else return null;
return {initial,transforms,sources,cross};
}

export function bonusLines(board,count,random=Math.random){
const pool=board.flatMap((x,i)=>isOrb(x)&&!x.special?[i]:[]);
for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
return new Map(pool.slice(0,Math.max(0,count)).map(i=>[i,random()<.5?'v':'h']));
}
export function spreadAmoebas(board,random=Math.random,limit=Infinity){
const origins=board.flatMap((x,i)=>x?.kind==='amoeba'?[i]:[]),spread=[];
const rank=to=>board[to].special==='s'?3:board[to].special==='b'?2:isLine(board[to])?1:0;
const neighbors=from=>[from-9,from+9,from-1,from+1].filter(to=>to>=0&&to<81&&adjacent(from,to)&&isOrb(board[to]));
const choose=options=>{if(!options.length)return null;const priority=Math.min(...options.map(x=>rank(x.to))),best=options.filter(x=>rank(x.to)===priority);return best[Math.floor(random()*best.length)];};
const invade=choice=>{board[choice.to]={kind:'amoeba',hp:1};spread.push(choice);};
// A globally suppressed turn also respects protection priority across the board.
if(limit===1){const choice=choose(origins.flatMap(from=>neighbors(from).map(to=>({from,to}))));if(choice)invade(choice);return spread;}
for(const from of origins){if(spread.length>=limit)break;const choice=choose(neighbors(from).map(to=>({from,to})));if(choice)invade(choice);}
return spread;
}
export const obstacleCount=(board,kind)=>board.filter(x=>x?.kind===kind).length;
export const objectiveKinds=stage=>stage.objective?.kinds??(stage.objective?[stage.objective.kind]:[]);
export function stageCleared(stage,board,score,barriers=[]){const kinds=objectiveKinds(stage);return kinds.length?kinds.every(kind=>kind==='barrier'?barriers.every(hp=>hp===0):obstacleCount(board,kind)===0):score>=stage.thresholds[0];}
export function stageStars(stage,board,score,barriers=[]){return stageCleared(stage,board,score,barriers)?Math.max(1,stage.thresholds.filter(t=>score>=t).length):0;}
export function bonusActivation(board){
const initial=new Set(),sources=[],targets=new Set(),sourceByTarget=new Map();
board.forEach((x,i)=>{if(isOrb(x)&&x.special){initial.add(i);if(x.special==='s')sources.push(i);}});
for(const source of sources){targets.add(source);sourceByTarget.set(source,source);board.forEach((x,i)=>{if(!isOrb(x)||x.color!==board[source].color)return;initial.add(i);targets.add(i);const old=sourceByTarget.get(i),distance=j=>Math.abs(i%9-j%9)+Math.abs(Math.floor(i/9)-Math.floor(j/9));if(old===undefined||distance(source)<distance(old))sourceByTarget.set(i,source);});}
return {initial,sources,targets:[...targets],sourceByTarget};
}

export function createBarriers(entries=[]){const result=Array(81).fill(0);for(const [at,hp] of entries){if(!Number.isInteger(at)||at<0||at>=81||![1,2].includes(hp))throw Error('Invalid barrier');result[at]=hp;}return result;}
export function shouldBigBang(stage,board,score,barriers=[]){return stageCleared(stage,board,score,barriers)&&(objectiveKinds(stage).length>0||score>=stage.thresholds[2]);}



