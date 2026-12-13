import {grid} from '@/server/runs/queries'
import Link from 'next/link'
export default async function Page(){
 const rows=await grid()
 return <><h1>Trace compare</h1><p>Choose a trace to compare its memory limits.</p>{rows.filter((r,i)=>rows.findIndex(v=>v.seed===r.seed)===i).map(r=><Link className="row" key={r.id} href={'/app/trace-compare/'+r.id}>Trace {r.seed} →</Link>)}</>
}
