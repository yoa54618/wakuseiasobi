import {SIZE,makeBoard} from './engine.js';

export function generateStage(random=Math.random){
  const positions=Array.from({length:SIZE*SIZE},(_,i)=>i);
  for(let i=positions.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [positions[i],positions[j]]=[positions[j],positions[i]];
  }

  const barrierStage=random()<.5;
  const blocks=positions.slice(0,6+Math.floor(random()*5)).map(i=>[i,1+Math.floor(random()*2)]);
  const barriers=barrierStage?positions.slice(blocks.length,blocks.length+8).map(i=>[i,1]):[];
  const stage={
    name:barrierStage?'ランダムステージ・バリア':'ランダムステージ・スコア',
    accent:barrierStage?'#83d9ed':'#e9bd7c',
    moves:24+Math.floor(random()*7),
    thresholds:barrierStage?[2400,4800,8000]:[1800,3600,6200],
    objective:barrierStage?{kind:'barrier'}:null,
    blocks,
    barriers,
    brief:barrierStage?'盤面に散らばったバリア8枚を消します。':'制限手数内に目標スコアを目指します。',
    tip:barrierStage?'バリア上のオーブを消しましょう。':'特殊オーブを作って得点を伸ばしましょう。',
  };
  return {stage,opening:makeBoard(blocks,random)};
}
