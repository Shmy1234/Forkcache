import {test,expect,type Page} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
async function clean(page:Page){
 const {violations}=await new AxeBuilder({page}).analyze()
 expect(violations.filter(v=>v.impact==='serious'||v.impact==='critical').map(v=>v.id)).toEqual([])
}
async function demo(page:Page){
 await page.goto('/')
 await page.getByRole('button',{name:'Try the demo'}).first().click()
 await page.waitForURL('**/app')
}
test('home shows the hero and recorded cases',async({page})=>{
 await page.goto('/')
 await expect(page.getByRole('heading',{level:1})).toContainText('What stays')
 await expect(page.getByText('57,104 fewer tokens')).toBeVisible()
 await page.getByRole('button',{name:'Next replay'}).click()
 await expect(page.getByRole('heading',{name:'Branches under pressure'})).toBeVisible()
 await clean(page)
 for(const path of ['/download','/privacy','/terms','/ai','/sign-in']){await page.goto(path);await clean(page)}
})
test('guest demo is read-only and reaches every feature page',async({page})=>{
 await demo(page)
 await expect(page.getByRole('heading',{name:'Dashboard'})).toBeVisible()
 const pages:[string,string][]=[['/app/library','Library'],['/app/replays','Replays'],['/app/replays/1234-1536','Trace 1234 · 1536 MiB'],['/app/trace-compare','Trace compare'],['/app/trace-compare/42-2048','Trace 42'],['/app/budgets','Budgets'],['/app/budgets/42-2048','2048 MiB'],['/app/install-and-cli','Install and CLI'],['/app/ask','Ask AI'],['/app/settings','Settings']]
 for(const [path,title] of pages){
 await page.goto(path)
 await expect(page.getByRole('heading',{level:1})).toHaveText(title)
 await clean(page)
 }
 await page.goto('/app/library')
 await expect(page.getByText('Read-only demo')).toBeVisible()
 await page.goto('/app/replays/1234-1536')
 await expect(page.getByRole('link',{name:'Duplicate to my workspace'})).toHaveAttribute('href','/sign-up?run=1234-1536')
 await page.keyboard.press('Control+k')
 await page.getByLabel('Search pages').fill('budg')
 await page.getByRole('dialog').getByRole('link',{name:'Budgets'}).click()
 await expect(page).toHaveURL(/\/app\/budgets$/)
})
test('the guest AI falls back offline and stops at the daily cap',async({page})=>{
 await demo(page)
 const ask=()=>page.evaluate(async()=>{const r=await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({run:'1234-1536',question:'Why swap?'})});return {status:r.status,text:await r.text()}})
 const first=await ask()
 if(first.status===200)expect(first.text).toContain('1234-1536')
 let last=first
 for(let i=0;i<4&&last.status===200;i++)last=await ask()
 expect(last.status).toBe(429)
 expect(last.text).toContain('Daily limit')
})
test('sign-up saves a replay into a nested folder',async({page})=>{
 await page.goto('/sign-up?run=42-2048')
 await page.getByLabel('Name').fill('Test Builder')
 await page.getByLabel('Email').fill('t'+Date.now()+'@example.com')
 await page.getByLabel('Password').fill('correct-horse-9')
 await page.getByRole('button',{name:'Create account'}).click()
 await page.waitForURL('**/app/replays/42-2048**')
 await page.getByRole('button',{name:'Save to library'}).click()
 await page.waitForURL('**/app/library')
 await expect(page.getByRole('link',{name:'Trace 42 · 2048 MiB'})).toBeVisible()
 await page.getByLabel('Folder name').fill('Pressure')
 await page.getByRole('button',{name:'New folder'}).click()
 await expect(page.getByRole('link',{name:'Pressure'})).toBeVisible()
 await page.getByText('Edit').first().click()
 await page.getByLabel('Move to').first().selectOption({label:'Pressure'})
 await page.getByRole('link',{name:'Pressure'}).click()
 await expect(page.getByRole('link',{name:'Trace 42 · 2048 MiB'})).toBeVisible()
 await page.getByRole('button',{name:'Star Trace 42 · 2048 MiB'}).click()
 await page.reload()
 await expect(page.getByRole('link',{name:'Trace 42 · 2048 MiB'})).toBeVisible()
 await page.goto('/app')
 await expect(page.getByText('200,768')).toBeVisible()
})
test('screenshots in both themes',async({browser})=>{
 for(const [device,viewport] of [['desktop',{width:1440,height:900}],['phone',{width:390,height:844}]] as const)for(const theme of ['light','dark']){
 const context=await browser.newContext({viewport,colorScheme:theme as 'light'|'dark'})
 const page=await context.newPage()
 await page.goto('/')
 await page.screenshot({path:`docs/screenshots/home-${theme}-${device}.png`})
 await page.getByRole('button',{name:'Try the demo'}).first().click()
 await page.waitForURL('**/app')
 await page.goto('/app/trace-compare/42-2048')
 await page.screenshot({path:`docs/screenshots/trace-compare-${theme}-${device}.png`})
 await context.close()
 }
})
