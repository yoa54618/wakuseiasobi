import {generateStage} from './random-stage.js';
import {objectiveProgress,objectiveProgressByKind,recordObjectiveRemovals} from './objective-progress.js';
import {SKILLS,createSkillUses,castSkill} from './skills.js';
import {specialOrbSvg} from './orb-visuals.js';
import {GameAudio} from './audio.js';
import {ALL_STAGES as STAGES,stageScoreKey} from './stages.js?v=stage36-stars';
import {readBest,saveBest} from './highscore.js';
import {playSpecialRings} from './special-effect.js';
import {orb,isOrb,isLine,matches,plan,blast,gravityStep,validMove,findMove,makeBoard,baseScore,adjacent,shuffleOrbs,combination,bonusLines,spreadAmoebas,obstacleCount,stageCleared,stageStars,bonusActivation,createBarriers,objectiveKinds,shouldBigBang} from './engine.js?v=stage36-stars';
const $=s=>document.querySelector(s),boardEl=$('#board');
const audio=new GameAudio({storage:scoreStorage()});
const colors=['#fb5369','#ff9b49','#ffdc58','#63d6fa','#7cdd83','#be8cf4'],names=['赤・四角','橙・逆三角','黄・六角形','水色・丸','緑・小判型','紫・三角'];
const shapes=['<rect x="12" y="12" width="40" height="40" rx="7"/>','<path d="M7 14 Q6 10 12 10H52Q58 10 55 16L36 53Q32 60 28 53Z"/>','<path d="M19 8H45L58 32 45 56H19L6 32Z"/>','<circle cx="32" cy="32" r="24"/>','<rect x="14" y="7" width="36" height="50" rx="18"/>','<path d="M28 10Q32 3 36 10L57 49Q60 55 52 55H12Q4 55 8 49Z"/>'];
function svg(x){if(x.special==='s')return specialOrbSvg(x);const ring=x.special==='b'?`<g class="bomb-outline" style="--bomb-color:${colors[x.color]}" fill="none" stroke="${colors[x.color]}" stroke-width="2" transform="translate(32 32) scale(1.2) translate(-32 -32)">${shapes[x.color]}</g>`:(x.special==='v'||x.special==='h')?`<ellipse cx="32" cy="32" rx="30" ry="10" transform="rotate(${x.special==='v'?90:0} 32 32)" fill="none" stroke="#fff7d2" stroke-width="3"/>`:'';return `<svg class="orb" viewBox="0 0 64 64"><g fill="${colors[x.color]}" stroke="#ffffff60" stroke-width="2">${shapes[x.color]}</g><path d="M22 18L29 15" stroke="#fff9" stroke-width="4" stroke-linecap="round"/>${ring}</svg>`;}
$('#legend').innerHTML=names.map((n,c)=>`<div>${svg(orb(c))}${n.split('・')[0]}</div>`).join('');
let objectiveAchieved=0,objectiveAchievedByKind={};
let board,barriers=Array(81).fill(0),score,moves,selected=null,busy=false,ended=false,lastHint=null,best=0,bonusPoints=0,failed=false,clearMovesUsed;
let generatedStage=null;
const activeStage=()=>generatedStage?.stage??STAGES[stageIndex];
let stagePage=0,stageIndex=0,thresholds=STAGES[0].thresholds;
let skillUses=createSkillUses(),selectedSkill=null;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function status(s){$('#status').textContent=s;}
// Keep the clock on the orb object, independently of its current tile or SVG.
const bombGlowStarts=new WeakMap();
function syncBombGlow(){board.forEach((x,i)=>{if(x?.special!=='b')return;const outline=boardEl.children[i].querySelector('.bomb-outline');if(!outline)return;
for(const animation of outline.getAnimations()){if(animation.animationName!=='bomb-outline-glow')continue;
if(!bombGlowStarts.has(x))bombGlowStarts.set(x,document.timeline.currentTime??0);
animation.startTime=bombGlowStarts.get(x);
}
});}

function obstacleLabel(x){return x.kind==='amoeba'?'アメーバ':x.kind==='metal'?'エナジーメタル':'ブロック HP'+x.hp;}
function obstacleSvg(x){if(x.kind==='amoeba')return '<svg class="amoeba" viewBox="0 0 64 64" aria-hidden="true"><path class="amoeba-body" d="M10 25C0 20 6 8 19 12C23 1 36 1 40 12C53 5 64 17 55 29C66 40 57 54 45 50C39 63 26 61 22 51C8 58 0 45 11 36C6 33 6 28 10 25Z"/><path class="amoeba-sheen" d="M12 24C7 19 13 14 21 17C25 8 32 8 36 14C27 13 27 24 20 24C17 23 14 22 12 24Z"/><ellipse cx="35" cy="33" rx="10" ry="9" fill="#0a1834"/><ellipse cx="19" cy="40" rx="5" ry="4" fill="#07132c"/><circle cx="46" cy="22" r="3" fill="#41658c"/></svg>';
if(x.kind==='metal')return '<div class="energy-metal"><span class="metal-ring outer"></span><span class="metal-ring inner"></span><span class="metal-core"></span></div>';
return '<div class="block"><span>'+(x.hp>=2?'<span>'+(x.hp===3?'<span></span>':'')+'</span>':'')+'</span></div>';}
function remainingObjective(){return objectiveProgress(activeStage(),board,barriers,objectiveAchieved).remaining;}
function renderObjectiveHud(){const stage=activeStage(),rows=objectiveProgressByKind(stage,board,barriers,objectiveAchievedByKind);
if(!rows.length){$('#objectiveHud').innerHTML='<small>クリア目標</small><div class="objective-count"><span class="objective-icon score-goal" aria-hidden="true"></span><strong>'+thresholds[0].toLocaleString()+'</strong></div><small>点でクリア</small>';return;}
const names={amoeba:'アメーバ',metal:'メタル',barrier:'バリア'};
$('#objectiveHud').innerHTML=rows.map(row=>'<div class="objective-row" data-objective-kind="'+row.kind+'"><span class="objective-icon '+row.kind+'" aria-hidden="true"></span><span class="objective-kind-name">'+names[row.kind]+'</span><strong>'+row.achieved+'/'+row.total+'</strong><small>残り '+row.remaining+'</small></div>').join('');
}

function draw(){const markup=board.map((x,i)=>`<button class="cell ${selected===i?'selected':''} " data-i="${i}" data-barrier="${barriers[i]}" role="gridcell" aria-label="${Math.floor(i/9)+1}行${i%9+1}列 ${!x?'空白':x.hp?obstacleLabel(x):x.special==='s'?'スペシャル':names[x.color]+(x.special==='v'?' バーティカル':x.special==='h'?' ホリゾンタル':x.special==='b'?' ボム':'')}" ${busy||ended?'disabled':''}>${!x?'':x.hp?obstacleSvg(x):svg(x)}</button>`).join('');
$('#backToCampaign').hidden=!generatedStage;
$('#backToCampaign').disabled=busy;
if(!boardEl.children.length)boardEl.innerHTML=markup;
else{const template=document.createElement('template');template.innerHTML=markup;[...template.content.children].forEach((next,i)=>{const cell=boardEl.children[i];cell.className=next.className;cell.dataset.barrier=next.dataset.barrier;cell.disabled=next.disabled;cell.setAttribute('aria-label',next.getAttribute('aria-label'));cell.innerHTML=next.innerHTML;});}
renderObjectiveHud();renderSkills();syncBombGlow();for(const ring of boardEl.querySelectorAll('.metal-ring'))for(const animation of ring.getAnimations())animation.startTime=0;$('#score').textContent=score.toLocaleString();$('#bestScore').textContent=generatedStage?'—':best.toLocaleString();$('#moves').textContent=moves;const stage=activeStage(),earned=failed?0:stageStars(stage,board,score,barriers,clearMovesUsed??stage.moves-moves);$('#bar').style.width=(stage.starMoveLimits?earned/3*100:Math.min(100,score/thresholds[2]*100))+'%';$('#stars').textContent=[0,1,2].map(i=>i<earned?'★':'☆').join('　　 ');if(activeStage().objective)$('#stageGoal').textContent=moves+'手 / 残り '+(remainingObjective()+(objectiveKinds(activeStage()).length>1?'個':activeStage().objective.kind==='barrier'?'枚':'体'));$('#stageMapOpen').disabled=busy;$('#randomBoard').disabled=busy;$('#hint').disabled=busy||ended;$('#reset').disabled=busy;$('#blocks').disabled=busy||!!generatedStage||!!activeStage().objective;for(const button of document.querySelectorAll('[data-stage]'))button.disabled=busy||!stageUnlocked(+button.dataset.stage);}
async function fallStep(){
const origins=new Map();board.forEach((x,i)=>{if(isOrb(x))origins.set(x,i);});
if(!gravityStep(board))return false;
draw();
const rects=[...boardEl.children].map(cell=>cell.getBoundingClientRect());
const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:60;
const animations=[];
board.forEach((x,i)=>{if(!isOrb(x))return;const from=origins.get(x);if(from===i)return;
const destination=rects[i],source=from===undefined?{left:destination.left,top:destination.top-(rects[9].top-rects[0].top)}:rects[from];
const image=boardEl.children[i].querySelector('.orb');
const animation=image.animate([{transform:'translate('+(source.left-destination.left)+'px,'+(source.top-destination.top)+'px)'},{transform:'translate(0,0)'}],{duration,easing:'cubic-bezier(.35,0,.65,1)'});
animations.push(animation.finished);
});
await Promise.all(animations);return true;
}
function bestKey(){return stageScoreKey(activeStage().id,activeStage().objective?true:$('#blocks').checked);}
function scoreStorage(){try{return window.localStorage;}catch{return null;}}
function savedStars(stage){const key=stageScoreKey(stage.id,stage.objective?true:$('#blocks').checked),storage=scoreStorage();try{if(storage?.getItem(key+':stars')!==null&&storage?.getItem(key+':stars')!==undefined)return readBest(storage,key+':stars');}catch{}return stage.objective?0:stage.thresholds.filter(t=>readBest(storage,key)>=t).length;}
function stageUnlocked(index){return Number.isInteger(index)&&index>=0&&index<STAGES.length&&STAGES.slice(0,index).every(stage=>savedStars(stage)>=1);}

function start(generated=null){generatedStage=generated;if($('#stageMap').open)$('#stageMap').close();stagePage=Math.floor(stageIndex/8);objectiveAchieved=0;objectiveAchievedByKind={};skillUses=createSkillUses();selectedSkill=null;$('#skillPanel').hidden=true;$('#skillTargetBar').hidden=true;audio.stopSE();if(!stageUnlocked(stageIndex))stageIndex=0;const stage=activeStage();audio.setBGM(stage.event?'event':'normal');thresholds=stage.thresholds;renderStages();document.documentElement.style.setProperty('--accent',stage.accent);$('#stageName').innerHTML=generatedStage?stage.name:'STAGE '+String(stage.id).padStart(2,'0')+' <small>'+stage.name+'</small>';$('#stageBriefTitle').textContent=stage.name;$('#stageBrief').textContent=stage.brief;$('#stageTip').textContent=stage.tip;$('#stageGoal').textContent=stage.moves+'手 / クリア '+thresholds[0].toLocaleString()+'点';$('#targets').innerHTML=thresholds.map(t=>'<span>★ '+t.toLocaleString()+'</span>').join('');best=generatedStage?0:readBest(scoreStorage(),bestKey());bonusPoints=0;failed=false;clearMovesUsed=undefined;
const includeBlocks=!!stage.objective||$('#blocks').checked;
if(generatedStage){board=generatedStage.opening.map(piece=>({...piece}));}else{
do {
  board=makeBoard(includeBlocks?stage.blocks:false);
  for(const [i,x] of stage.initialOrbs??[])board[i]={...x,color:x.color??board[i].color};
} while(matches(board).length||!findMove(board));
}
barriers=createBarriers(stage.barriers);score=0;moves=stage.moves;selected=null;busy=false;ended=false;$('#result').hidden=true;status(stage.tip);draw();}
async function resolve(initial=null,preferred=[],cross=null,autoBonus=false){let combo=1,removedAmoebas=0;for(;;){const runs=initial?[]:matches(board);if(!initial&&!runs.length)break;const {clear,created}=initial?{clear:initial,created:new Map()}:plan(board,runs,preferred);const before=board.map(x=>x?{...x}:null);const progressBefore=objectiveProgressByKind(activeStage(),board,barriers,objectiveAchievedByKind);const remainingBefore=remainingObjective();const effect=blast(board,clear,created,cross,barriers);objectiveAchieved+=Math.max(0,remainingBefore-remainingObjective());objectiveAchievedByKind=recordObjectiveRemovals(progressBefore,objectiveProgressByKind(activeStage(),board,barriers,objectiveAchievedByKind),objectiveAchievedByKind); // Each matched run scores separately. Extras include lasers and block hits.
removedAmoebas+=[...effect.damage].filter(i=>before[i]?.kind==='amoeba'&&!board[i]).length;
const matched=new Set(runs.flatMap(r=>r.cells));const extra=[...effect.clear].filter(i=>isOrb(before[i])&&!matched.has(i)).length+effect.damage.size+effect.barrierDamage.size;
const points=(runs.reduce((n,r)=>n+baseScore(r.cells.length),0)+baseScore(extra))*combo;score+=points;
status(`${effect.count} CHAIN　+${points.toLocaleString()}　${combo>1?combo+' COMBO':''}`);
for(const step of effect.events){
if(step.specials.length){const targets=new Set(),sources=step.specials.map(x=>x.source),sourceByTarget=new Map();for(const special of step.specials)for(const target of special.targets){targets.add(target);if(!sourceByTarget.has(target))sourceByTarget.set(target,special.source);}status('スペシャル誘爆：攻撃元と同じ色を消去します。');await playSpecialRings(boardEl,$('#fx'),[...targets],sources,{sourceByTarget});}

if(step.lasers.length)void audio.se('laser');else if(step.clear.size||step.damage.size)void audio.se('match');
for(const i of step.clear){boardEl.children[i]?.classList.add('pop');if(effect.barrierDamage.has(i))boardEl.children[i]?.classList.add('barrier-hit');}for(const i of step.damage)boardEl.children[i]?.classList.add('hit');
$('#fx').innerHTML=step.lasers.map(l=>'<div class="laser '+(l.vertical?'v':'h')+'" style="'+(l.vertical?'left':'top')+':'+((l.vertical?l.index%9:Math.floor(l.index/9))+.5)/9*100+'%"></div>').join('')+step.bombs.map(i=>'<div class="bomb-burst" style="left:'+(i%9-1)/9*100+'%;top:'+(Math.floor(i/9)-1)/9*100+'%"></div>').join('')+step.areaBombs.map(({center,radius})=>'<div class="bomb-burst" style="left:'+(center%9-radius)/9*100+'%;top:'+(Math.floor(center/9)-radius)/9*100+'%;width:'+(radius*2+1)/9*100+'%;height:'+(radius*2+1)/9*100+'%"></div>').join('');
await sleep(350);$('#fx').innerHTML='';
}
if(created.size)void audio.se('specialSpawn');draw();await sleep(130);let steps=0;while(steps++<100&&await fallStep()){}initial=null;preferred=[];cross=null;combo++;await sleep(170);
if(autoBonus){const next=bonusActivation(board);if(next.initial.size){
status('BONUS CHAIN　追加の特殊オーブを発動します。');
if(next.sources.length)await playSpecialRings(boardEl,$('#fx'),next.targets,next.sources,{sourceByTarget:next.sourceByTarget});
initial=next.initial;
}}
}
return removedAmoebas;
}
async function perfectBonus(){
const before=score;
status('BIG BANG! ボーナスを開始します。');const cutin=$('#bigBangCutin');cutin.hidden=false;try{await sleep(1300);}finally{cutin.hidden=true;}
while(moves>0){const lines=bonusLines(board,moves);
if(!lines.size){const occupied=new Set(board.flatMap((x,i)=>isOrb(x)?[i]:[]));if(!occupied.size){moves=0;break;}const pending=bonusActivation(board);if(pending.sources.length)await playSpecialRings(boardEl,$('#fx'),pending.targets,pending.sources,{sourceByTarget:pending.sourceByTarget});await resolve(pending.initial.size?pending.initial:occupied,[],null,true);continue;}
await playSpecialRings(boardEl,$('#fx'),[...lines.keys()],[8],{sourceElement:$('#moves'),lineTypes:lines,onArrival:i=>{board[i].special=lines.get(i);moves--;draw();status('BIG BANG BONUS　残り '+moves+' リング');}});
await resolve(new Set(lines.keys()),[],null,true);
}
const remaining=bonusActivation(board);
if(remaining.initial.size){if(remaining.sources.length)await playSpecialRings(boardEl,$('#fx'),remaining.targets,remaining.sources,{sourceByTarget:remaining.sourceByTarget});await resolve(remaining.initial,[],null,true);}
bonusPoints=score-before;
}
function finishStage(forceFailure=false){
ended=true;failed=forceFailure;const stage=activeStage(),stars=forceFailure?0:stageStars(stage,board,score,barriers,clearMovesUsed);
audio.setBGM(stars?'clear':'titleFailed');if(!stars)void audio.se('failed');
if(!generatedStage){
const previousStars=savedStars(stage);saveBest(scoreStorage(),bestKey()+':stars',Math.max(previousStars,stars));
best=saveBest(scoreStorage(),bestKey(),Math.max(best,score));
}
$('#resultStars').textContent='★'.repeat(stars)+'☆'.repeat(3-stars);$('#resultTitle').textContent=stars===3?'PERFECT!':stars?'STAGE CLEAR':'STAGE FAILED';
$('#resultText').textContent='SCORE '+score.toLocaleString()+(bonusPoints?'（ボーナス +'+bonusPoints.toLocaleString()+'）':'')+(generatedStage?' / ランダムステージ':' / BEST '+best.toLocaleString());$('#result').hidden=false;$('#nextStage').hidden=generatedStage||!stars||stageIndex===STAGES.length-1;$('#completeJourney').hidden=generatedStage||!stars||stageIndex!==STAGES.length-1;$('#completeJourney').textContent='全'+STAGES.length+'ステージクリア！ 星3つの記録にも挑戦できます。';renderStages();status(forceFailure?'シャッフル後も有効な交換がないため、ステージ失敗です。':stars?'ステージクリア！':'目標を達成できませんでした。');
}
async function shuffleStalledBoard(){
status('一手でマッチできる組み合わせがありません。');draw();const cutin=$('#shuffleCutin');cutin.hidden=false;try{await sleep(1600);}finally{cutin.hidden=true;}
const ok=shuffleOrbs(board);if(!ok||!findMove(board)){finishStage(true);draw();return false;}draw();status('オーブをシャッフルしました。');return true;
}
async function swap(a,b){if(busy||ended||!adjacent(a,b)||!isOrb(board[a])||!isOrb(board[b]))return;selected=null;if(!validMove(board,a,b)){
busy=true;void audio.se('cancel');status('この交換ではマッチしません。元の位置に戻します。');draw();
const from=boardEl.children[a].getBoundingClientRect(),to=boardEl.children[b].getBoundingClientRect(),dx=to.left-from.left,dy=to.top-from.top;
await Promise.all([a,b].map((i,k)=>{const sign=k===0?1:-1;return boardEl.children[i].querySelector('.orb').animate([{transform:'translate(0,0)'},{transform:'translate('+dx*sign+'px,'+dy*sign+'px)',offset:.45},{transform:'translate(0,0)'}],{duration:300,easing:'ease-in-out'}).finished;}));
if(!findMove(board))await shuffleStalledBoard();busy=false;draw();return;}busy=true;void audio.se('tap');moves--;const x=board[a],y=board[b];[board[a],board[b]]=[y,x];draw();await sleep(140);const combo=combination(board,a,b);const initial=combo?.initial??null,cross=combo?.cross??null;
if(combo?.sources.length){
const targets=(combo.transforms.size?[...combo.transforms.keys()]:[...initial]).filter(i=>board[i]);
status('スペシャルオーブ：対象へリングを送っています。');
await playSpecialRings(boardEl,$('#fx'),targets,combo.sources,{lineTypes:[...combo.transforms.values()].some(type=>type==='v'||type==='h')?combo.transforms:undefined,onArrival:i=>{if(combo.transforms.has(i)){board[i].special=combo.transforms.get(i);draw();}}});if(combo.transforms.size)void audio.se('specialSpawn');
}
const removedAmoebas=await resolve(initial,[b,a],cross);
const invasion=removedAmoebas===0?spreadAmoebas(board,Math.random,1):[];if(invasion.length){draw();for(const {to} of invasion)boardEl.children[to].classList.add('invaded');await sleep(250);}
await finishAction();}
async function finishAction(){const cleared=stageCleared(activeStage(),board,score,barriers);if(shouldBigBang(activeStage(),board,score,barriers)){clearMovesUsed=activeStage().moves-moves;await perfectBonus();}busy=false;if(!moves||(activeStage().objective&&cleared)||(cleared&&score>=thresholds[2])){finishStage();}else if(!findMove(board)){busy=true;await shuffleStalledBoard();busy=false;}else if(!activeStage().objective&&score>=thresholds[0])status('★クリア達成！ 残りの手数で次の星を目指せます。');draw();}boardEl.addEventListener('animationend',e=>{if(e.animationName==='hint-blink')e.target.classList.remove('hint');});
let gesture=null,suppressClick=false;
function restoreDrag(g){if(!g?.image)return;const image=g.image,transform=image.style.transform;image.style.transform='';image.style.zIndex='';if(g.dragged){const animation=image.animate([{transform},{transform:'translate(0,0)'}],{duration:140,easing:'ease-out'});return animation.finished;}return Promise.resolve();}
function releaseCapture(g){if(boardEl.hasPointerCapture(g.id))boardEl.releasePointerCapture(g.id);}
boardEl.addEventListener('pointerdown',e=>{if(busy||ended||gesture||!e.isPrimary||e.button!==0)return;suppressClick=false;const cell=e.target.closest('[data-i]');if(!cell||!isOrb(board[+cell.dataset.i]))return;const rect=cell.getBoundingClientRect(),next=boardEl.children[+cell.dataset.i%9<8?+cell.dataset.i+1:+cell.dataset.i-1].getBoundingClientRect();gesture={id:e.pointerId,a:+cell.dataset.i,x:e.clientX,y:e.clientY,image:cell.querySelector('.orb'),orbWidth:cell.querySelector('.orb').getBoundingClientRect().width,orbHeight:cell.querySelector('.orb').getBoundingClientRect().height,tileWidth:rect.width,tileHeight:rect.height,stepX:Math.abs(next.left-rect.left),stepY:boardEl.children[9].getBoundingClientRect().top-boardEl.children[0].getBoundingClientRect().top,dragged:false};boardEl.setPointerCapture(e.pointerId);});
function updateDrag(g,e){
const dx=e.clientX-g.x,dy=e.clientY-g.y;if(Math.hypot(dx,dy)<4&&!g.dragged)return null;g.dragged=true;
const horizontal=Math.abs(dx)>=Math.abs(dy),distance=horizontal?dx:dy,step=horizontal?g.stepX:g.stepY;
const b=g.a+(horizontal?Math.sign(distance):9*Math.sign(distance));
const canSwap=b>=0&&b<81&&adjacent(g.a,b)&&isOrb(board[b]),travel=Math.max(-step,Math.min(step,distance));
g.image.style.zIndex='3';g.image.style.transform='translate('+(horizontal?travel:0)+'px,'+(horizontal?0:travel)+'px)';
const threshold=step-(horizontal?g.tileWidth:g.tileHeight)/2+.4*(horizontal?g.orbWidth:g.orbHeight);
return Math.abs(distance)>=threshold&&canSwap?b:null;
}
boardEl.addEventListener('pointermove',e=>{if(!selectedSkill&&gesture?.id===e.pointerId)updateDrag(gesture,e);});
boardEl.addEventListener('pointerup',e=>{const g=gesture;if(!g||g.id!==e.pointerId)return;
if(selectedSkill){gesture=null;releaseCapture(g);suppressClick=true;handleTap(g.a);return;}
const target=updateDrag(g,e);gesture=null;releaseCapture(g);suppressClick=true;
if(g.dragged){if(target!==null){g.image.style.transform='';g.image.style.zIndex='';void swap(g.a,target);}else void restoreDrag(g);return;}handleTap(g.a);
});
boardEl.addEventListener('pointercancel',()=>{const g=gesture;gesture=null;suppressClick=true;if(g){releaseCapture(g);void restoreDrag(g);}});
boardEl.addEventListener('lostpointercapture',()=>{const g=gesture;if(g){gesture=null;suppressClick=true;void restoreDrag(g);}});
function handleTap(i){if(busy||ended||!isOrb(board[i]))return;if(selectedSkill){void useSkill(i);return;}void audio.se('tap');if(selected===null){selected=i;draw();}else if(selected===i){selected=null;draw();}else if(adjacent(selected,i)){void swap(selected,i);}else{selected=i;draw();}}
boardEl.addEventListener('click',e=>{if(suppressClick){suppressClick=false;return;}const cell=e.target.closest('[data-i]');if(cell)handleTap(+cell.dataset.i);});
const SECTORS=['はじまりの宙域','巡る星の庭','星海の航路','異形の星域','境界の実験場'];
function stageButton(stage,i,detail=false){const stars=savedStars(stage),locked=!stageUnlocked(i);return '<button type="button" data-stage="'+i+'" '+(locked?'disabled':'')+' aria-label="ステージ'+stage.id+' '+stage.name+(locked?' 未解放':'')+'" aria-current="'+(i===stageIndex&&!generatedStage?'step':'false')+'"><span>'+String(stage.id).padStart(2,'0')+(detail?'　'+stage.name:'')+'</span><small>'+(locked?'🔒':'★'.repeat(stars)+'☆'.repeat(3-stars))+(detail?'　'+stage.moves+'手 / '+(objectiveKinds(stage).length?objectiveKinds(stage).map(k=>({amoeba:'侵食',metal:'コア',barrier:'バリア'}[k])).join('＋'):stage.thresholds[0].toLocaleString()+'点'):'')+'</small></button>';}
function renderStages(){
$('#campaignProgress').textContent=generatedStage?'ランダムステージ':'宙域 '+(Math.floor(stageIndex/8)+1)+' / '+Math.ceil(STAGES.length/8)+'　STAGE '+String(stageIndex+1).padStart(2,'0')+' / '+STAGES.length;
$('#stageSelect').innerHTML=generatedStage?'':STAGES.flatMap((stage,i)=>Math.abs(i-stageIndex)<=1?[stageButton(stage,i)]:[]).join('');
$('#stageChapters').innerHTML=SECTORS.map((name,page)=>'<button type="button" data-chapter="'+page+'" aria-pressed="'+(page===stagePage)+'">'+String(page*8+1).padStart(2,'0')+'–'+String(Math.min(STAGES.length,page*8+8)).padStart(2,'0')+' '+name+'</button>').join('');
$('#stageMapGrid').innerHTML=STAGES.slice(stagePage*8,stagePage*8+8).map((stage,k)=>stageButton(stage,stagePage*8+k,true)).join('');
}
function chooseStage(e){const button=e.target.closest('[data-stage]');if(!button||busy||!stageUnlocked(+button.dataset.stage))return;stageIndex=+button.dataset.stage;start();void audio.se('open');}
$('#stageSelect').onclick=chooseStage;$('#stageMapGrid').onclick=chooseStage;
$('#stageMapOpen').onclick=()=>{if(busy)return;stagePage=Math.floor(stageIndex/8);renderStages();$('#stageMap').showModal();void audio.se('open');};
$('#stageMapClose').onclick=()=>{$('#stageMap').close();void audio.se('close');};
$('#stageChapters').onclick=e=>{const button=e.target.closest('[data-chapter]');if(!button)return;stagePage=+button.dataset.chapter;renderStages();void audio.se('tap');};
$('#nextStage').onclick=()=>{if(!busy&&stageIndex<STAGES.length-1&&stageUnlocked(stageIndex+1)){stageIndex++;start();void audio.se('open');}};
$('#hint').onclick=()=>{void audio.se('tap');lastHint=findMove(board);draw();if(lastHint)for(const i of lastHint)boardEl.children[i].classList.add('hint');status('光っている2つのオーブを入れ替えられます。');};
$('#reset').onclick=()=>{start(generatedStage);void audio.se('systemCancel');};
$('#randomBoard').onclick=()=>{if(!busy){start(generateStage());void audio.se('open');}};
$('#backToCampaign').onclick=()=>{start();void audio.se('close');};
$('#again').onclick=()=>{start(generatedStage);void audio.se('open');};
$('#blocks').onchange=()=>{start();void audio.se('open');};
initSkills();start();










function renderSkills(){
$('#skillOpen').disabled=busy||ended;$('#skillCancel').disabled=busy;
$('#skillTargetBar').hidden=!selectedSkill;
boardEl.classList.toggle('skill-targeting',!!selectedSkill);
for(const button of document.querySelectorAll('[data-skill]')){const key=button.dataset.skill;button.disabled=busy||ended||skillUses[key]<=0;button.querySelector('.skill-count').textContent='×'+skillUses[key];}
}
function cancelSkill(){selectedSkill=null;selected=null;$('#skillPanel').hidden=true;draw();status('スキルの選択を取り消しました。');void audio.se('systemCancel');}
function initSkills(){
$('#skillOpen').onclick=()=>{if(busy||ended)return;selectedSkill=null;selected=null;draw();$('#skillPanel').hidden=false;void audio.se('open');$('#skillPanel').querySelector('button:not(:disabled)')?.focus();};
$('#skillClose').onclick=()=>{cancelSkill();$('#skillOpen').focus();};$('#skillCancel').onclick=cancelSkill;
$('#skillPanel').onclick=e=>{const button=e.target.closest('[data-skill]');if(!button||busy||ended||skillUses[button.dataset.skill]<=0)return;selectedSkill=button.dataset.skill;$('#skillPanel').hidden=true;draw();status(SKILLS[selectedSkill].name+'：対象のオーブを選んでください。');void audio.se('tap');boardEl.querySelector('button:not(:disabled)')?.focus();};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!busy&&(selectedSkill||!$('#skillPanel').hidden))cancelSkill();});
}
async function useSkill(index){
if(busy||ended||!selectedSkill)return;const cast=castSkill(board,skillUses,selectedSkill,index);if(!cast)return;
selectedSkill=null;selected=null;busy=true;$('#skillPanel').hidden=true;draw();status(cast.name+'！');
if(cast.delay){void audio.se('specialSpawn');await sleep(cast.delay);}else void audio.se('tap');
await resolve(cast.initial);await finishAction();
}




