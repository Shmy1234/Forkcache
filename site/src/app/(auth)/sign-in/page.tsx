import Auth from '@/components/ui/Auth'
import {providers} from '@/server/auth'
import {siteKey} from '@/server/auth/protection'
export default async function Page({searchParams}:{searchParams:Promise<{run?:string}>}){
 const {run}=await searchParams
 return <Auth signup={false} providers={Object.keys(providers)} siteKey={siteKey} run={run&&/^\d+-\d+$/.test(run)?run:''}/>
}
