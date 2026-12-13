import {member,providers} from '@/server/auth'
import {remaining,period} from '@/server/auth/protection'
import {db} from '@/server/db'
import {eq} from 'drizzle-orm'
import {workspaces,usage,account} from '@/server/db/schema'
import {Theme} from '@/components/ui/Controls'
import {Connect} from '@/components/ui/Connect'
import Link from 'next/link'
export default async function Page(){
 const u=await member()
 const linked=(await db.select({name:account.providerId}).from(account).where(eq(account.userId,u.id))).map(a=>a.name)
 const admin=u.id===process.env.ADMIN_USER_ID&&u.id!=='guest'
 return <><h1>Settings</h1><h2>{u.name}</h2><p>{u.email||'Shared guest workspace'}</p><p>{await remaining(u.id)} AI questions left today · resets at midnight UTC</p><div className="toolbar">Color theme <Theme/></div><h2>Linked accounts</h2>{u.id==='guest'?<Link href="/sign-up">Create account</Link>:<><p>{linked.join(', ')||'No linked accounts'}</p>{Object.keys(providers).filter(p=>!linked.includes(p)).map(p=><Connect key={p} provider={p}/>)}</>}
 {admin&&<section><h2>Administration</h2><p>Guest reset {(await db.select().from(workspaces).where(eq(workspaces.id,'guest')))[0]?.updatedAt.toISOString()}</p><p>Questions today {(await db.select().from(usage).where(eq(usage.period,period()))).reduce((n,r)=>n+r.count,0)}</p></section>}</>
}
