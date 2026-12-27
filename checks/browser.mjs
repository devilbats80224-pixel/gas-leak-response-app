import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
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
const capture=process.env.SOP_CAPTURE_DIR;
async function image(page,name){if(capture){mkdirSync(capture,{recursive:true});await page.screenshot({path:resolve(capture,name)});}}
try{
 browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:1100,height:900},acceptDownloads:true});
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
 assert.equal(await page.evaluate(()=>localStorage.getItem('gas_leak_response_db_embedded_json_v2')),null,'fresh blank route must not persist a database');
 assert.equal(await page.evaluate(()=>localStorage.getItem('gas_leak_response_page_zoom')),'115');
 const other=await page.evaluate(async()=>({
  marker:localStorage.getItem('foreign-app-marker'),
  registration:!!(await navigator.serviceWorker.getRegistration('/LYWU/gas-detector-app/')),
  cache:(await caches.keys()).includes('gas-detector-offline-v1')
 }));
 assert.deepEqual(other,{marker:'untouched',registration:true,cache:true});
 assert.equal(await page.locator('#btnPreset').isDisabled(),true);
 await image(page,'01-source-empty.png');
 const fixture={gases:{'TEST-GAS':{detectors:['TEST-DETECTOR'],papers:[],note:'合成介面資料'}},paper2gas:{},detectors:['TEST-DETECTOR'],paperCatalog:[],detectorImages:{}};
 await page.goto(base+'/LYWU/gas-leak-response-app/');
 await page.evaluate(v=>localStorage.setItem('gas_leak_response_db_embedded_json_v2',JSON.stringify(v)),fixture);
 await page.goto(base+'/app/');
 await page.locator('#q1').fill('TEST-GAS');
 await page.locator('#btnSearch').click();
 await page.locator('#resultGas').getByText('TEST-GAS',{exact:false}).first().waitFor();
 assert.ok((await page.locator('#resultGas').innerText()).includes('TEST-DETECTOR'));
 await image(page,'02-synthetic-query.png');
 // Actual JSON import, indexed storage and reload. Same synthetic record only.
 const imported=page.waitForEvent('dialog');
 await page.locator('#fileIn').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
 assert.match((await imported).message(),/^已匯入並覆蓋$/);
 await page.locator('#q1').fill('TEST-GAS');
 await page.locator('#btnSearch').click();
 await page.locator('#btnToggleOverview').click();
 await page.locator('#tableWrap').getByText('TEST-GAS',{exact:false}).first().waitFor();
 await image(page,'03-synthetic-overview.png');
 await page.reload();await page.locator('#q1').fill('TEST-GAS');await page.locator('#btnSearch').click();
 assert.ok((await page.locator('#resultGas').innerText()).includes('TEST-DETECTOR'));
 const downloaded=page.waitForEvent('download');await page.locator('#btnExportFull').click();const d=await downloaded;
 assert.match(d.suggestedFilename(),/\.json$/);
 assert.deepEqual(egress,[],'unexpected external request');
 assert.deepEqual(browserErrors,[],'uncaught UI script error');
 await context.close();
 const offline=await browser.newContext({offline:true,viewport:{width:900,height:780}});
 const offlinePage=await offline.newPage();
 await offlinePage.goto(pathToFileURL(resolve(site,'index.html')).href);
 await offlinePage.locator('#btnSearch').waitFor({state:'visible'});
 await offline.close();
 console.log('Actual isolated browser hosted and single-file synthetic regression PASS');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
