import {expect,it} from 'vitest'
import {catalog,explain} from '../src/server/runs/catalog'
it('pairs the same budgets for every seed',()=>{
 const budgets=[1536,2048,3072,16384]
 for(const seed of [42,73,1234])expect(catalog.filter(r=>r.seed===seed).map(r=>r.budget)).toEqual(budgets)
 expect(catalog).toHaveLength(12)
})
it('preserves paired differences and accounts for every eviction',()=>{
 for(const row of catalog){
 expect(row.saved).toBe(row.lru.tokens-row.lifecycle.tokens)
 for(const policy of [row.lru,row.lifecycle]){
 expect(policy.evictions).toEqual(policy.drops+policy.swaps)
 expect(policy.peak).toBeLessThanOrEqual(row.budget)
 }
 expect(explain(row)).toContain(row.id)
 }
})
it('distinguishes pressure from a roomy cache',()=>{
 expect(explain(catalog.find(r=>r.id==='1234-16384')!)).toContain('fit')
 expect(explain(catalog.find(r=>r.id==='1234-1536')!)).toContain('swap')
})
