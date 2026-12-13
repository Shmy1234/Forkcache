import {grid} from '@/server/runs/queries'
import Link from 'next/link'
import {Comparison} from '@/components/library/Comparison'
import {redirect} from 'next/navigation'
export default async function Page(){
 const rows=await grid()
 async function pick(data:FormData){'use server';const id=data.get('seed')+'-'+data.get('budget');if((await grid()).some(r=>r.id===id))redirect('/app/replays/'+id)}
 return <><h1>Replays</h1><p>Pre-computed simulations. <Link href="/app/install-and-cli">Use the CLI for custom settings.</Link></p><form className="toolbar" action={pick}>{(['seed','budget'] as const).map(k=><label key={k}>{k==='seed'?'Trace':'Budget (MiB)'}<select name={k}>{[...new Set(rows.map(r=>r[k]))].map(v=><option key={v}>{v}</option>)}</select></label>)}<button className="primary">New run</button></form><Comparison rows={rows}/></>
}
