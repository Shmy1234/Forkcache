import {viewer} from '@/server/auth'
import {cap,consume,verified,ipAllowed} from '@/server/auth/protection'
import {answer} from '@/server/ai/answer'
import {grid} from '@/server/runs/queries'
export async function POST(req:Request){
 const user=await viewer()
 if(!user||new URL(req.headers.get('origin')||"http://invalid").host!==req.headers.get('host'))return new Response('Sign in to ask.',{status:403})
 if(!await ipAllowed(req,'ask'))return new Response('Please try again in a minute.',{status:429})
 const data=await req.json().catch(()=>null)
 const run=(await grid()).find(r=>r.id===data?.run)
 if(!run||typeof data.question!=='string'||!data.question.trim()||data.question.length>600)return new Response('Choose a replay and enter a short question.',{status:400})
 if(user.id==='guest'&&!await verified(data.token||''))return new Response('Repeat the verification and try again.',{status:403})
 if(!await consume(user.id,cap(user.id)))return new Response('Daily limit reached. Open the replay below or try again after midnight UTC.',{status:429})
 return answer(run,data.question)
}
