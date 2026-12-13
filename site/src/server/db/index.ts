import {drizzle} from 'drizzle-orm/postgres-js'
import {drizzle as neon} from 'drizzle-orm/neon-serverless'
import {neonConfig,Pool} from '@neondatabase/serverless'
import ws from 'ws'
import postgres from 'postgres'
import * as schema from './schema'
const url=process.env.DATABASE_URL!
neonConfig.webSocketConstructor=ws
const local=()=>drizzle(postgres(url,{max:4,idle_timeout:3}),{schema})
export const db=['localhost','127.0.0.1'].includes(new URL(url).hostname)?local():neon(new Pool({connectionString:url}),{schema}) as unknown as ReturnType<typeof local>
