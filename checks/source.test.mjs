import { test } from 'node:test';
import {verifyContextSource} from './context-source.mjs';
import assert from 'node:assert/strict';
import { verifyGuideSource } from './guide-source.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
const root = new URL('../site/', import.meta.url);
const read = name => readFileSync(new URL(name,root),'utf8');
const bothGuides=()=>read('sop/index.html')+read('sop/mobile.html');
const extract = text => [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).join('\n');
const sources=['index.html'].map(read);
for(const [i,html] of sources.entries()) test('self-contained script parses '+i,()=>{
 assert.ok(html.includes('<!DOCTYPE html>')||html.toLowerCase().includes('<!doctype html>'));
 assert.doesNotMatch(html,/<script\b[^>]*\bsrc=/i);
 assert.doesNotThrow(()=>new vm.Script(extract(html)));
 assert.ok(read('sop/index.html').includes('網頁操作說明'));
});
test('exact approved original public catalogue and explicit restore; no cross-app cleanup',()=>{
 for(const html of sources){
  const start=html.indexOf('const PRESET = ')+'const PRESET = '.length;
  const end=html.indexOf('\n};',start)+2;
  const raw=html.slice(start,end),preset=JSON.parse(raw);
  assert.equal(createHash('sha256').update(raw).digest('hex'),'7ef66ba7e628f8194d452d0abccd84377529b86f6f90cb5ffad23fb2198c744d');
  assert.equal(Object.keys(preset.gases).length,35);
  assert.equal(Object.keys(preset.paper2gas).length,9);
  assert.equal(preset.detectors.length,6);
  assert.equal(Object.values(preset.gases).filter(r=>r.note).length,26);
  const images=Object.values(preset.fieldImages.detectors).flat();
  assert.equal(images.length,6);
  assert.doesNotMatch(html,/getRegistrations\(|\.unregister\(|caches\.delete\(/);
  assert.doesNotMatch(html,/id="btnPreset" disabled/);
  assert.match(html,/getElementById\('btnPreset'\)\.addEventListener/);
  assert.match(html,/if\(!confirm\('還原內建預設/);
  assert.ok(html.includes('不會在開啟時自動覆蓋'));
 }
});
test('actual startup code: preset never auto-persists; original legacy read and hydration retained', async()=>{
 const html=sources[0];
 const take=(name,end)=>html.slice(html.indexOf(name),html.indexOf(end,html.indexOf(name)));
 const load=take('function loadDB(){','function loadImageElementFromFile(');
 const boot=take('async function bootstrapPersistentStorage(){','function unwrapStoredDB(');
 // Capture only the exact function, excluding following unrelated declarations if any.
 const exactBoot=boot.slice(0,boot.indexOf('\n}')+2);
 const legacy={gases:{DEMO:{detectors:['D-TEST'],papers:['T-TEST'],note:'synthetic'}}};
 let stored={},writes=0,hydrated=null,redraw=0;
 const ctx={LS_KEY:'gas_leak_response_db_embedded_json_v2',LEGACY_LS_KEYS:[],PRESET:{gases:{DEFAULT:{note:'synthetic'}}},
 localStorage:{getItem:k=>stored[k]?JSON.stringify(stored[k]):null},
 normalizeDB:v=>v,unwrapStoredDB:v=>v,console,JSON,DB:null,
 saveLiteSnapshotToLocalStorage:()=>writes++,saveDB:async()=>writes++,
 loadDBFromIndexedDB:async()=>hydrated,refreshDatalists:()=>redraw++,renderTable:()=>redraw++,runSearch:()=>redraw++};
 vm.createContext(ctx);vm.runInContext(load+'\n'+exactBoot,ctx);
 assert.equal(JSON.stringify(ctx.loadDB()),'{"gases":{"DEFAULT":{"note":"synthetic"}}}');
 await ctx.bootstrapPersistentStorage();assert.equal(writes,0);
 stored.gas_leak_response_db_embedded_json_v2=legacy;assert.equal(JSON.stringify(ctx.loadDB()),JSON.stringify(legacy));assert.equal(writes,0);
 hydrated=legacy;await ctx.bootstrapPersistentStorage();
 assert.equal(JSON.stringify(ctx.DB),JSON.stringify(legacy));assert.equal(redraw,3);assert.equal(writes,0);
});

test('exact paired primary capture provenance, original workflow controls and all current assets',()=>{
 const expected={"desktop":["輸入 1 輸入處","查詢","查詢結果：氣體、偵測器、CLPX 紙帶與備註","可量測其他氣體","展開資料總覽","編輯資料總覽","欄位管理","照片與檔案管理","匯出完整設定(JSON)","匯入並覆蓋","還原預設"],"mobile":["輸入 1","查詢","查詢結果：氣體、偵測器、CLPX 紙帶與備註","可量測其他氣體","展開資料總覽","編輯資料總覽","欄位管理","照片與檔案管理","匯出完整設定(JSON)","匯入並覆蓋","還原預設"]};
 const pins={desktop:'001aa862a02f18d7bba6e712553533b4f5762746d99b23f52a9705e016588070',mobile:'96e191c5eda1e6073f68b285f0045e900e891b1cc24e511cdcb1c1cce87dae1d'};
 const allFiles=[];
 for(const d of ['desktop','mobile']){
  const bytes=readFileSync(new URL('sop/assets/context-'+d+'.json',root));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),pins[d],'exact independently reviewed capture manifest');
  const m=JSON.parse(bytes);assert.equal(m.publicPresetOnly,true);assert.equal(m.presetSHA,'7ef66ba7e628f8194d452d0abccd84377529b86f6f90cb5ffad23fb2198c744d');
  const main=m.records.filter(e=>e.state.startsWith('main-'));
  const result=main.filter(e=>e.state==='main-result');assert.equal(result.length,1);assert.equal(result[0].marks.length,1);assert.equal(result[0].marks[0].passive,true);assert.ok(!m.records.some(e=>e.state.startsWith('pdf-')));
  if(d==='mobile'){
   const group=main.filter(e=>e.state==='main-management');assert.equal(group.length,1,'six visible management controls in one real mobile state');
   for(const v of group[0].marks){const [l,t,r,b]=v.clipRect,[x,y,w,h]=v.sourceRect;assert.ok(x>=l-.01&&y>=t-.01&&x+w<=r+.01&&y+h<=b+.01);}
  }
  assert.deepEqual(main.flatMap(e=>e.marks.map(v=>v.control)).sort(),expected[d].sort(),'every original primary control in actual '+d+' capture');
  for(const e of m.records){
   assert.ok(e.width===(d==='desktop'?1100:390)&&e.height===(d==='desktop'?900:664));
   allFiles.push(e.filename);
  }
 }
 assert.equal(new Set(allFiles).size,allFiles.length,'unique genuine screenshot source per state');
 assert.deepEqual(readdirSync(new URL('sop/assets/',root)).filter(n=>n.endsWith('.png')).sort(),allFiles.sort(),'no obsolete duplicate SOP screenshot assets retained');
});



test('original image crop and exact named control rectangles; reject old broad/no-name outline',()=>{
 const root=new URL('../site/',import.meta.url),sop=bothGuides();
 assert.ok(verifyGuideSource(sop,root,9,39).boxes===94);
 assert.throws(()=>verifyGuideSource(sop.replace(/data-control="[^"]+"/,'data-control=""'),root,9,39));
 assert.throws(()=>verifyGuideSource(sop.replace(/data-rect="[^"]+"/,'data-rect="0,0,99999,99999"'),root,9,39));
 assert.throws(()=>verifyGuideSource(sop.replace('電腦操作','桌面版'),root,9,39));
});

test('mobile query dialog separates accessible header and scrollable body',()=>{
 const app=read('index.html');
 assert.match(app,/#queryManagerModal \.modal-card[^{]*\{display:flex;flex-direction:column;overflow:hidden\}/s);
 assert.match(app,/#queryManagerModal \.modal-head[^{]*\{position:static;flex:0 0 auto\}/s);
 assert.match(app,/#queryManagerModal \.modal-scroll-body[^{]*\{flex:1 1 auto;min-height:0;min-width:0;overflow:auto;overscroll-behavior:contain\}/s);
 assert.match(app,/<div id="queryManagerModal"[^>]*>[\s\S]*?id="btnCloseQueryManagerModal"[\s\S]*?<div class="modal-scroll-body">/);
});

test('all currently available real controls use genuine paired operation states; PDF controls remain documented but absent in preset',()=>{assert.equal(verifyContextSource(bothGuides(),root,["清空查詢 ↻", "查詢管理", "套用氣體", "查詢顯示欄位", "關閉查詢管理", "查詢結果字體大小", "重設字體", "新增空白列", "取消編輯", "儲存總覽編輯", "刪除總覽列", "新增欄位名稱", "新增欄位", "套用欄位設定", "拖曳欄位排序", "欄位輸入方式", "背景色", "清除背景色", "刪除欄位", "欄位內容下拉選擇", "刪除所選欄位內容", "關閉欄位管理", "照片管理欄位", "照片管理項目", "照片顯示欄位設定", "選擇本機圖片／附件", "關閉照片管理", "刪除單張圖片", "圖片顯示勾選", "圖片裁切範圍", "清除目前項目全部照片", "圖片縮小", "圖片放大", "圖片縮放滑桿", "圖片縮放重設", "關閉圖片檢視" ]),38);});

test('guide footer follows the complete appendix',()=>{const sop=read('sop/index.html');assert.ok(sop.indexOf('功能與按鈕詳解')<sop.indexOf('下載自含單檔 HTML'));assert.ok(sop.lastIndexOf('</section>')<sop.indexOf('下載自含單檔 HTML'));});

test('the grouped management screenshot has an exact action and consequence walkthrough',()=>{
 const sop=read('sop/index.html');for(const label of ['匯出完整設定(JSON)','編輯資料總覽','欄位管理','照片與檔案管理','匯入並覆蓋','還原預設'])assert.ok(sop.includes('「'+label+'」'),label);
 assert.match(sop,/紅框示範的「刪除氣體」會移除所選氣體紀錄，並非刪除欄位/);
 assert.match(sop,/在步驟 3 管理區按「編輯資料總覽」/);
 assert.match(sop,/在步驟 3 管理區按「欄位管理」/);
 assert.match(sop,/在步驟 3 管理區按「照片與檔案管理」/);
});

test('per-gas query selection and relevant photo display field are explicit actual controls',()=>{
 const sop=read('sop/index.html');assert.match(sop,/先從「套用氣體」選要調整的氣體（各自保存；例如 HNO3）/);
 assert.match(sop,/找到與管理欄位相同的一列（示例：偵測器）/);
 for(const d of ['desktop','mobile']){
  const m=JSON.parse(read('sop/assets/context-'+d+'.json'));
  const controls=m.records.filter(e=>e.state==='query-display').flatMap(e=>e.marks.map(r=>r.control));
  assert.equal(controls.filter(label=>label==='套用氣體').length,1,d+' actual per-gas control');
  assert.ok(m.records.some(e=>e.state==='photo-selection'&&e.marks.some(r=>r.control==='照片顯示欄位設定')));
 }
 const capture=readFileSync(new URL('./published-lookup-guide.mjs',import.meta.url),'utf8');
 assert.match(capture,/queryFieldGasSelect'\)\.selectOption\(gas\)/);
 assert.match(capture,/input\[data-query-field="detectors"\]/);
 assert.match(capture,/select\[data-photo-field="detectors"\]/);
});

test('user-created removals enter recoverable trash, preset and cache do not; no stale overwrite',()=>{
 const html=sources[0], code=html.match(/\/\* RECYCLE_CORE_START \*\/([\s\S]*?)\/\* RECYCLE_CORE_END \*\//)?.[1];
 assert.ok(code,'missing recycle mechanism');
 const ctx=vm.createContext({JSON,Date,Math,Set});
 vm.runInContext(code,ctx);
 const sample={gases:{PRESET:{note:'built-in'},OWN:{note:'user note'},KEEP:{note:'keep'}},fieldImages:{photo:{OWN:['preset-photo','own-photo']}},fieldOrder:['gas','photo']};
 const preset={gases:{PRESET:{note:'built-in'}},fieldImages:{photo:{OWN:['preset-photo']}},fieldOrder:['gas','photo']};
 const after={gases:{KEEP:{note:'keep'}},fieldImages:{photo:{OWN:['preset-photo']}},fieldOrder:['gas','photo']};
 const entry=ctx.collectRecycleEntry(sample,after,preset,'Test');
 assert.equal(entry.patches.length,2);
 assert.equal(JSON.stringify(entry).includes('built-in'),false);
 const later=JSON.parse(JSON.stringify(after));later.gases.KEEP.note='edited later';
 const restored=ctx.restoreRecycleEntry(later,entry);
 assert.equal(restored.gases.OWN.note,'user note');
 assert.equal(restored.gases.KEEP.note,'edited later');
 assert.equal(JSON.stringify(restored.fieldImages.photo.OWN),'["preset-photo","own-photo"]');
 assert.equal(restored.gases.PRESET,undefined);
 later.gases.OWN={note:'different'};
 assert.throws(()=>ctx.restoreRecycleEntry(later,entry),/衝突/);
 assert.ok(html.includes('id="recycleList"'));
});

test('new recycle SOP screenshots are exact candidate captures with both named action bounds',()=>{
 for(const d of ['desktop','mobile']){
  const p=new URL('sop/recycle-assets/',root),m=JSON.parse(readFileSync(new URL('recycle-'+d+'.json',p))),b=readFileSync(new URL(m.filename,p));
  assert.equal(createHash('sha256').update(b).digest('hex'),m.sha256);
  const candidate=readFileSync(new URL('index.html',root));assert.equal(createHash('sha256').update(candidate).digest('hex'),m.appHash);
  assert.equal(b.readUInt32BE(16),m.viewport.width);assert.equal(b.readUInt32BE(20),m.viewport.height);
  for(const k of ['restore','purge']){const r=m.rects[k];assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=m.viewport.width+1&&r.y+r.height<=m.viewport.height+1);}
  assert.match(read('sop/'+(m.filename.includes('mobile')?'mobile.html':'index.html')),new RegExp('recycle-assets/'+m.filename));
 }
});

test('Pages deployment uses a unique attempt-scoped artifact and waits for exact artifact metadata',()=>{
 const workflow=readFileSync(new URL('../.github/workflows/pages.yml',import.meta.url),'utf8');
 assert.match(workflow,/name: github-pages-\$\{\{ github\.run_attempt \}\}/);
 assert.match(workflow,/artifact_name: github-pages-\$\{\{ github\.run_attempt \}\}/);
 assert.match(workflow,/steps\.pages_artifact\.outputs\.artifact_id/);
 assert.match(workflow,/Wait for the exact uploaded Pages artifact/);
 assert.match(workflow,/EXPECTED_ARTIFACT_ID/);
 const gate=readFileSync(new URL('./pages-artifact-ready.sh',import.meta.url),'utf8');
 assert.match(gate,/\.id\|tostring/);
 assert.equal((workflow.match(/run: bash checks\/pages-artifact-ready\.sh/g)||[]).length,2);
});

test('every actual operation image has its own adjacent actionable numbered instructions matching visible source boxes',()=>{
 const guide=bothGuides(),figures=[...guide.matchAll(/<figure class="shot-panel"[^>]*>([\s\S]*?)<\/figure>/g)];
 assert.equal(figures.length,39);
 for(const [,figure] of figures){
  assert.doesNotMatch(figure,/data-plain="true"|data-group="main-management"/);
  const markers=[...figure.matchAll(/class="red-box" data-control="([^"]+)" data-rect="[^"]+" data-number="(\d+)"/g)];
  const captions=[...figure.matchAll(/<li data-instruction-for="([^"]+)" data-number="(\d+)"><b>\d+\.<\/b> <strong>[^<]+<\/strong>：([^<]+)<\/li>/g)];
  assert.deepEqual(captions.map(m=>[m[1],m[2]]),markers.map(m=>[m[1],m[2]]));
  assert.ok(captions.every(m=>m[3].trim().length>=10));
  const action=[...figure.matchAll(/<span class="adjacent-action" data-number="(\d+)">((?:<span>[^<]+<br>[^<]+<\/span>)|[^<]+)<\/span>/g)].map(m=>[m[0],m[1],m[2].replace(/<[^>]+>/g,"")]);
  assert.deepEqual(action.map(m=>m[1]),markers.map(m=>m[2]));assert.ok(action.every(m=>m[2].length>=2));assert.doesNotMatch(figure,/class="image-action-strip"|side-action/);

 }
 assert.match(guide,/HNO3/);assert.match(guide,/禁水性.*?藍/s);
});

test('real desktop native backup chooser and restored public data match original isolated capture evidence',()=>{
 const dir=new URL('sop/native-picker-assets/',root),r=JSON.parse(readFileSync(new URL('receipt.json',dir),'utf8')),guide=read('sop/index.html');
 assert.equal(r.appSHA,createHash('sha256').update(readFileSync(new URL('index.html',root))).digest('hex'));
 for(const k of ['publicPresetOnly','isolatedHome','noPrivateFiles','realNativeChooser','actualSelected','actualRestored','actualOriginalNote'])assert.equal(r[k],true,k);
 assert.deepEqual(r.captures.map(x=>x.kind),['native-open','native-file-path-entered','actual-import-confirmation','actual-restored-result']);
 for(const c of r.captures){const b=readFileSync(new URL(c.name,dir));assert.equal(createHash('sha256').update(b).digest('hex'),c.sha256);assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],[1440,1000]);assert.ok(guide.includes('native-picker-assets/'+c.name));}
 const fs=[...guide.matchAll(/<figure class="native-picker"[^>]*>([\s\S]*?)<\/figure>/g)];assert.equal(fs.length,4);
 for(const [,f] of fs){assert.doesNotMatch(f,/image-action-strip|side-action/);assert.equal((f.match(/class="native-red-box"/g)||[]).length,(f.match(/<span class="adjacent-action" data-number="\d+">/g)||[]).length)}
});

test('actual HNO3 result guide teaches unconfirmed hazard is not absent, on both original views',()=>{
 const guide=bothGuides();
 for(const device of ['desktop','mobile']){
  const name='context-'+device+'-main-result-02.png',manifest=JSON.parse(read('sop/assets/context-'+device+'.json'));
  const source=manifest.records.find(r=>r.filename===name);assert.ok(source);
  assert.equal(createHash('sha256').update(readFileSync(new URL('sop/assets/'+name,root))).digest('hex'),source.sha256);
  const figure=[...guide.matchAll(/<figure class="shot-panel"[^>]*>([\s\S]*?)<\/figure>/g)].find(m=>m[1].includes(name))?.[1];assert.ok(figure);
  assert.match(figure,/>未確認非無危害<\/span>/);
  assert.match(figure,/禁水性、發火性均為「未確認」/);
  assert.match(figure,/不代表沒有危害/);
 }
});
