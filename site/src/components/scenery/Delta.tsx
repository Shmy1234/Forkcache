'use client'
import {useEffect,useRef} from 'react'
const channels=[
'M600 78 C625 128 484 128 577 173 S864 208 706 280 S393 359 574 447 S901 519 671 700',
'M707 280 C909 265 984 345 883 386 S855 509 1130 624',
'M570 447 C431 429 374 492 339 539 S233 579 101 655',
'M706 280 Q458 231 393 300 T0 403',
'M570 447 Q712 424 768 368 T1050 287',
'M852 548 Q998 512 1033 409'
]
export function Delta({still=false}:{still?:boolean}){
 const ref=useRef<SVGSVGElement>(null)
 useEffect(()=>{
 const node=ref.current!
 if(still||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const move=()=>node.style.setProperty('--drift',window.scrollY*.12+'px')
 const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting)window.addEventListener('scroll',move,{passive:true});else window.removeEventListener('scroll',move)})
 observer.observe(node)
 return ()=>{observer.disconnect();window.removeEventListener('scroll',move)}
 },[still])
 return <svg className="delta" ref={ref} viewBox="0 0 1080 620" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs>
 <linearGradient id="water" x2="0" y2="1"><stop stopColor="var(--foam)"/><stop offset=".8" stopColor="var(--river)"/></linearGradient>
 <linearGradient id="mist" x2="0" y2="1"><stop stopColor="var(--bg)"/><stop offset=".48" stopColor="var(--bg)" stopOpacity="0"/></linearGradient>
 <radialGradient id="fog"><stop stopColor="var(--bg)" stopOpacity=".88"/><stop offset="1" stopColor="var(--bg)" stopOpacity="0"/></radialGradient>
 <filter id="grain"><feTurbulence baseFrequency=".61" numOctaves="2" stitchTiles="stitch"/></filter>
 </defs>
 <rect width="1080" height="620" fill="var(--land)"/>
 {channels.map((d,i)=><g key={i}>{Array.from({length:12},(_,j)=><path key={j} d={d} fill="none" stroke="var(--line)" opacity=".45" strokeWidth={1} transform={'translate(0 '+(j%2?-1:1)*(15+j*j*1.5)+')'}/>)}</g>)}
 {channels.map((d,i)=><path key={i} d={d} fill="none" stroke="url(#water)" strokeWidth={[36,18,22,9,8,5][i]}/>)}
 <path d="M600 78 C625 128 484 128 577 173 S864 208 706 280 S393 359 574 447 S901 519 671 700 L880 700 C1032 485 661 466 590 423 S632 351 717 292 C915 195 554 192 565 153 Q577 132 600 78" fill="url(#water)"/>
 {channels.slice(0,4).map(d=><path key={d} d={d} fill="none" stroke="var(--foam)" strokeDasharray="6 9" strokeWidth="2"/>)}
 <rect width="100%" height="100%" filter="url(#grain)" opacity=".12"/>
 <g style={{transform:'translateY(var(--drift,0px))'}}><rect width="100%" height="100%" fill="url(#mist)"/><ellipse cx="370" cy="220" rx="320" ry="106" fill="url(#fog)"/><ellipse cx="966" cy="358" rx="260" ry="96" fill="url(#fog)"/></g>
 {!still&&channels.map((d,i)=><path className="signal" key={d} d={d} pathLength="100" fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" strokeDasharray="3 100" style={{animationDelay:[0,1.5,3,1.5,3,4][i]+'s'}}/>)}
 {[[705,280],[574,447],[882,386]].map(([x,y])=><g key={x}><circle className="junction" cx={x} cy={y} r="10" fill="var(--bg)" stroke="var(--ink)" strokeWidth="2"/><circle cx={x} cy={y} r="4" fill="var(--ink)"/></g>)}
 </svg>
}
