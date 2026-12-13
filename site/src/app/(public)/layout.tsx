import {Brand} from '@/components/brand/Brand'
import {Theme} from '@/components/ui/Controls'
import Link from 'next/link'
export default function Public({children}:{children:React.ReactNode}){return <><header className="wrap bar"><Brand/><nav><Theme/><Link href="/sign-in">Sign in</Link></nav></header><main>{children}</main><footer className="wrap bar"><Brand/><nav>{['download','privacy','terms','ai'].map((p,i)=><Link key={p} href={'/'+p}>{['Install and CLI','Privacy','Terms','AI'][i]}</Link>)}</nav></footer></>}
