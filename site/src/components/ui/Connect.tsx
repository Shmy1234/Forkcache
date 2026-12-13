'use client'
import {createAuthClient} from 'better-auth/react'
export function Connect({provider}:{provider:string}){return <button onClick={()=>createAuthClient().linkSocial({provider,callbackURL:'/app/settings'})}>Link {provider}</button>}
