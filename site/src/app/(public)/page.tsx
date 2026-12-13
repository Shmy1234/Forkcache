import {Highlight} from '@/components/library/Highlight'
import {catalog} from '@/server/runs/catalog'
import {Demo} from '@/components/ui/Controls'
import {Delta} from '@/components/scenery/Delta'
import Carousel from '@/components/ui/Carousel'
export default function Home(){return <><section className="hero"><Delta/><div className="wrap"><div className="eyebrow">KV-cache replay explorer</div><h1>What stays<br/>in memory?</h1><p>Replay a branching agent trace. See how many tokens lifecycle eviction and LRU recompute as memory gets tight.</p><Demo/></div></section><div className="wrap"><Highlight rows={catalog}/></div><Carousel cases={['1234-1536','42-2048','1234-16384'].map(id=>catalog.find(r=>r.id===id)!)}/></>}
