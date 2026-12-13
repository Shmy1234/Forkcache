import {member} from '@/server/auth'
import {remaining,siteKey} from '@/server/auth/protection'
import {grid} from '@/server/runs/queries'
import Shell from '@/components/shell/Shell'
export default async function Layout({children}:{children:React.ReactNode}){
 const user=await member()
 return <Shell ids={(await grid()).map(r=>r.id)} siteKey={user.id==='guest'?siteKey:''} left={await remaining(user.id)} name={user.name}>{children}</Shell>
}
