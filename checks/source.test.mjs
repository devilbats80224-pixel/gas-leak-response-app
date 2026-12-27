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
 const expected={"desktop":["輸入 1 輸入處","查詢","氣體結果","偵測器結果","備註","可量測其他氣體","展開資料總覽","編輯資料總覽","欄位管理","危害欄位設定","照片與檔案管理","匯出完整設定(JSON)","匯入並覆蓋","還原預設"],"mobile":["輸入 1","查詢","氣體結果","偵測器結果","備註","可量測其他氣體","展開資料總覽","編輯資料總覽","欄位管理","危害欄位設定","照片與檔案管理","匯出完整設定(JSON)","匯入並覆蓋","還原預設"]};
 const pins={desktop:'4a4d589b817debfbc8771e5eb69e3a369eb4b3aa877d55f2f29adf8fc75bea9f',mobile:'75727b140c0aed6cf7ebd60fd9265980389513eade4fe27436d9f4696868bc8a'};
 const allFiles=[];
 for(const d of ['desktop','mobile']){
  const bytes=readFileSync(new URL('sop/assets/context-'+d+'.json',root));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),pins[d],'exact independently reviewed capture manifest');
  const m=JSON.parse(bytes);assert.equal(m.syntheticOnly,true);
  const main=m.records.filter(e=>e.state.startsWith('main-'));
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
 assert.ok(verifyGuideSource(sop,root,10,42).boxes>=100);
 assert.throws(()=>verifyGuideSource(sop.replace(/data-control="[^"]+"/,'data-control=""'),root,10,42));
 assert.throws(()=>verifyGuideSource(sop.replace(/data-rect="[^"]+"/,'data-rect="0,0,99999,99999"'),root,10,42));
 assert.throws(()=>verifyGuideSource(sop.replace('電腦操作','桌面版'),root,10,42));
});

test('mobile query dialog separates accessible header and scrollable body',()=>{
 const app=read('index.html');
 assert.match(app,/#queryManagerModal \.modal-card[^{]*\{display:flex;flex-direction:column;overflow:hidden\}/s);
 assert.match(app,/#queryManagerModal \.modal-head[^{]*\{position:static;flex:0 0 auto\}/s);
 assert.match(app,/#queryManagerModal \.modal-scroll-body[^{]*\{flex:1 1 auto;min-height:0;min-width:0;overflow:auto;overscroll-behavior:contain\}/s);
 assert.match(app,/<div id="queryManagerModal"[^>]*>[\s\S]*?id="btnCloseQueryManagerModal"[\s\S]*?<div class="modal-scroll-body">/);
});

test('all 43 exact previously demonstrated controls appear in full actual operation states on both devices',()=>{assert.equal(verifyContextSource(read('sop/index.html'),root,["清空查詢 ↻", "查詢管理", "查詢顯示欄位", "關閉查詢管理", "查詢結果字體大小", "重設字體", "新增空白列", "取消編輯", "儲存總覽編輯", "刪除總覽列", "新增欄位名稱", "新增欄位", "套用欄位設定", "欄位上移", "欄位下移", "刪除欄位", "欄位內容下拉選擇", "刪除所選欄位內容", "關閉欄位管理", "介面輸入方式（勾選）", "介面輸入方式（文字）", "查詢結果顏色顯示選項", "套用設定", "關閉欄位顯示設定", "照片管理欄位", "照片管理項目", "照片顯示欄位設定", "選擇本機圖片／附件", "關閉照片管理", "刪除單張合成圖片", "圖片顯示勾選", "圖片裁切錨點", "清除目前項目全部照片", "圖片縮小", "圖片放大", "圖片縮放滑桿", "圖片縮放重設", "關閉圖片檢視", "PDF 頁面勾選", "PDF 單頁顯示勾選", "PDF 頁面裁切錨點", "刪除整份 PDF", "刪除 PDF 單頁"]),42);});

test('guide footer follows the complete appendix',()=>{const sop=read('sop/index.html');assert.ok(sop.indexOf('功能與按鈕詳解')<sop.indexOf('下載自含單檔 HTML'));assert.ok(sop.lastIndexOf('</section>')<sop.indexOf('下載自含單檔 HTML'));});
