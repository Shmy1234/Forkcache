import {grid} from '@/server/runs/queries'
import {save} from '@/server/runs/actions'
import {member} from '@/server/auth'
import Link from 'next/link'
import {notFound} from 'next/navigation'
import {Comparison,Metrics} from '@/components/library/Comparison'
export default async function Page({params}:{params:Promise<{runId:string}>}){
 const {runId}=await params
 const r=(await grid()).find(r=>r.id===runId)
 if(!r)notFound()
 return <><Link href="/app/replays">Replays</Link><h1>Trace {r.seed} · {r.budget} MiB</h1>
 <Comparison rows={[r]}/><div className="toolbar">{(await member()).id==='guest'?<Link className="primary" href={'/sign-up?run='+r.id}>Duplicate to my workspace</Link>:<form action={save.bind(null,r.id)}><button className="primary">Save to library</button></form>}<Link href={'/app/trace-compare/'+r.id}>Compare budgets</Link></div>
 <Metrics run={r}/><p>Lifecycle prioritizes blocks whose next use is furthest away. LRU drops the least recently used eligible blocks. Open Ask to explore this pair.</p></>
}
