import lighthouse from 'lighthouse'
import {launch} from 'chrome-launcher'
import {chromium} from '@playwright/test'
const chrome=await launch({chromePath:chromium.executablePath(),chromeFlags:['--headless=new']})
const {lhr}=await lighthouse("http://localhost:3237/",{port:chrome.port,onlyCategories:['performance','accessibility'],logLevel:'error'})
await chrome.kill()
const scores=Object.fromEntries(Object.entries(lhr.categories).map(([k,v])=>[k,Math.round(v.score*100)]))
console.log(JSON.stringify(scores))
if(Object.values(scores).some(s=>s<90))process.exit(1)
