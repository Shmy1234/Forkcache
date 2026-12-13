import {Ask} from '@/components/ai/Ask'
import {member} from '@/server/auth'
import {siteKey} from '@/server/auth/protection'
import {grid} from '@/server/runs/queries'
export default async function Page(){return <article><h1>Ask AI</h1><Ask ids={(await grid()).map(r=>r.id)} siteKey={(await member()).id==='guest'?siteKey:''}/></article>}
