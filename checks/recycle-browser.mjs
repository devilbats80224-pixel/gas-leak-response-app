
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium,webkit,devices} from 'playwright';
const site=fileURLToPath(new URL('../site/',import.meta.url));
const app='index.html';
const bytes=readFileSync(resolve(site,app));
const server=createServer((req,res)=>{
 if(req.url!== '/' && req.url!=='/'+app){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type','text/html;charset=utf-8');res.end(bytes);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/'+app;
const mobile=process.env.SOP_MOBILE==='1',android=process.env.SOP_ANDROID==='1';
let browser;try{
 browser=await (process.env.LOCAL_CHROME?chromium:mobile?webkit:chromium).launch(process.env.LOCAL_CHROME?{channel:"chrome"}:{});
 const context=await browser.newContext(android?{...devices['Pixel 7']}:mobile?{...devices['iPhone 13']}:{viewport:{width:1100,height:900}});
 await context.route('**/*',route=>route.request().url().startsWith(url.split('/'+app)[0])||route.request().url().startsWith('data:')||route.request().url().startsWith('blob:')?route.continue():route.abort());
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let refuseOldBackup=false,cancelPurge=false,oldPrompt=0;
 page.on('dialog',async d=>{
   if(d.message().includes('此備份與目前回收紀錄不同')){oldPrompt++;if(refuseOldBackup){await d.dismiss();return;}}
   if(d.message().includes('確定永久刪除')&&cancelPurge){await d.dismiss();return;}
   await d.accept();
 });
 await page.goto(url);
 const fixture={gases:{'LOCAL-RECORD-01':{note:'自行新增的測試備註'},'KEEP-RECORD-02':{note:'保留的測試備註'}},fieldDefs:{owned:{id:'owned',label:'自訂資料',builtin:false,multi:false}},fieldOrder:['gas','note','owned']};
 async function loadFixture(name='fixture.json'){
  await page.locator('#fileIn').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
 }
 await loadFixture();
 await page.waitForFunction(async()=>Boolean(unwrapStoredDB(await getDBFromIndexedDB())?.gases?.['LOCAL-RECORD-01']));
 await page.locator('#btnFieldDelete').click();
 await page.locator('select[data-delete-field="gas"]').selectOption('LOCAL-RECORD-01');
 await page.locator('button[data-delete-field="gas"]').click();
 await page.waitForFunction(async()=>{const saved=unwrapStoredDB(await getDBFromIndexedDB());return saved?.recycleEntries?.length===1&&!saved.gases['LOCAL-RECORD-01'];});
 await page.reload();
 await page.waitForFunction(()=>DB.recycleEntries?.length===1&&!DB.gases['LOCAL-RECORD-01']);
 await page.locator('#btnFieldDelete').click();await page.locator('#recyclePanel summary').click();
 const list=page.locator('#recycleList');
 await list.locator('[data-recycle-action="restore"]').waitFor();
 const capture=process.env.RECYCLE_CAPTURE_DIR;
 if(capture){
  mkdirSync(capture,{recursive:true});
  await list.scrollIntoViewIfNeeded();
  const device=mobile?'mobile':'desktop', filename='recycle-'+device+'.png';
  const rects={restore:await list.locator('[data-recycle-action="restore"]').boundingBox(),purge:await list.locator('[data-recycle-action="purge"]').boundingBox()};
  const png=await page.screenshot({path:resolve(capture,filename),scale:'css'});
  const viewport=page.viewportSize();
  for(const r of Object.values(rects)) assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=viewport.width+1&&r.y+r.height<=viewport.height+1);
  writeFileSync(resolve(capture,'recycle-'+device+'.json'),JSON.stringify({filename,device,viewport,rects,sha256:createHash('sha256').update(png).digest('hex'),appHash:createHash('sha256').update(bytes).digest('hex')},null,2));
 }
 await list.locator('[data-recycle-action="restore"]').click();
 await page.waitForFunction(async()=>{const saved=unwrapStoredDB(await getDBFromIndexedDB());return saved?.gases?.['LOCAL-RECORD-01']?.note==='自行新增的測試備註'&&saved.recycleEntries.length===0;});
 assert.equal(await page.evaluate(()=>DB.gases['KEEP-RECORD-02'].note),'保留的測試備註');
 await page.locator('select[data-delete-field="gas"]').selectOption('LOCAL-RECORD-01');await page.locator('button[data-delete-field="gas"]').click();
 await page.waitForFunction(async()=>unwrapStoredDB(await getDBFromIndexedDB())?.recycleEntries?.length===1);
 if(await page.locator('#recyclePanel').getAttribute('open')===null)await page.locator('#recyclePanel summary').click();
 await list.locator('[data-recycle-action="purge"]').waitFor();

 cancelPurge=true;await list.locator('[data-recycle-action="purge"]').click();assert.equal(await page.evaluate(()=>DB.recycleEntries.length),1);
 cancelPurge=false;await list.locator('[data-recycle-action="purge"]').click();await page.waitForFunction(async()=>unwrapStoredDB(await getDBFromIndexedDB())?.recycleEntries?.length===0);
 await page.locator('#btnCloseFieldDeleteModal').click();
 await page.reload();await page.waitForFunction(()=>!!DB.recycleChangedAt);
 refuseOldBackup=true;await loadFixture('old-backup.json');await page.waitForFunction(()=>!DB.gases['LOCAL-RECORD-01']);
 await page.waitForTimeout(500);assert.equal(oldPrompt,1);
 assert.equal(await page.evaluate(()=>Boolean(DB.gases['LOCAL-RECORD-01'])),false,'declined old backup must not resurrect deleted row');
 assert.deepEqual(errors,[]);
 console.log('实际导入本机测试资料、移回收、重开、还原、第二确认永久删除、旧备份拒绝：PASS');
 await context.close();
}finally{await browser?.close();await new Promise(r=>server.close(r));}
