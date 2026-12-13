'use server'
import {and,eq,sql} from 'drizzle-orm'
import {redirect} from 'next/navigation'
import {revalidatePath} from 'next/cache'
import {db} from '../db'
import {folders,items,workspaces} from '../db/schema'
import {member} from '../auth'
import {grid} from './queries'
async function owner(){
 const u=await member()
 if(u.id==='guest')throw Error('Sign in to edit')
 return u.id
}
export async function save(run:string){
 const id=await owner()
 const r=(await grid()).find(r=>r.id===run)
 if(!r)throw Error('Unknown replay')
 await db.insert(items).values({id:crypto.randomUUID(),owner:id,run,name:'Trace '+r.seed+' · '+r.budget+' MiB'})
 revalidatePath('/app','layout')
 redirect('/app/library')
}
export async function change(action:'folder'|'move'|'rename'|'star',id:string,value:string){
 const uid=await owner()
 const name=value.trim().slice(0,90)
 await db.transaction(async tx=>{
 await tx.select().from(workspaces).where(eq(workspaces.id,uid)).for('update')
 const dirs=await tx.select().from(folders).where(eq(folders.owner,uid))
 const check=(target:string)=>{
 let current=target
 while(current){
 const d=dirs.find(f=>f.id===current)
 if(!d||action==='move'&&current===id)throw Error('Invalid destination')
 current=d.parent||''
 }
 }
 if(action==='folder'&&name){
 check(id)
 await tx.insert(folders).values({owner:uid,parent:id||null,name,id:crypto.randomUUID()})
 return
 }
 const table=dirs.some(f=>f.id===id)?folders:items
 if(action==='move')check(value)
 const patch=action==='move'?{parent:value||null}:action==='star'?{starred:sql`not ${table.starred}`}:action==='rename'&&name?{name}:null
 if(!patch)throw Error('Choose a name')
 await tx.update(table).set({...patch,updatedAt:new Date()}).where(and(eq(table.owner,uid),eq(table.id,id)))
 })
 revalidatePath('/app','layout')
}
