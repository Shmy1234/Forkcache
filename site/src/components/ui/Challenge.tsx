'use client'
import Script from 'next/script'
import {useEffect,useState,useRef} from 'react'
type Widget={render:(el:HTMLElement,options:{sitekey:string})=>string,remove:(id:string)=>void}
export function Challenge({siteKey}:{siteKey:string}){
 const ref=useRef<HTMLDivElement>(null)
 const [ready,set]=useState(false)
 useEffect(()=>{const api=(window as Window&{turnstile?:Widget}).turnstile
 if(ready&&api&&ref.current){const id=api.render(ref.current,{sitekey:siteKey});return ()=>api.remove(id)}
 },[ready,siteKey])
 return siteKey?<><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={()=>set(true)}/><div ref={ref}/></>:null
}
