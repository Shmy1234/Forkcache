import {auth} from '@/server/auth'
import {ipAllowed,verified} from '@/server/auth/protection'
import {toNextJsHandler} from 'better-auth/next-js'
const handler=toNextJsHandler(auth)
export const GET=handler.GET
export async function POST(req:Request){
 const path=new URL(req.url).pathname
 if(/sign-(in|up)/.test(path)&&!await ipAllowed(req,'auth'))return Response.json({message:'Try again in a minute.'},{status:429})
 if(path.includes('sign-up')&&!await verified(req.headers.get('x-challenge')||''))return Response.json({message:'Please repeat the verification.'},{status:403})
 return handler.POST(req)
}
