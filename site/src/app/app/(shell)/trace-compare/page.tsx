import {grid} from '@/server/runs/queries'
import Link from 'next/link'
export default async function Page(){
 const rows=await grid()
 return <><h1>Trace compare</h1><p>Choose a trace to compare its memory limits.</p>{rows.filter((r,i)=>rows.findIndex(v=>v.seed===r.seed)===i).map(r=>{
  const group=rows.filter(v=>v.seed===r.seed)
  const best=group.reduce((a,b)=>a.saved>=b.saved?a:b)
  return <Link className="row" key={r.id} href={'/app/trace-compare/'+r.id}>
   <span>Trace {r.seed} &middot; {group.length} budgets</span>
   <span>Up to {best.saved.toLocaleString('en-US')} fewer recomputed tokens vs LRU &rarr;</span>
  </Link>
 })}</>
}
