'use client'
import {createAuthClient} from 'better-auth/react'
import {useState} from 'react'
import Link from 'next/link'
import {Demo,Theme} from './Controls'
import {Challenge} from './Challenge'
import {Brand} from '../brand/Brand'
import {Delta} from '../scenery/Delta'
const client=createAuthClient()
export default function Auth({signup,providers,siteKey,run}:{signup:boolean,providers:string[],siteKey:string,run:string}){
 const [error,set]=useState('')
 const to=run?'/app/replays/'+run+'?copy=1':'/app'
 const title=signup?'Create account':'Sign in'
 return <main className="split"><section><div className="bar"><Brand/><Theme/></div><h1>{title}</h1><Demo/>{providers.map(provider=><button key={provider} onClick={()=>client.signIn.social({provider,callbackURL:to})}>Continue with {provider==='google'?'Google':'GitHub'}</button>)}
 <form className="stack" onSubmit={async e=>{e.preventDefault()
 const data=new FormData(e.currentTarget)
 const payload={email:String(data.get('email')),password:String(data.get('password'))}
 try{const result=signup?await client.signUp.email({...payload,name:String(data.get('name'))},{headers:{'x-challenge':String(data.get('cf-turnstile-response')||'')}}):await client.signIn.email(payload)
 if(result.error)set(result.error.message||'Check your details and try again.')
 else location.assign(to)}catch{set('Check your connection and try again.')}
 }}>
 {signup&&<label>Name<input name="name" required autoComplete="name"/></label>}<label>Email<input required type="email" name="email" autoComplete="email"/></label><label>Password<input required type="password" name="password" minLength={8} autoComplete={signup?'new-password':'current-password'}/></label>{signup&&<Challenge siteKey={siteKey}/>}<button>{title}</button>{error&&<p role="alert">{error}</p>}</form><Link href={(signup?'/sign-in':'/sign-up')+(run?'?run='+run:'')}>{signup?'Sign in':'Create account'}</Link></section><aside><Delta still/></aside></main>
}
