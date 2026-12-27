import assert from 'node:assert/strict';
import { verifyLookupAppendix } from './lookup-appendix.mjs';
import { verifyGuideBrowser } from './guide-browser.mjs';
import { verifyResponsiveApp } from './responsive-browser.mjs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { chromium, webkit, devices } from 'playwright';
const site=fileURLToPath(new URL('../site/',import.meta.url));
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 const files={'/app/':'index.html','/app/index.html':'index.html','/app/manifest.webmanifest':'manifest.webmanifest','/app/leak-response-icon-v2.png':'leak-response-icon-v2.png'};
 if(path==='/LYWU/gas-leak-response-app/'||path==='/LYWU/gas-detector-app/'){res.setHeader('content-type','text/html');res.end('<!doctype html><title>Synthetic storage seed</title>');return;}
 if(path==='/LYWU/gas-detector-app/sw.js'){res.setHeader('content-type','application/javascript');res.end("self.addEventListener('install',()=>self.skipWaiting());");return;}
 const file=files[path];
 if(!file){res.writeHead(404);res.end();return;}
 res.setHeader('content-type',file.endsWith('.png')?'image/png':file.endsWith('.webmanifest')?'application/manifest+json':'text/html; charset=utf-8');
 try{res.end(readFileSync(resolve(site,file)));}catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
let browser;
const egress=[];
const source=readFileSync(resolve(site,'index.html'),'utf8');
const presetStart=source.indexOf('const PRESET = ')+'const PRESET = '.length;
const presetEnd=source.indexOf('\n};',presetStart)+2;
const preset=JSON.parse(source.slice(presetStart,presetEnd));
const normalized=v=>String(v??'').replace(/\s+/g,' ').trim();
const imageHash=v=>createHash('sha256').update(v).digest('hex');
const originalImages=Object.values(preset.fieldImages.detectors).flat();
const requiredImageHashes=new Set(originalImages.map(imageHash));
async function readDownload(download){const stream=await download.createReadStream();const chunks=[];for await(const chunk of stream)chunks.push(chunk);return Buffer.concat(chunks);}
async function confirmCompletePreset(page){
 const seenPhotos=new Set();let row=0,notes=0;
 for(const [name,rec] of Object.entries(preset.gases)){
  row++;
  await page.locator('#q1').fill(name);
  await page.locator('#btnSearch').click();
  const result=page.locator('#resultGas');
  const actual=normalized(await result.innerText());
  assert.ok(actual.includes('氣體：'+normalized(name))&&!actual.includes('查無資料'),'original query row '+row);
  if(rec.note){assert.ok(actual.includes(normalized(rec.note)),'original note row '+row);notes++;}
  const images=await page.locator('#resultGas img[src^="data:image/"]').evaluateAll(items=>items.map(x=>x.getAttribute('src')));
  for(const item of images)seenPhotos.add(imageHash(item));
  if(images.length)await page.waitForFunction(()=>[...document.querySelectorAll('#resultGas img[src^="data:image/"]')].every(x=>x.complete&&x.naturalWidth>0));
 }
 assert.equal(row,35);assert.equal(notes,26);
 assert.equal(requiredImageHashes.size,6);
 assert.equal([...requiredImageHashes].filter(h=>seenPhotos.has(h)).length,6,'all six approved photos actually displayed');

 const pending=page.waitForEvent('download');await page.locator('#btnExportFull').click();
 const data=JSON.parse((await readDownload(await pending)).toString('utf8'));const db=data.db||data;
 assert.deepEqual(Object.keys(db.gases).sort(),Object.keys(preset.gases).sort());
 assert.equal(Object.keys(db.paper2gas).length,9,'all reverse lookup entries in export');
 for(const name of Object.keys(preset.gases)){
  assert.equal(normalized(db.gases[name].note),normalized(preset.gases[name].note),'export retains each approved note');
 }
}

const capture=process.env.SOP_CAPTURE_DIR;
const android=process.env.SOP_ANDROID==='1';
const ios=process.env.SOP_MOBILE==='1';
assert.ok(!(android&&ios));
const mobile=android||ios;
const device=android?'android':ios?'ios':'desktop';
const mobileOpts=android?{...devices['Pixel 7']}:ios?{...devices['iPhone 13']}:{ };
async function image(page,name){if(capture){mkdirSync(capture,{recursive:true});await page.screenshot({path:resolve(capture,(mobile?'mobile-':'')+name),scale:mobile?'css':'device'});}}
try{
 browser=await (ios?webkit:chromium).launch({headless:true});
 console.log('Browser device',android?'Android Pixel 7 emulated Chromium':ios?'iPhone 13 emulated WebKit':'desktop Chromium',browser.version());
 const context=await browser.newContext({...mobileOpts,...(mobile?{}:{viewport:{width:1100,height:900}}),acceptDownloads:true});
 await context.route('**/*',async route=>{
 const url=route.request().url();
 if(!url.startsWith(base+'/')&&!url.startsWith('file:')&&!url.startsWith('data:')&&!url.startsWith('blob:')){egress.push('blocked');await route.abort();return;}
 await route.continue();
 });
 const page=await context.newPage();
 page.on('dialog',d=>d.accept());
 const browserErrors=[];page.on('pageerror',()=>browserErrors.push('pageerror'));
 await page.goto(base+'/LYWU/gas-detector-app/');
 await page.evaluate(async()=>{
  await navigator.serviceWorker.register('/LYWU/gas-detector-app/sw.js');
  const cache=await caches.open('gas-detector-offline-v1');await cache.put('/LYWU/gas-detector-app/',new Response('synthetic'));
  localStorage.setItem('foreign-app-marker','untouched');
  localStorage.setItem('gas_leak_response_page_zoom','115');
 });
 await page.goto(base+'/app/');
 await page.locator('#btnSearch').waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('gas_leak_response_db_embedded_json_v2')),null,'fresh in-memory preset must not overwrite persistent data');
 assert.equal(await page.evaluate(()=>localStorage.getItem('gas_leak_response_page_zoom')),'115');
 const other=await page.evaluate(async()=>({
  marker:localStorage.getItem('foreign-app-marker'),
  registration:!!(await navigator.serviceWorker.getRegistration('/LYWU/gas-detector-app/')),
  cache:(await caches.keys()).includes('gas-detector-offline-v1')
 }));
 assert.deepEqual(other,{marker:'untouched',registration:true,cache:true});
 assert.equal(await page.locator('#btnPreset').isEnabled(),true);
 await image(page,'01-source-empty.png');
 await confirmCompletePreset(page);
 assert.equal(await page.evaluate(()=>localStorage.getItem('gas_leak_response_db_embedded_json_v2')),null,'fresh query/export must not persist preset');
 const fixture={gases:{'TEST-GAS':{detectors:['TEST-DETECTOR'],papers:[],note:'合成介面資料'}},paper2gas:{},detectors:['TEST-DETECTOR'],paperCatalog:[],detectorImages:{}};
 await page.goto(base+'/LYWU/gas-leak-response-app/');
 await page.evaluate(v=>localStorage.setItem('gas_leak_response_db_embedded_json_v2',JSON.stringify(v)),fixture);
 await page.goto(base+'/app/');
 await page.locator('#q1').fill('TEST-GAS');
 await page.locator('#btnSearch').click();
 await page.locator('#resultGas').getByText('TEST-GAS',{exact:false}).first().waitFor();
 assert.ok((await page.locator('#resultGas').innerText()).includes('TEST-DETECTOR'));
 if(mobile)await page.locator('#resultGas').scrollIntoViewIfNeeded();
 await image(page,'02-synthetic-query.png');
 // Actual JSON import, indexed storage and reload. Same synthetic record only.
 const imported=page.waitForEvent('dialog');
 await page.locator('#fileIn').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
 assert.match((await imported).message(),/^已匯入並覆蓋$/);
 await page.locator('#q1').fill('TEST-GAS');
 await page.locator('#btnSearch').click();
 await page.locator('#btnToggleOverview').click();
 await page.locator('#tableWrap').getByText('TEST-GAS',{exact:false}).first().waitFor();
 if(mobile){await page.locator('#btnExportFull').scrollIntoViewIfNeeded();await image(page,'03a-management-actions.png');await page.locator('#tableWrap').scrollIntoViewIfNeeded();}
 await image(page,'03-synthetic-overview.png');
 await page.reload();await page.locator('#q1').fill('TEST-GAS');await page.locator('#btnSearch').click();
 assert.ok((await page.locator('#resultGas').innerText()).includes('TEST-DETECTOR'));
 const downloaded=page.waitForEvent('download');await page.locator('#btnExportFull').click();const d=await downloaded;
 assert.match(d.suggestedFilename(),/\.json$/);
 // An explicit confirmed restore is the only default-preset write path.
 await verifyLookupAppendix(page,site,mobile,'leak');
 if(mobile)await verifyResponsiveApp(page,'leak',device);
 const restored=page.waitForEvent('dialog',d=>d.type()==='alert');
 await page.locator('#btnPreset').click();assert.match((await restored).message(),/^已還原預設$/);
 await page.reload();
 const first=Object.keys(preset.gases)[0];await page.locator('#q1').fill(first);await page.locator('#btnSearch').click();
 assert.ok(normalized(await page.locator('#resultGas').innerText()).includes('氣體：'+normalized(first)));

 assert.deepEqual(egress,[],'unexpected external request');
 assert.deepEqual(browserErrors,[],'uncaught UI script error');
 await context.close();
 const offline=await browser.newContext({...mobileOpts,...(mobile?{}:{viewport:{width:900,height:780}}),offline:!ios});
 // WebKit 26 headless cannot navigate a local file while Playwright offline emulation is enabled.
 // Keep ALL network schemes denied from the start; then emulate offline after actual local-file load.
 const offlineEgress=[];
 if(ios)await offline.route('**/*',async route=>{const u=route.request().url();if(u.startsWith('file:')||u.startsWith('blob:')||u.startsWith('data:'))await route.continue();else{offlineEgress.push('blocked');await route.abort();}});
 const offlinePage=await offline.newPage();
 await offlinePage.goto(pathToFileURL(resolve(site,'index.html')).href);
 if(ios)await offline.setOffline(true);
 await offlinePage.locator('#btnSearch').waitFor({state:'visible'});
 const offlineName=Object.keys(preset.gases)[0];
 await offlinePage.locator('#q1').fill(offlineName);await offlinePage.locator('#btnSearch').click();
 assert.ok(normalized(await offlinePage.locator('#resultGas').innerText()).includes('氣體：'+normalized(offlineName)),'single file retains preset offline');

 assert.deepEqual(offlineEgress,[],'local single-file made an external request');
 await offline.close();
 await verifyGuideBrowser(browser,site,mobile,mobileOpts,39);
 console.log('Actual 35 public query rows / 26 notes / 6 displayed photos / 9 export mappings, retained storage, explicit restore, synthetic import and offline browser PASS');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
