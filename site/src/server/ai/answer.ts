import OpenAI from 'openai'
import {explain,type Run} from '../runs/catalog'
export function answer(run:Run,question:string){
 const context=explain(run)
 const fallback='Live answers are offline. Here is the recorded comparison. '+context
 if(!process.env.OPENAI_API_KEY)return new Response(fallback)
 return new Response(new ReadableStream({
 async start(controller){
 const send=(text:string)=>controller.enqueue(new TextEncoder().encode(text))
 try{
 const stream=await new OpenAI({timeout:20000,maxRetries:0}).responses.create({model:process.env.OPENAI_MODEL||'gpt-5.4-nano',store:false,stream:true,max_output_tokens:600,instructions:'Only explain simulated Forkcache eviction, swap and recomputation. Use this evidence only. Never invent victims or instructions. Cite the replay ID. Answer briefly in plain text. '+context+JSON.stringify(run),input:question})
 let sent=false
 for await(const event of stream)if(event.type==='response.output_text.delta'){send(event.delta);sent=true}
 if(!sent)send(fallback)
 }catch{send(fallback)}finally{controller.close()}
 }
 }),{headers:{'Content-Type':'text/plain; charset=utf-8'}})
}
