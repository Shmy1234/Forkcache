'use client'
import {ArrowLeft,ArrowRight} from 'lucide-react'
import {useState} from 'react'
import type {Run} from '@/server/runs/catalog'
import {Demo} from './Controls'
import {Comparison} from '../library/Comparison'
export default function Carousel({cases:rows}:{cases:Run[]}){
 const [i,set]=useState(0)
 const r=rows[i]
 return <section className="wrap cases" aria-label="Replay examples"><div className="bar"><h2>Inside a replay</h2><nav><button className="icon" aria-label="Previous replay" onClick={()=>set((i+2)%3)}><ArrowLeft/></button><button className="icon" aria-label="Next replay" onClick={()=>set((i+1)%3)}><ArrowRight/></button></nav></div>
 <div className="case"><div aria-live="polite"><small>Simulated · Trace {r.seed} / {r.budget} MiB</small><h3>{['A tight cache','Branches under pressure','Room to spare'][i]}</h3><p>{r.saved?'Lifecycle recomputed '+r.saved.toLocaleString('en-US')+' fewer tokens than LRU.':'Both policies completed the trace without recomputing tokens.'}</p><Demo run={r.id}/></div><Comparison rows={[r]}/></div></section>
}
