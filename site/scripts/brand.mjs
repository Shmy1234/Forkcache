import sharp from 'sharp'
import {readFileSync} from 'node:fs'
const mark=readFileSync('public/brand/delta.svg')
for(const n of [16,32,180,192,512])await sharp(mark).resize(n,n).png().toFile('public/brand/'+n+'.png')
await sharp(Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><rect width="1200" height="630" fill="#0e191d"/><path d="M900 0 Q760 200 930 310 T800 650M900 0Q760 200 930 310L1200 500M930 310 L600 640" stroke="#28796e" stroke-width="50" fill="none"/><text x="90" y="320" fill="#e2f3ee" font-family="Arial" font-size="112">Forkcache</text><text x="96" y="396" font-family="Arial" fill="#5ed7c2" font-size="38">KV-cache replay explorer</text></svg>`)).png().toFile('public/brand/preview.png')
