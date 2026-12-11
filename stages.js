import {CHALLENGE_STAGES} from './challenge-stages.js?v=stage36-score';
import {EXPANSION_STAGES} from './new-stages.js';
export const STAGES=[
{id:1,name:'はじまりの惑星',subtitle:'FIRST LIGHT',moves:25,thresholds:[1200,2400,3600],accent:'#c1a5ff',brief:'中央の小さな障害をほどきながら、連鎖の感覚をつかむ最初の惑星です。',tip:'まずは4個消し。ラインオーブで中央のブロックを狙ってみましょう。',blocks:[[30,1],[32,1],[39,2],[41,2],[48,3],[50,3]]},
{id:2,name:'双子の衛星',subtitle:'TWIN MOONS',moves:26,thresholds:[1800,3600,6000],accent:'#79d9e8',brief:'二つの衛星をかたどった障害物。左右の開けた場所で特殊オーブを育てましょう。',tip:'縦ラインで柱を貫けば、上のオーブが流れ込む道を作れます。',blocks:[[20,1],[24,1],[29,2],[33,2],[38,2],[42,2],[47,1],[51,1]]},
{id:3,name:'星屑の回廊',subtitle:'STARDUST PASSAGE',moves:25,thresholds:[2400,4800,8000],accent:'#f4cf79',brief:'交互に並ぶ星屑の壁が落下を変える回廊。隙間を開いて、斜め落下から連鎖を狙います。',tip:'四角消しのボムなら、壁の隅にも一度にダメージを与えられます。',blocks:[[19,1],[20,2],[23,2],[24,1],[37,2],[38,2],[41,2],[42,2],[55,2],[56,1],[59,1],[60,2]]},
{id:4,name:'環の城塞',subtitle:'RING CITADEL',moves:24,thresholds:[3000,6000,10000],accent:'#9cdda5',brief:'中央を取り囲む厚い環。外側で育てた特殊オーブを組み合わせ、内側への道を開きましょう。',tip:'ボムとラインの交換で、3行・3列のクロスレーザーを撃てます。',blocks:[[20,2],[21,2],[22,2],[23,2],[24,2],[29,2],[33,2],[38,3],[42,3],[47,2],[51,2],[56,2],[57,2],[58,2],[59,2],[60,2]]},
{id:5,name:'銀河の配送拠点',subtitle:'GALACTIC TERMINAL',moves:23,thresholds:[3800,7600,13000],accent:'#f49ab8',brief:'最後の惑星は、中央に広がる強固な配送拠点。限られた手数で大きな特殊連鎖を組み立てましょう。',tip:'スペシャルとボムやラインを交換し、同色の一斉発動を狙ってください。',blocks:[[12,1],[14,1],[20,2],[22,2],[24,2],[28,1],[30,3],[31,3],[32,3],[34,1],[38,2],[39,3],[41,3],[42,2],[48,3],[49,3],[50,3],[56,2],[58,2],[60,2],[66,1],[68,1]]}
];
export const stageScoreKey=(stageId,blocks=true)=>'delivery-planet:stage'+String(stageId).padStart(2,'0')+':'+(blocks?'blocks':'plain');
export function isStageUnlocked(index,scores){return Number.isInteger(index)&&index>=0&&index<STAGES.length&&STAGES.slice(0,index).every((stage,i)=>(scores[i]??0)>=stage.thresholds[0]);}
export const EVENT_STAGES=[
{id:6,event:true,name:'侵食する庭',subtitle:'AMOEBA OUTBREAK',moves:30,thresholds:[2000,4000,7000],accent:'#9de1a4',objective:{kind:'amoeba'},brief:'黒青色のアメーバをすべて除去するとクリア。手数を消費した操作ごとに各個体が侵食します。その操作で1体でも消せば侵食は全体で最大1マスです。',tip:'隣接消去かボム・レーザーで除去。すべて消せば侵食も止まります。',blocks:[[30,{kind:'amoeba',hp:1}],[32,{kind:'amoeba',hp:1}],[48,{kind:'amoeba',hp:1}],[50,{kind:'amoeba',hp:1}]]},
{id:7,event:true,name:'赤いコアの守護者',subtitle:'ENERGY METAL',moves:30,thresholds:[2400,4800,8000],accent:'#d4b6ff',objective:{kind:'metal'},brief:'回転する二重リングの内側にある赤いコア。エナジーメタルをすべてレーザーで破壊するとクリアです。',tip:'隣接消去やボムでは壊れません。ラインを作り、コアを通る列へ狙いを定めましょう。',blocks:[[22,{kind:'metal',hp:1}],[38,{kind:'metal',hp:1}],[42,{kind:'metal',hp:1}],[58,{kind:'metal',hp:1}]]}
];
EVENT_STAGES.push({id:8,event:true,name:'光の封印',subtitle:'BARRIER FIELD',moves:30,thresholds:[2000,4500,8000],accent:'#91e0ec',objective:{kind:'barrier'},brief:'オーブの下にある薄い水色のバリアをすべて消すとクリア。厚い封印は2回消去する必要があります。',tip:'バリアのマスにあるオーブを消して攻撃。空きマスへのレーザーだけでは削れません。',blocks:[[20,2],[24,2],[56,2],[60,2]],barriers:[[4,1],[13,2],[22,1],[31,2],[36,1],[37,1],[38,2],[39,1],[40,2],[41,1],[42,2],[43,1],[44,1],[49,2],[58,1],[67,2],[76,1]],initialOrbs:[[76,{color:2,special:'s'}]]});
export const ALL_STAGES=[...STAGES,...EVENT_STAGES,...EXPANSION_STAGES,...CHALLENGE_STAGES];

