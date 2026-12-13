import {grid} from '@/server/runs/queries'
import Link from 'next/link'
export default async function Page(){
 const rows=await grid()
 return <><h1>Budgets</h1><p>Hold the budget steady across agent traces.</p>{rows.filter((r,i)=>rows.findIndex(v=>v.budget===r.budget)===i).map(r=>{
  const group=rows.filter(v=>v.budget===r.budget)
  const best=group.reduce((a,b)=>a.saved>=b.saved?a:b)
  return <Link className="row" key={r.id} href={'/app/budgets/'+r.id}>
   <span>{r.budget} MiB &middot; {group.length} traces</span>
   <span>Up to {best.saved.toLocaleString('en-US')} fewer recomputed tokens vs LRU &rarr;</span>
  </Link>
 })}</>
}
