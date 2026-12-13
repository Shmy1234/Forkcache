import {eq,sql} from 'drizzle-orm'
import {db} from '.'
import {items,folders,workspaces,runs} from './schema'
export async function provision(owner:string,reset=false){
 await db.transaction(async tx=>{
 const created=await tx.insert(workspaces).values({id:owner}).onConflictDoNothing().returning()
 if(!created.length&&!reset)return
 if(reset){
 await tx.update(workspaces).set({updatedAt:new Date()}).where(eq(workspaces.id,owner))
 await tx.delete(items).where(eq(items.owner,owner))
 await tx.delete(folders).where(eq(folders.owner,owner))
 }
 const parent=crypto.randomUUID()
 await tx.insert(folders).values({owner,id:parent,name:'Getting started'})
 const rows=await tx.select().from(runs).orderBy(sql`data->>'seed' desc, (data->>'budget')::int`)
 const samples=owner==='guest'?rows:rows.filter(r=>r.data.budget===1536)
 if(samples.length)await tx.insert(items).values(samples.map(({data:r})=>({owner,id:crypto.randomUUID(),parent,run:r.id,name:'Trace '+r.seed+' · '+r.budget+' MiB'})))
 })
}
