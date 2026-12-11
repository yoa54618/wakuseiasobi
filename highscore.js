export function readBest(storage,key){try{const n=Number(storage?.getItem(key));return Number.isSafeInteger(n)&&n>=0?n:0;}catch{return 0;}}
export function saveBest(storage,key,score){const best=Math.max(readBest(storage,key),score);try{storage?.setItem(key,String(best));}catch{}return best;}
