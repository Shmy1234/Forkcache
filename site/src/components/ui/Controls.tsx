'use client'
import {Moon,Sun,ArrowRight} from 'lucide-react'
import {motion,useReducedMotion} from 'motion/react'
import {guest} from '@/server/auth/actions'
export function Theme(){return <button className="icon theme" aria-label="Toggle color theme" onClick={()=>{const d=document.documentElement;localStorage.theme=d.dataset.theme=d.dataset.theme==='dark'?'light':'dark'}}><Moon/><Sun/></button>}
export function Demo({run}:{run?:string}){
 const reduced=useReducedMotion()
 return <form action={guest}><input type="hidden" name="run" value={run||''}/><motion.button className="primary" whileHover={reduced?{}:{y:-2}} whileTap={reduced?{}:{scale:.97}} transition={{type:'spring',duration:.18,bounce:.2}}>{run?'Open in demo':'Try the demo'} <ArrowRight/></motion.button></form>
}
