import {betterAuth} from 'better-auth'
import {drizzleAdapter} from 'better-auth/adapters/drizzle'
import {headers,cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {cache} from 'react'
import {db} from '../db'
import * as schema from '../db/schema'
import {provision} from '../db/workspace'
import {createAuthMiddleware,APIError} from 'better-auth/api'
import {sign,ipAllowed,verified} from './protection'
const env=process.env
export const providers={
 ...(env.GITHUB_CLIENT_ID&&env.GITHUB_CLIENT_SECRET?{github:{clientId:env.GITHUB_CLIENT_ID,clientSecret:env.GITHUB_CLIENT_SECRET}}:{}),
 ...(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET?{google:{clientId:env.GOOGLE_CLIENT_ID,clientSecret:env.GOOGLE_CLIENT_SECRET}}:{})
}
export const auth=betterAuth({database:drizzleAdapter(db,{provider:'pg',schema}),socialProviders:providers,emailAndPassword:{enabled:true},hooks:{before:createAuthMiddleware(async ctx=>{
 if(ctx.path!=='/sign-up/email'&&ctx.path!=='/sign-in/email')return
 if(ctx.request&&!await ipAllowed(ctx.request,ctx.path))throw new APIError('TOO_MANY_REQUESTS',{message:'Please try again in a minute.'})
 if(ctx.path==='/sign-up/email'&&!await verified(ctx.headers?.get('x-challenge')||''))throw new APIError('FORBIDDEN',{message:'Repeat the verification and try again.'})
})},databaseHooks:{user:{create:{after:async u=>{await provision(u.id)}}}},...(env.RESEND_API_KEY?{emailVerification:{sendOnSignUp:true,sendVerificationEmail:async({user,url})=>{await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:'Forkcache <onboarding@resend.dev>',to:user.email,subject:'Verify your Forkcache email',text:'Verify your email at '+url})})}}}:{})})
export const viewer=cache(async()=>{
 const session=await auth.api.getSession({headers:await headers()})
 if(session)return session.user
 const token=(await cookies()).get('delta')?.value
 const expiry=token?.split('.')[0]
 if(expiry&&Number(expiry)>Date.now()&&token===expiry+'.'+sign('guest:'+expiry))return {id:'guest',name:'Guest',email:''}
 return null
})
export const member=cache(async()=>await viewer()||redirect('/sign-in'))
