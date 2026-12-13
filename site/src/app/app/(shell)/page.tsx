import {Highlight} from '@/components/library/Highlight'
import {library,grid} from '@/server/runs/queries'
import Link from 'next/link'
export default async function Page(){
 const files=(await library()).filter(e=>e.run),rows=await grid()
 const best=Math.max(...files.map(f=>rows.find(r=>r.id===f.run)!.saved))
 return <><h1>Dashboard</h1><div className="stats"><div>Saved replays<strong>{files.length}</strong></div><div>Most tokens saved · simulated<strong>{files.length?best.toLocaleString('en-US'):'—'}</strong></div><div>Last library update<strong>{files[0]?.updatedAt.toISOString().slice(0,10)||'—'}</strong></div></div>
 <section className="panel"><Highlight rows={rows}/><h2>Start with a memory limit</h2><p>Choose a trace and budget to open a pre-computed simulation.</p><Link className="primary" href="/app/replays">New run</Link></section><h2>Recent replays</h2>{files.slice(0,4).map(f=><Link className="row" href={'/app/replays/'+f.run} key={f.id}>{f.name}</Link>)}</>
}
