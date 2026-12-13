import {grid} from '@/server/runs/queries'
import Link from 'next/link'
import {notFound} from 'next/navigation'
import {Comparison} from '@/components/library/Comparison'
export default async function Page({params}:{params:Promise<{runId:string}>}){
 const {runId}=await params,rows=await grid(),r=rows.find(v=>v.id===runId)
 if(!r)notFound()
 return <><Link href="/app/trace-compare">Trace compare</Link><h1>Trace {r.seed}</h1><Comparison rows={rows.filter(v=>v.seed===r.seed)}/></>
}
