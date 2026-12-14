'use client'
import {useEffect,useRef} from 'react'
import {animate} from 'motion/react'

export function Count({value}:{value:number}){
 const label=value.toLocaleString('en-US')
 const ref=useRef<HTMLSpanElement>(null)
 useEffect(()=>{
  const node=ref.current!
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  if(reduced.matches||!value)return
  const format=new Intl.NumberFormat('en-US')
  const animation=animate(0,value,{duration:.75,ease:'easeOut',onUpdate:n=>{
   node.textContent=format.format(Math.round(n))
  }})
  function finish(){animation.stop();node.textContent=label}
  reduced.addEventListener('change',finish)
  return ()=>{finish();reduced.removeEventListener('change',finish)}
 },[value,label])
 return <span className="count"><span className="sr-only">{label}</span><span aria-hidden="true" ref={ref}>{label}</span></span>
}
