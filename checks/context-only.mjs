import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {chromium,webkit,devices} from 'playwright';
import {verifyLookupAppendix} from './lookup-appendix.mjs';
const site=fileURLToPath(new URL('../site/',import.meta.url));const mobile=process.env.SOP_MOBILE==='1';
assert.ok(process.env.SOP_CONTEXT_CAPTURE_DIR,'explicit synthetic capture path required');
const files={'/app/':'index.html','/app/index.html':'index.html','/app/index.single.html':'index.single.html','/app/manifest.webmanifest':'manifest.webmanifest','/app/leak-response-icon-v2.png':'leak-response-icon-v2.png'};
const server=createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;if(p==='/seed'){res.end('<!doctype html><title>Synthetic isolated seed</title>');return;}const f=files[p];if(!f){res.writeHead(404);res.end();return;}res.setHeader('content-type',f.endsWith('.png')?'image/png':f.endsWith('.webmanifest')?'application/manifest+json':'text/html; charset=utf-8');res.end(readFileSync(resolve(site,f)));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
try{
 browser=await(mobile?webkit:chromium).launch({headless:true});
 const context=await browser.newContext(mobile?{...devices['iPhone 13']}:{viewport:{width:1100,height:900}});
 const egress=[];await context.route('**/*',async r=>{const u=r.request().url();if(u.startsWith(origin+'/')||u.startsWith('data:')||u.startsWith('blob:'))await r.continue();else{egress.push('blocked');await r.abort();}});
 const p=await context.newPage();p.on('dialog',d=>d.accept());const errors=[];p.on('pageerror',()=>errors.push('pageerror'));
 await p.goto(origin+'/seed');const synthetic={gases:{'TEST-GAS':{detectors:['TEST-DETECTOR'],papers:[],note:'合成測試資料'}},paper2gas:{},detectors:['TEST-DETECTOR'],paperCatalog:[],detectorImages:{}};
 await p.evaluate(v=>localStorage.setItem('gas_leak_response_db_embedded_json_v2',JSON.stringify(v)),synthetic);await p.goto(origin+'/app/');
 await p.locator('#btnSearch').waitFor();await verifyLookupAppendix(p,site,mobile,'leak');
 assert.deepEqual(egress,[]);assert.deepEqual(errors,[]);await context.close();
 console.log('Actual isolated synthetic operation states captured; not a deployment acceptance.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
