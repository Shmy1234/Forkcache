import type {Run} from '@/server/runs/catalog'

export function Highlight({rows}:{rows:Run[]}){
 if(!rows.length)return null
 const r=rows.reduce((a,b)=>a.saved>=b.saved?a:b)
 const n=(v:number)=>v.toLocaleString('en-US')
 return <p>Largest saving across {rows.length} simulations &middot; Trace {r.seed} at {n(r.budget)} MiB. Lifecycle recomputed <strong>{n(r.saved)} fewer tokens</strong> than LRU ({n(r.lifecycle.tokens)} vs {n(r.lru.tokens)}).</p>
}
