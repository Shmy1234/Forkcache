import Link from 'next/link'
import type {Run} from '@/server/runs/catalog'
const n=(v:number)=>v.toLocaleString('en-US')
export function Comparison({rows}:{rows:Run[]}){
 const max=Math.max(1,...rows.flatMap(r=>[r.lifecycle.tokens,r.lru.tokens]))
 return <section className="panel chart"><small>Simulated · Recomputed tokens</small>{rows.map(r=><div className="pair" key={r.id}><Link href={'/app/replays/'+r.id}>Trace {r.seed} · {r.budget} MiB</Link>{(['lifecycle','lru'] as const).map(p=><div key={p} className={p}><span>{p==='lru'?'LRU':'Lifecycle'}</span><div><i style={{width:r[p].tokens/max*100+'%'}}/></div><b>{n(r[p].tokens)}</b></div>)}<strong>{n(r.saved)} tokens saved by lifecycle</strong></div>)}</section>
}
export function Metrics({run:r}:{run:Run}){
 return <table><caption>Simulated memory activity</caption><thead><tr><th>Metric</th><th>Lifecycle</th><th>LRU</th></tr></thead><tbody>{(['evictions','drops','swaps','peak','firstDrop'] as const).map((k,i)=><tr key={k}><th>{['Evictions','Drops','Swaps','Peak MiB','First drop (µs)'][i]}</th>{[r.lifecycle,r.lru].map((p,j)=><td key={j}>{p[k]===null?'None':n(p[k])}</td>)}</tr>)}</tbody></table>
}
