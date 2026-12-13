import {cache} from 'react'
import {eq,desc} from 'drizzle-orm'
import {member} from '../auth'
import {db} from '../db'
import {folders,items,runs} from '../db/schema'
export const grid=cache(async()=> (await db.select().from(runs)).map(r=>r.data).sort((a,b)=>b.seed-a.seed||a.budget-b.budget))
export const library=cache(async()=>{
 const {id}=await member()
 const [dirs,files]=await Promise.all([db.select().from(folders).where(eq(folders.owner,id)),db.select().from(items).where(eq(items.owner,id)).orderBy(desc(items.updatedAt))])
 return [...files,...dirs.map(d=>({...d,run:''}))]
})
export type Entry=Awaited<ReturnType<typeof library>>[number]
