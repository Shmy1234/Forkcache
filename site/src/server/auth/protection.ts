import {and,eq,lt,sql} from 'drizzle-orm'
import {createHmac} from 'node:crypto'
import {db} from '../db'
import {usage} from '../db/schema'
const env=process.env
export function sign(value:string){return createHmac('sha256',env.BETTER_AUTH_SECRET!).update(value).digest('hex')}
export const siteKey=env.TURNSTILE_SECRET_KEY&&env.TURNSTILE_SITE_KEY||''
export async function verified(response:string){
 if(!siteKey)return true
 if(!response)return false
 const res=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY!,response})})
 return (await res.json()).success===true
}
export function period(){return new Date().toISOString().slice(0,10)}
export async function consume(key:string,limit:number,window=period()){
 if(limit<=0)return false
 const rows=await db.insert(usage).values({key,period:window}).onConflictDoUpdate({target:[usage.key,usage.period],set:{count:sql`${usage.count}+1`},setWhere:lt(usage.count,limit)}).returning()
 return rows.length===1
}
export function clientIp(request:Request){
 const raw=env.VERCEL?request.headers.get('x-vercel-forwarded-for'):env.TRUST_PROXY==='1'?(request.headers.get('cf-connecting-ip')||request.headers.get('x-real-ip')||request.headers.get('x-forwarded-for')):null
 return raw?.split(',')[0]?.trim()||'local'
}
export const ipAllowed=(request:Request,path:string)=>consume(path+sign(clientIp(request)),30,new Date().toISOString().slice(0,16))
export const cap=(owner:string)=>owner==='guest'?Number(env.GUEST_DAILY_AI_LIMIT||50):20
export async function remaining(owner:string){
 const [row]=await db.select().from(usage).where(and(eq(usage.key,owner),eq(usage.period,period())))
 return Math.max(0,cap(owner)-(row?.count||0))
}
