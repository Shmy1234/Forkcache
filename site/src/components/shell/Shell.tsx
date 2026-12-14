'use client'
import {useRef,useState,useEffect} from 'react'
import {usePathname} from 'next/navigation'
import Link from 'next/link'
import {LayoutDashboard,Folder,GitFork,Columns2,MemoryStick,Terminal,MessagesSquare,Settings,Menu,Search,X} from 'lucide-react'
import {Brand} from '../brand/Brand'
import {Theme} from '../ui/Controls'
import {Ask} from '../ai/Ask'
import {logout} from '@/server/auth/actions'
const pages=['Dashboard','Library','Replays','Trace compare','Budgets','Install and CLI','Ask AI','Settings']
const paths=['','/library','/replays','/trace-compare','/budgets','/install-and-cli','/ask','/settings']
export default function Shell({children,name,left,ids,siteKey}:{children:React.ReactNode,name:string,left:number,ids:string[],siteKey:string}){
 const path=usePathname()
 const [collapsed,toggle]=useState(false)
 const [query,filter]=useState('')
 const ask=useRef<HTMLDialogElement>(null),search=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const key=(e:KeyboardEvent)=>{
 if(e.key==='Escape'&&matchMedia('(max-width: 780px)').matches&&!document.querySelector('dialog[open]'))toggle(false)
 if((e.ctrlKey||e.metaKey)&&['k','j'].includes(e.key)){e.preventDefault();(e.key==='k'?search:ask).current?.showModal()}}
 document.addEventListener('keydown',key);return ()=>document.removeEventListener('keydown',key)},[])
 const links=pages.map((title,i)=>{
 const Icon=[LayoutDashboard,Folder,GitFork,Columns2,MemoryStick,Terminal,MessagesSquare,Settings][i]
 const href='/app'+paths[i]
 return <Link onClick={()=>{search.current?.close();if(matchMedia('(max-width: 780px)').matches)toggle(false)}} aria-current={path===href||i>0&&path.startsWith(href+'/')?'page':undefined} href={href} key={href}><Icon/>{title}</Link>
 })
 return <div className={'shell '+(collapsed?'flip':'')}><aside><Brand/><button className="icon close-menu" aria-label="Close menu" onClick={()=>toggle(false)}><X/></button><nav>{links}</nav><small>{name} · {left} asks left</small><form action={logout}><button>Sign out</button></form></aside>
 <div className="content"><header className="bar"><button className="icon" aria-label="Toggle menu" onClick={()=>toggle(!collapsed)}><Menu/></button><nav><button aria-label="Find a page, Ctrl K" onClick={()=>search.current?.showModal()}><Search/><span>Ctrl K</span></button><Theme/><button onClick={()=>ask.current?.showModal()}>Ask <MessagesSquare/></button></nav></header>
 <main key={path}>{children}</main></div>
 <dialog aria-label="Find a page" ref={search}><div className="bar"><input placeholder="Find a page" aria-label="Search pages" value={query} onChange={e=>filter(e.target.value)}/><button aria-label="Close search" onClick={()=>search.current?.close()}><X/></button></div><nav>{links.filter((_,i)=>pages[i].toLowerCase().includes(query.toLowerCase()))}{!pages.some(t=>t.toLowerCase().includes(query.toLowerCase()))&&'No match. Try Replays.'}</nav></dialog>
 <dialog className="drawer" aria-label="Ask AI" ref={ask}><div className="bar"><h2>Ask AI</h2><button aria-label="Close Ask" onClick={()=>ask.current?.close()}><X/></button></div><div onClick={e=>{if((e.target as Element).closest('a'))ask.current?.close()}}><Ask key={path} ids={ids} siteKey={siteKey} initial={ids.find(id=>path.endsWith('/'+id))}/></div></dialog></div>
}
