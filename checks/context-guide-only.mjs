{const {readFile:readPurpose}=await import('node:fs/promises');const purposeAssert=(await import('node:assert/strict')).default;const text=(await readPurpose(new URL('../site/sop/index.html',import.meta.url),'utf8'))+(await readPurpose(new URL('../site/sop/mobile.html',import.meta.url),'utf8')), changes=JSON.parse(await readPurpose(new URL('./purpose-callout-changes.json',import.meta.url),'utf8'));purposeAssert.equal(changes.length,94);const im=[...text.matchAll(/<img\b[^>]*src="([^"]+)"[^>]*>/g)];for(const change of changes){const chunks=im.map((m,i)=>m[1].endsWith(change.image.split('/').at(-1))?text.slice(m.index+m[0].length,im[i+1]?.index??text.length):'');const labels=chunks.flatMap(c=>[...c.matchAll(/<span class="(?:local-red-action|adjacent-action)[^>]*>([\s\S]*?)<\/span>/g)].map(m=>m[1].replace(/<[^>]+>/g,'').replace(/^\d+\s+/,'').trim()));purposeAssert.ok(labels.includes(change.new),'actual adjacent purpose '+change.image+' '+change.new);}}
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium,webkit,devices} from 'playwright';
import {verifyGuideBrowser} from './guide-browser.mjs';
assert.ok(process.env.SOP_GUIDE_CAPTURE_DIR,'explicit synthetic guide review path');
const mobile=process.env.SOP_MOBILE==='1',site=fileURLToPath(new URL('../site/',import.meta.url));
let browser;
try{browser=await (mobile?webkit:chromium).launch({headless:true});await verifyGuideBrowser(browser,site,mobile,mobile?{...devices['iPhone 13']}:{},39);}
finally{await browser?.close();}
