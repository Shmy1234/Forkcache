import 'dotenv/config'
import {db} from '../src/server/db'
import {runs} from '../src/server/db/schema'
import {catalog} from '../src/server/runs/catalog'
import {provision} from '../src/server/db/workspace'
async function seed(){
 for(const data of catalog)await db.insert(runs).values({id:data.id,data}).onConflictDoUpdate({target:runs.id,set:{data}})
 await provision('guest',true)
}
seed().then(()=>process.exit(0)).catch(e=>{console.error(e.message);process.exit(1)})
