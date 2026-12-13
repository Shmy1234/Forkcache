import {grid} from '@/server/runs/queries'
import Link from 'next/link'
import {notFound} from 'next/navigation'
import {Comparison} from '@/components/library/Comparison'
export default async function Page({params}:{params:Promise<{runId:string}>}){
 const {runId}=await params,rows=await grid(),r=rows.find(v=>v.id===runId)
 if(!r)notFound()
 return <><Link href="/app/budgets">Budgets</Link><h1>{r.budget} MiB</h1><Comparison rows={rows.filter(v=>v.budget===r.budget)}/></>
}
