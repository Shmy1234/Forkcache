'use client'
import {useState} from 'react'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {Challenge} from '../ui/Challenge'
export function Ask({ids,initial,siteKey}:{ids:string[],initial?:string,siteKey:string}){
 const [id,set]=useState(initial||ids[0])
 const [answer,write]=useState('')
 const [busy,wait]=useState(false)
 const [nonce,reset]=useState(0)
 const router=useRouter()
 return <><p>Ask about evictions in a simulated replay. <Link href="/ai">Data and limits</Link></p><form className="stack" onSubmit={async e=>{
 e.preventDefault()
 const data=new FormData(e.currentTarget)
 wait(true);write('')
 try{
 const response=await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({run:id,question:data.get('question'),token:data.get('cf-turnstile-response')})})
 const reader=response.body!.pipeThrough(new TextDecoderStream()).getReader()
 while(true){const {done,value}=await reader.read();if(done)break;write(old=>old+value)}
 }catch{write('Connection interrupted. Try again or check the replay.')}finally{wait(false);reset(n=>n+1);router.refresh()}
 }}><label>Trace and budget<select disabled={busy} value={id} onChange={e=>{write('');set(e.target.value)}}>{ids.map(id=><option value={id} key={id}>{id.replace('-',' · ')} MiB</option>)}</select></label><label>Question<textarea name="question" required maxLength={600} defaultValue="Why did lifecycle drop or swap blocks here?"/></label><Challenge siteKey={siteKey} key={nonce}/><button className="primary" disabled={busy}>{busy?'Reading replay…':'Explain evictions'}</button></form>
 <p role="status">{answer}</p><Link href={'/app/replays/'+id}>Source · Replay {id}</Link></>
}
