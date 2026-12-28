import { test } from 'node:test';
import {verifyContextSource} from './context-source.mjs';
import assert from 'node:assert/strict';
import { verifyGuideSource } from './guide-source.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
const root = new URL('../site/', import.meta.url);
const read = name => readFileSync(new URL(name,root),'utf8');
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
 const expected={"desktop":["輸入 1 輸入處","查詢","查詢結果：氣體、偵測器、CLPX 紙帶與備註","可量測其他氣體","展開資料總覽","編輯資料總覽","欄位管理","危害欄位設定","照片與檔案管理","匯出完整設定(JSON)","匯入並覆蓋","還原預設"],"mobile":["輸入 1","查詢","查詢結果：氣體、偵測器、CLPX 紙帶與備註","可量測其他氣體","展開資料總覽","編輯資料總覽","欄位管理","危害欄位設定","照片與檔案管理","匯出完整設定(JSON)","匯入並覆蓋","還原預設"]};
 const pins={desktop:'ec27f4c905489acbf35b09cbd44f9c055730d0906baef58ec9064f26731632de',mobile:'3f70b475ba961c8dd81d01cb203582acfda2d781b856b290f77e295d07064486'};
 const allFiles=[];
 for(const d of ['desktop','mobile']){
  const bytes=readFileSync(new URL('sop/assets/context-'+d+'.json',root));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),pins[d],'exact independently reviewed capture manifest');
  const m=JSON.parse(bytes);assert.equal(m.publicPresetOnly,true);assert.equal(m.presetSHA,'7ef66ba7e628f8194d452d0abccd84377529b86f6f90cb5ffad23fb2198c744d');
  const main=m.records.filter(e=>e.state.startsWith('main-'));
  const result=main.filter(e=>e.state==='main-result');assert.equal(result.length,1);assert.equal(result[0].marks.length,1);assert.equal(result[0].marks[0].passive,true);assert.ok(!m.records.some(e=>e.state.startsWith('pdf-')));
  if(d==='mobile'){
   const group=main.filter(e=>e.state==='main-management');assert.equal(group.length,1,'seven visible management controls in one real mobile state');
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
 const root=new URL('../site/',import.meta.url),sop=readFileSync(new URL('sop/index.html',root),'utf8');
 assert.ok(verifyGuideSource(sop,root,10,40).boxes>=88);
 assert.throws(()=>verifyGuideSource(sop.replace(/data-control="[^"]+"/,'data-control=""'),root,10,40));
 assert.throws(()=>verifyGuideSource(sop.replace(/data-rect="[^"]+"/,'data-rect="0,0,99999,99999"'),root,10,40));
 assert.throws(()=>verifyGuideSource(sop.replace('電腦操作','桌面版'),root,10,40));
});

test('mobile query dialog separates accessible header and scrollable body',()=>{
 const app=read('index.html');
 assert.match(app,/#queryManagerModal \.modal-card[^{]*\{display:flex;flex-direction:column;overflow:hidden\}/s);
 assert.match(app,/#queryManagerModal \.modal-head[^{]*\{position:static;flex:0 0 auto\}/s);
 assert.match(app,/#queryManagerModal \.modal-scroll-body[^{]*\{flex:1 1 auto;min-height:0;min-width:0;overflow:auto;overscroll-behavior:contain\}/s);
 assert.match(app,/<div id="queryManagerModal"[^>]*>[\s\S]*?id="btnCloseQueryManagerModal"[\s\S]*?<div class="modal-scroll-body">/);
});

test('all currently available real controls use genuine paired operation states; PDF controls remain documented but absent in preset',()=>{assert.equal(verifyContextSource(read('sop/index.html'),root,["清空查詢 ↻", "查詢管理", "套用氣體", "查詢顯示欄位", "關閉查詢管理", "查詢結果字體大小", "重設字體", "新增空白列", "取消編輯", "儲存總覽編輯", "刪除總覽列", "新增欄位名稱", "新增欄位", "套用欄位設定", "欄位上移", "欄位下移", "刪除欄位", "欄位內容下拉選擇", "刪除所選欄位內容", "關閉欄位管理", "介面輸入方式（勾選）", "介面輸入方式（文字）", "查詢結果顏色顯示選項", "套用設定", "關閉欄位顯示設定", "照片管理欄位", "照片管理項目", "照片顯示欄位設定", "選擇本機圖片／附件", "關閉照片管理", "刪除單張圖片", "圖片顯示勾選", "圖片裁切範圍", "清除目前項目全部照片", "圖片縮小", "圖片放大", "圖片縮放滑桿", "圖片縮放重設", "關閉圖片檢視" ]),40);});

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


// FabHub: app identity and exact icon assets; preserve existing source-only guide provenance.
function fabhubPriorHtml(value,entry){const edits={"index.html":[["<!-- FabHub previous icon link 1 -->","<link rel=\"apple-touch-icon\" href=\"./leak-response-icon-v2.png\" />"],["\n<!-- FabHub home icon v1 -->\n<link rel=\"apple-touch-icon\" sizes=\"180x180\" href=\"./fabhub-icon-180.png\">\n<link rel=\"icon\" type=\"image/png\" sizes=\"192x192\" href=\"./fabhub-icon-192.png\">\n<!-- /FabHub home icon v1 -->\n",""]]}[entry];let s=Buffer.isBuffer(value)?value.toString("utf8"):String(value);if(!edits)throw Error("unknown FabHub entry");for(const [after,before] of [...edits].reverse()){if(s.split(after).length!==2)throw Error("FabHub metadata not exact");s=s.replace(after,before);}return s;}
test("FabHub home screen icons match portal, and app payload stays byte-identical",async()=>{const F=await import("node:fs/promises"),A=await import("node:assert/strict"),C=await import("node:crypto");const sha=x=>C.createHash("sha256").update(x).digest("hex"),root="site/";const entries={"index.html":"667311a829d4267b070eb7e06edd42fa518a9d9080570c6cb44e0409f3be2a82"},spec={"180":{"path":"fabhub-icon-180.png","sha":"153f867b93b9acfd2b8d23c461b04f2a90a45a56834135ac3293d94aeeea61ab","purpose":"any"},"192":{"path":"fabhub-icon-192.png","sha":"e5f58386f9bd6afdc0f7fa83188c32f328b2c3dde9d0e5b26916f0cc8097e75c","purpose":"any"},"512":{"path":"fabhub-icon-512.png","sha":"60fc5019271d8f893cca90990d59b51e8aea699a803944efcf45aff49f87d20d","purpose":"any maskable"}},expectedIdentity={"id":"gas-leak-response-offline-app-v1","name":"氣體洩漏應變","short_name":"洩漏應變","description":"離線查詢氣體洩漏應變資訊。","start_url":"./index.html","scope":"./","display":"standalone","orientation":"portrait","background_color":"#f3f7fb","theme_color":"#2f6fed"};const manifest=JSON.parse(await F.readFile(root+"manifest.webmanifest","utf8"));const {icons,...identity}=manifest;A.deepEqual(identity,expectedIdentity);A.deepEqual(icons,[...["192","512"].map(s=>({src:"./"+spec[s].path,sizes:s+"x"+s,type:"image/png",purpose:spec[s].purpose}))]);for(const [size,item] of Object.entries(spec)){const b=await F.readFile(root+item.path);A.equal(sha(b),item.sha);A.equal(b.readUInt32BE(16),Number(size));A.equal(b.readUInt32BE(20),Number(size));}for(const [entry,digest] of Object.entries(entries)){const html=await F.readFile(root+entry,"utf8");A.equal(sha(fabhubPriorHtml(html,entry)),digest);A.equal((html.match(/rel="apple-touch-icon" sizes="180x180" href="\.\/fabhub-icon-180\.png"/g)||[]).length,1);A.equal((html.match(/rel="icon" type="image\/png" sizes="192x192" href="\.\/fabhub-icon-192\.png"/g)||[]).length,1);A.match(html,/rel=["']manifest["']/i);}});
