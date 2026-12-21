import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {APP_SHARE_URL,shareApp} from '../public/share-app.js'

test('System sharing receives only the canonical public URL and title',async()=>{
 const payloads=[]
 const browser={share(payload){assert.equal(this,browser);payloads.push(payload)}}
 assert.equal(await shareApp(browser),'shared')
 assert.deepEqual(payloads,[{title:'fort.schritt',url:'https://fortschritt.endruuu.chatgpt.site/'}])
 assert.equal(new URL(APP_SHARE_URL).hash,'')
 assert.equal(new URL(APP_SHARE_URL).search,'')
})
test('Unsupported sharing and browser errors fall back, but cancellation does not',async()=>{
 assert.equal(await shareApp({}),'fallback')
 assert.equal(await shareApp({share(){throw new DOMException('Unavailable','NotAllowedError')}}),'fallback')
 assert.equal(await shareApp({share(){throw new DOMException('Cancelled','AbortError')}}),'cancelled')
})
test('The header action and copy fallback use the app link, separate from private links',()=>{
 const source=readFileSync(new URL('../public/main.js',import.meta.url),'utf8')
 const worker=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8')
 assert.match(source,/ico\('share-app','share-2','App teilen'\)/)
 assert.match(source,/case 'copy-app-link':[\s\S]*?clipboard\.writeText\(APP_SHARE_URL\)/)
 assert.match(worker,/'\/share-app\.js'/)
})
