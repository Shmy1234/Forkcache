import Library from '@/components/library/Library'
import {library} from '@/server/runs/queries'
import {member} from '@/server/auth'
export default async function Page(){return <Library rows={await library()} guest={(await member()).id==='guest'}/>}
