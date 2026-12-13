import {grid} from '@/server/runs/queries'
import Link from 'next/link'
export default async function Page(){
 const rows=await grid()
 return <><h1>Budgets</h1><p>Hold the budget steady across agent traces.</p>{rows.filter((r,i)=>rows.findIndex(v=>v.budget===r.budget)===i).map(r=><Link className="row" key={r.id} href={'/app/budgets/'+r.id}>{r.budget} MiB →</Link>)}</>
}
