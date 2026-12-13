import {readFileSync,readdirSync} from 'node:fs'
import type sample from '../../../data/runs/1234-1536.json'
export type Run=Omit<typeof sample,'lifecycle'|'lru'>&Record<'lifecycle'|'lru',Omit<typeof sample.lifecycle,'firstDrop'>&{firstDrop:number|null}>
export const catalog:Run[]=readdirSync('data/runs').filter(f=>f.endsWith('.json')).map(f=>JSON.parse(readFileSync('data/runs/'+f,'utf8'))).sort((a,b)=>b.seed-a.seed||a.budget-b.budget)
export function explain(r:Run){
 const p=r.lifecycle
 return r.id+' · '+(p.evictions===0?'The working set fit the resident budget. Lifecycle needed no evictions.':`At ${r.budget} MiB, lifecycle chose blocks with the longest expected wait first, breaking ties by fewer references and then age. It swapped ${p.swaps} and dropped ${p.drops}. A swap needs a referenced block, host space and a round trip cheaper than recomputation. LRU drops the oldest eligible blocks. The summary cannot identify individual victims.`)+` Lifecycle recomputed ${p.tokens} tokens, LRU ${r.lru.tokens}.`
}
