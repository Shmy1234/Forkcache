import Library from '@/components/library/Library'
import {library} from '@/server/runs/queries'
import {member} from '@/server/auth'
import {notFound} from 'next/navigation'
export default async function Page({params}:{params:Promise<{folderId:string}>}){
 const rows=await library(),{folderId}=await params
 if(!rows.some(r=>!r.run&&r.id===folderId))notFound()
 return <Library key={folderId} folder={folderId} rows={rows} guest={(await member()).id==='guest'}/>
}
