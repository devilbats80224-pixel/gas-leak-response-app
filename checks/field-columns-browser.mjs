import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium,webkit,devices} from 'playwright';
const html=readFileSync(new URL('../site/index.html',import.meta.url));
const server=createServer((q,r)=>{if(q.url!=='/'){r.writeHead(404).end();return;}r.setHeader('Content-Type','text/html; charset=utf-8');r.end(html);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const android=process.env.SOP_ANDROID==='1',ios=process.env.SOP_MOBILE==='1';let browser;
const fixture={gases:{QA_UNKNOWN:{waterReactive:'',ignition:'需依條件確認；來源原文',detectors:['DETECTOR TEST'],note:'保留的備註'},QA_MARKED:{waterReactive:'✓',ignition:'否',detectors:['D-A','D-B'],note:'另一筆'}},hazardUiSettings:{editMode:'checkbox',colorize:true}};
try{
 browser=await(ios?webkit:chromium).launch({headless:true,...(process.env.LOCAL_CHROME==='1'?{channel:'chrome'}:{})});
 const ctx=await browser.newContext({...android?devices['Pixel 7']:ios?devices['iPhone 13']:{viewport:{width:1100,height:900}},acceptDownloads:true});const page=await ctx.newPage();page.on('dialog',d=>d.accept());await ctx.route('**/*',r=>r.request().url().startsWith(base)||r.request().url().startsWith('data:')||r.request().url().startsWith('blob:')?r.continue():r.abort());
 await page.addInitScript(v=>{if(!localStorage.getItem('gas_leak_response_db_embedded_json_v2'))localStorage.setItem('gas_leak_response_db_embedded_json_v2',JSON.stringify(v));},fixture);
 await page.goto(base+'/');await page.locator('#btnToggleOverview').click();await page.locator('#btnFieldDelete').click();
 const row=id=>page.locator('.field-manager-row[data-field-id="'+id+'"]'),handle=id=>row(id).locator('[data-role="drag"]'),type=id=>row(id).locator('select[data-role="type"]');
 const order=()=>page.locator('.field-manager-row').evaluateAll(a=>a.map(e=>e.dataset.fieldId));
 const layoutRects=await row('waterReactive').locator(':scope > *').evaluateAll(a=>a.map(e=>({top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom})));assert.ok(Math.max(...layoutRects.map(r=>r.top))<Math.min(...layoutRects.map(r=>r.bottom)),'all field controls share one compact horizontal row');const initial=await order();assert.ok(initial.includes('waterReactive')&&initial.includes('ignition'));
 assert.equal(await page.locator('.field-manager-row [data-role="up"],.field-manager-row [data-role="down"]').count(),0,'no enormous per-field up/down controls');
 assert.equal(await type('gas').inputValue(),'text');assert.ok(await type('gas').isDisabled());assert.equal(await type('waterReactive').inputValue(),'checkbox');assert.equal(await type('ignition').inputValue(),'checkbox');
 await type('ignition').selectOption('text');await type('detectors').selectOption('checkbox');await type('note').selectOption('checkbox');
 assert.equal(await type('waterReactive').inputValue(),'checkbox','independent hazard types');
 await handle('waterReactive').scrollIntoViewIfNeeded();await row('ignition').scrollIntoViewIfNeeded();
 const a=await handle('waterReactive').boundingBox(),b=await row('ignition').boundingBox();assert.ok(a&&b);
 if(android){const cdp=await ctx.newCDPSession(page);const x=a.x+a.width/2,y=a.y+a.height/2,ey=b.y+b.height-2;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=10;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+(ey-y)*i/10}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
 else{await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(a.x+a.width/2,b.y+b.height-2,{steps:10});await page.mouse.up();}
 await page.waitForFunction(()=>{const a=[...document.querySelectorAll('.field-manager-row')].map(e=>e.dataset.fieldId);return a.indexOf('waterReactive')>a.indexOf('ignition');});
 const dragged=await order();assert.equal(dragged.indexOf('waterReactive'),dragged.indexOf('ignition')+1);
 await handle('waterReactive').focus();await page.keyboard.press('ArrowUp');assert.deepEqual(await order(),initial,'keyboard works without added buttons');
 await handle('waterReactive').focus();await page.keyboard.press('ArrowDown');assert.deepEqual(await order(),dragged);
 await page.locator('#btnSaveFieldLayout').click();await page.locator('#btnCloseFieldDeleteModal').click();
 await page.locator('#btnEditOverview').click();const editRow=gas=>page.locator('tr[data-edit-row]').filter({has:page.locator('input.ov-gas[value="'+gas+'"]')});
 const unknown=editRow('QA_UNKNOWN'),marked=editRow('QA_MARKED'),cell=(r,id)=>r.locator('input.ov-field[data-field-id="'+id+'"]');
 assert.equal(await cell(unknown,'waterReactive').evaluate(e=>e.indeterminate),true,'blank hazard is unknown, not false');assert.equal(await cell(marked,'waterReactive').isChecked(),true);
 assert.equal(await cell(unknown,'ignition').inputValue(),'需依條件確認；來源原文');assert.equal(await cell(marked,'ignition').inputValue(),'否');
 assert.ok(await cell(unknown,'detectors').isEnabled());assert.ok((await unknown.locator('td[data-field-id="detectors"]').innerText()).includes('DETECTOR TEST'));
 assert.ok((await marked.locator('td[data-field-id="detectors"]').innerText()).includes('D-A、D-B'));
 assert.ok((await unknown.locator('td[data-field-id="note"]').innerText()).includes('保留的備註'));
 await page.locator('#btnSaveOverview').click();
 const readDB=async()=>{const p=page.waitForEvent('download');await page.locator('#btnExportFull').click();const d=await p,s=await d.createReadStream(),chunks=[];for await(const c of s)chunks.push(c);const raw=JSON.parse(Buffer.concat(chunks).toString());return raw.db||raw;};
 let saved=await readDB();assert.deepEqual(saved.fieldOrder,dragged);assert.equal(saved.fieldDefs.ignition.editType,'text');assert.equal(saved.fieldDefs.waterReactive.editType,'checkbox');assert.equal(saved.fieldDefs.detectors.editType,'checkbox');
 for(const [name,rec] of Object.entries(fixture.gases))for(const [id,value] of Object.entries(rec))assert.deepEqual(saved.gases[name][id],value,'untouched value survives '+name+'/'+id);
 await page.reload();await page.locator('#q1').fill('QA_UNKNOWN');await page.locator('#btnSearch').click();assert.match(await page.locator('#resultGas').innerText(),/未確認/);assert.match(await page.locator('#resultGas').innerText(),/需依條件確認；來源原文/);
 if(!(await page.locator('#tableWrap').isVisible()))await page.locator('#btnToggleOverview').click();await page.locator('#btnEditOverview').click();const detectorFlag=cell(editRow('QA_UNKNOWN'),'detectors');await detectorFlag.click();assert.ok(await detectorFlag.isChecked());const flag=cell(editRow('QA_UNKNOWN'),'waterReactive');await flag.click();assert.ok(await flag.isChecked());await flag.click();assert.equal(await flag.isChecked(),false);assert.equal(await flag.evaluate(e=>e.indeterminate),false);await page.locator('#btnSaveOverview').click();saved=await readDB();assert.equal(saved.gases.QA_UNKNOWN.waterReactive,'否','explicit no is not unknown');assert.deepEqual(saved.gases.QA_UNKNOWN.detectors,['DETECTOR TEST']);assert.equal(saved.gases.QA_UNKNOWN.fieldChecks.detectors,'yes');assert.ok(!saved.detectors.includes('✓'),'checkbox never creates a fake detector identifier');
 console.log('FIELD_COLUMNS_ACTUAL_PASS',android?'Android touch':ios?'iPhone WebKit keyboard/mouse':'desktop drag', JSON.stringify({fields:dragged.length,allOriginalValuesPreserved:true}));
 await ctx.close();
}finally{await browser?.close();await new Promise(r=>server.close(r));}
