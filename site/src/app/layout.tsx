import localFont from 'next/font/local'
import '@/theme/tokens.css'
const display=localFont({src:'../../node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2',variable:'--display'})
const body=localFont({src:'../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',variable:'--body'})
const mono=localFont({src:'../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2',variable:'--mono',preload:false})
export const metadata={title:'Forkcache · KV-cache replay explorer',description:'Compare lifecycle eviction and LRU on branching agent traces.',manifest:'/manifest.webmanifest',icons:{apple:'/brand/180.png',icon:['/brand/16.png','/brand/32.png']},openGraph:{images:['/brand/preview.png']},metadataBase:new URL(process.env.BETTER_AUTH_URL||'http://localhost:3237')}
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning className={[display,body,mono].map(f=>f.variable).join(' ')}><body><script dangerouslySetInnerHTML={{__html:`try{document.documentElement.dataset.theme=localStorage.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{};if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js')`}}/>{children}</body></html>}
