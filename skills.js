import {isOrb} from './engine.js';
export const SKILLS={needle:{name:'クリスタルニードル',uses:3,description:'指定したオーブを1個消去します。',delay:0},nova:{name:'ホライゾンノヴァ',uses:2,description:'指定したオーブをホリゾンタルに変え、1秒後に横レーザーを発射します。',delay:1000}};
export const createSkillUses=()=>Object.fromEntries(Object.entries(SKILLS).map(([key,x])=>[key,x.uses]));
export function castSkill(board,uses,key,index){const skill=SKILLS[key];if(!skill||!Number.isInteger(index)||index<0||index>=81||!isOrb(board[index])||!(uses[key]>0))return null;uses[key]--;if(key==='nova')board[index].special='h';return {initial:new Set([index]),delay:skill.delay,name:skill.name};}
