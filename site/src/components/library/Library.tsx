'use client'
import {useState,useOptimistic,useTransition} from 'react'
import {Folder,GitFork,Star,LayoutGrid,List} from 'lucide-react'
import Link from 'next/link'
import type {Entry} from '@/server/runs/queries'
import {change} from '@/server/runs/actions'
export default function Library({rows,guest,folder=''}:{rows:Entry[],guest:boolean,folder?:string}){
 const [grid,setGrid]=useState(false)
 const [filter,set]=useState('All')
 const [pending,start]=useTransition()
 const [error,warn]=useState('')
 const [entries,update]=useOptimistic(rows,(state,{id,patch}:{id:string,patch:Partial<Entry>})=>state.map(r=>r.id===id?{...r,...patch}:r))
 const dirs=entries.filter(e=>!e.run)
 function ancestors(id:string){
 const trail:Entry[]=[]
 let d=dirs.find(e=>e.id===id)
 while(d){trail.unshift(d);const parent=d.parent;d=dirs.find(e=>e.id===parent)}
 return trail
 }
 const shown=entries.filter(r=>filter==='Recent'?r.run:filter==='Starred'?r.starred:(r.parent||'')===folder)
 function edit(action:Parameters<typeof change>[0],id:string,value='',patch:Partial<Entry>={}){
 warn('')
 start(async()=>{update({id,patch});try{await change(action,id,value)}catch{warn('Could not update this item. Check the destination and try again.')}})
 }
 function target(parent:string){return {onDragOver:(e:React.DragEvent)=>e.preventDefault(),onDrop:(e:React.DragEvent)=>{e.preventDefault();const id=e.dataTransfer.getData('text/plain');if(!guest&&id&&!ancestors(parent).some(a=>a.id===id))edit('move',id,parent,{parent:parent||null})}}}
 return <><h1>Library</h1><nav aria-label="Folders"><Link {...target('')} href="/app/library">Library</Link>{ancestors(folder).map(d=><Link {...target(d.id)} key={d.id} href={'/app/library/'+d.id}> / {d.name}</Link>)}</nav>
 <div className="toolbar">{['All','Recent','Starred'].map(f=><button aria-pressed={f===filter} key={f} onClick={()=>set(f)}>{f}</button>)}<button aria-label={grid?'List view':'Grid view'} onClick={()=>setGrid(!grid)}>{grid?<List/>:<LayoutGrid/>}</button></div>
 {guest?<p>Read-only demo · Open a replay to duplicate it.</p>:<form className="toolbar" action={data=>{edit('folder',folder,String(data.get('name')));set('All')}}><input name="name" placeholder="Folder name" aria-label="Folder name" required maxLength={90}/><button disabled={pending}>New folder</button></form>}
 {error&&<p role="alert">{error}</p>}
 <div className={grid?'tiles':'rows'}>{shown.map(r=><div className="item" key={r.id} draggable={!guest} onDragStart={e=>e.dataTransfer.setData('text/plain',r.id)} {...(!r.run?target(r.id):{})}><Link href={r.run?'/app/replays/'+r.run:'/app/library/'+r.id}>{r.run?<GitFork/>:<Folder/>}{r.name}</Link>
 {!guest&&<><button aria-label={'Star '+r.name} aria-pressed={r.starred} disabled={pending} onClick={()=>edit('star',r.id,'',{starred:!r.starred})}><Star/></button><details><summary>Edit</summary>
 <form className="stack" action={data=>{const name=String(data.get('name'));edit('rename',r.id,name,{name})}}><label>Name<input name="name" defaultValue={r.name} maxLength={90} required/></label><button>Rename</button></form>
 <label>Move to<select value={r.parent||''} onChange={e=>edit('move',r.id,e.target.value,{parent:e.target.value||null})}><option value="">Library</option>{dirs.filter(d=>!ancestors(d.id).some(a=>a.id===r.id)).map(d=><option key={d.id} value={d.id}>{ancestors(d.id).map(p=>p.name).join(' / ')}</option>)}</select></label></details></>}
 </div>)}</div>{!shown.length&&<p>No items here. <Link href="/app/replays">Browse replays</Link></p>}</>
}
