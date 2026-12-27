import { test } from 'node:test';
import assert from 'node:assert/strict';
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
 assert.doesNotMatch(html,/data:image\/[^;]+;base64,/i);
 assert.doesNotThrow(()=>new vm.Script(extract(html)));
 assert.ok(read('sop/index.html').includes('網頁操作說明'));
});
test('public default contains no undocumented operational records; no cross-app cleanup',()=>{
 for(const html of sources){
  const preset=JSON.parse(html.match(/const PRESET = (\{[^;]*\});/)[1]);
  assert.deepEqual(preset,{gases:{},paper2gas:{},detectors:[],paperCatalog:[],detectorImages:{}});
  assert.doesNotMatch(html,/getRegistrations\(|\.unregister\(|caches\.delete\(/);
  assert.match(html,/id="btnPreset" disabled/);
  assert.doesNotMatch(html,/getElementById\('btnPreset'\)\.addEventListener/);
  for(const key of ['gas_leak_response_db_embedded_json_v2','gas_leak_response_storage_embedded_json_v2','full_db'])assert.ok(html.includes(key));
 }
});
test('actual startup code: blank default never persists; original legacy read and hydration retained', async()=>{
 const html=sources[0];
 const take=(name,end)=>html.slice(html.indexOf(name),html.indexOf(end,html.indexOf(name)));
 const load=take('function loadDB(){','function loadImageElementFromFile(');
 const boot=take('async function bootstrapPersistentStorage(){','function unwrapStoredDB(');
 // Capture only the exact function, excluding following unrelated declarations if any.
 const exactBoot=boot.slice(0,boot.indexOf('\n}')+2);
 const legacy={gases:{DEMO:{detectors:['D-TEST'],papers:['T-TEST'],note:'synthetic'}}};
 let stored={},writes=0,hydrated=null,redraw=0;
 const ctx={LS_KEY:'gas_leak_response_db_embedded_json_v2',LEGACY_LS_KEYS:[],PRESET:{gases:{}},
 localStorage:{getItem:k=>stored[k]?JSON.stringify(stored[k]):null},
 normalizeDB:v=>v,unwrapStoredDB:v=>v,console,JSON,DB:null,
 saveLiteSnapshotToLocalStorage:()=>writes++,saveDB:async()=>writes++,
 loadDBFromIndexedDB:async()=>hydrated,refreshDatalists:()=>redraw++,renderTable:()=>redraw++,runSearch:()=>redraw++};
 vm.createContext(ctx);vm.runInContext(load+'\n'+exactBoot,ctx);
 assert.equal(JSON.stringify(ctx.loadDB()),'{"gases":{}}');
 await ctx.bootstrapPersistentStorage();assert.equal(writes,0);
 stored.gas_leak_response_db_embedded_json_v2=legacy;assert.equal(JSON.stringify(ctx.loadDB()),JSON.stringify(legacy));assert.equal(writes,0);
 hydrated=legacy;await ctx.bootstrapPersistentStorage();
 assert.equal(JSON.stringify(ctx.DB),JSON.stringify(legacy));assert.equal(redraw,3);assert.equal(writes,0);
});

test('illustrated SOP holds exact actual synthetic browser figures',()=>{
 const base=new URL('../site/',import.meta.url);
 const names=Object.entries({"01-source-empty.png": "51fb489dfaa6df01804b1e71472493247eb2b697b7df9c84298c4290635a97e9", "02-synthetic-query.png": "a64f3260616456eed8c23bd7696a60039c66199268f371cdddf53acf113f7f01", "03-synthetic-overview.png": "a1d2e59b37139fbdc973b87180c47241a7435c286ea5eedea80cfb5d72f93122"});
 assert.equal(names.length,3);
 for(const [name,sha] of names){
  const bytes=readFileSync(new URL('sop/assets/'+name,base));
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16),1100);assert.equal(bytes.readUInt32BE(20),900);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sha);
  assert.ok(readFileSync(new URL('sop/index.html',base),'utf8').includes('src="assets/'+name+'"'));
 }
});
