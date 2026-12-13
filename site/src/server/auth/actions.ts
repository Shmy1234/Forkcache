'use server'
import {cookies,headers} from 'next/headers'
import {redirect} from 'next/navigation'
import {auth} from '.'
import {sign} from './protection'
export async function guest(data:FormData){
 const expiry=String(Date.now()+86400000)
 ;(await cookies()).set('delta',expiry+'.'+sign('guest:'+expiry),{httpOnly:true,sameSite:'lax',secure:process.env.BETTER_AUTH_URL?.startsWith('https')??process.env.NODE_ENV==='production',maxAge:86400,path:'/'})
 const run=String(data.get('run'))
 redirect(/^\d+-\d+$/.test(run)?'/app/replays/'+run:'/app')
}
export async function logout(){
 const jar=await cookies()
 jar.delete('delta')
 await auth.api.signOut({headers:await headers()})
 for(const c of jar.getAll())if(c.name.includes('better-auth'))jar.delete(c.name)
 redirect('/')
}
