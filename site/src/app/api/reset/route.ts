import {provision} from '@/server/db/workspace'
import {db} from '@/server/db'
import {usage} from '@/server/db/schema'
import {lt} from 'drizzle-orm'
export async function GET(req:Request){
 if(!process.env.CRON_SECRET||req.headers.get('authorization')!=='Bearer '+process.env.CRON_SECRET)return new Response(null,{status:403})
 await provision('guest',true)
 await db.delete(usage).where(lt(usage.period,new Date(Date.now()-86400000).toISOString().slice(0,10)))
 return Response.json({ok:true})
}
