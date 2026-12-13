import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
const root=resolve('..')
const folder=mkdtempSync(join(tmpdir(),'forkcache-'))
const simulator=resolve(root,process.platform==='win32'?'build/Release/forkcache_sim.exe':'build/forkcache_sim')
const cli=(...args)=>execFileSync('python',['-m','forkcache',...args],{cwd:root,env:{...process.env,PYTHONPATH:'src'},encoding:'utf8',maxBuffer:64*1024*1024})
mkdirSync('data/runs',{recursive:true})
try{
for(const seed of [1234,42,73]){
 const trace=seed===1234?'examples/seed-1234.trace':join(folder,'sample.trace')
 if(seed!==1234)cli('generate','--seed',String(seed),'--agents','8','--out',trace)
 for(const budget of [1536,2048,3072,16384]){
 const config=join(folder,'replay.conf')
 writeFileSync(config,readFileSync(join(root,'configs/demo-pressure.conf'),'utf8').replace('kv_budget_mib=1536','kv_budget_mib='+budget))
 const {lru,lifecycle,saved_tokens:saved}=JSON.parse(cli('replay','--simulator',simulator,'--trace',trace,'--config',config,'--json'))
 const id=seed+'-'+budget
 const summarize=({evictions,drops,swaps,recomputed_tokens,peak_resident_blocks,block_bytes,memory})=>({evictions,drops,swaps,tokens:recomputed_tokens,peak:peak_resident_blocks*block_bytes/1048576,firstDrop:memory.find(p=>p.dropped_blocks>0)?.time_us??null})
 const run={id,seed,budget,saved,lru:summarize(lru),lifecycle:summarize(lifecycle)}
 console.log(id,saved)
 writeFileSync('data/runs/'+id+'.json',JSON.stringify(run,null,2)+'\n')
 }
}
}finally{rmSync(folder,{recursive:true})}
