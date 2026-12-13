import {defineConfig} from '@playwright/test'
export default defineConfig({testDir:'e2e',workers:1,timeout:60000,reporter:'line',use:{baseURL:"http://localhost:3237"},webServer:{command:'npm run start',url:"http://localhost:3237",reuseExistingServer:false,timeout:120000,env:{GUEST_DAILY_AI_LIMIT:'3',OPENAI_API_KEY:''}}})
