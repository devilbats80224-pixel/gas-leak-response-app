import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
export function verifyContextSource(html,site,expected){
 assert.ok(!/查看完整原始截圖|class="full-original"/.test(html),'context must appear inline, never require opening raw screenshot');
 const figures=[...html.matchAll(/<figure class="shot-panel"[^>]*>([\s\S]*?)<\/figure>/g)];let count=0;
 for(const device of ['desktop','mobile']){
  const manifest=JSON.parse(readFileSync(new URL('sop/assets/context-'+device+'.json',site),'utf8'));
  assert.equal(manifest.publicPresetOnly,true);assert.match(manifest.presetSHA,/^[0-9a-f]{64}$/);assert.equal(manifest.appHash,hash(readFileSync(new URL('index.html',site))));
  const controls=[],names=new Set();
  for(const e of manifest.records){
   assert.ok(e.filename.startsWith('context-'+device+'-')&&!names.has(e.filename));names.add(e.filename);
   const bytes=readFileSync(new URL('sop/assets/'+e.filename,site));
   assert.equal(hash(bytes),e.sha256);assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[e.width,e.height]);
   assert.ok(e.width>=375&&e.height>=600,'actual context viewport rather than isolated control crop');
   const found=figures.filter(f=>f[1].includes('src="assets/'+e.filename+'"'));const split=device==='mobile'&&e.state==='field-order';assert.equal(found.length,split?2:1);
   assert.ok(found.every(f=>f[1].includes('data-crop="0,0,'+e.width+','+e.height+'"')));
   assert.ok(e.marks.length>0);
   for(const [i,m] of e.marks.entries()){assert.ok(Array.isArray(m.sourceRect)&&m.sourceRect.length===4,'genuine full control bounding receipt');const [x,y,w,h]=m.rect,[sx,sy,sw,sh]=m.sourceRect;assert.ok(x<=sx&&y<=sy&&x+w>=sx+sw-.001&&y+h>=sy+sh-.001,'complete source control covered');if(!e.state.startsWith("main-"))controls.push(m.control);assert.ok(found.some(f=>f[1].includes('data-control="'+m.control+'" data-rect="'+m.rect.join(',')+'" data-number="'+(split?([1,2,1,2,3][i]):(i+1))+'"')));}
   assert.equal(found.reduce((n,f)=>n+(f[1].match(/class="red-box"/g)||[]).length,0),e.marks.length,'individual actual controls, never a broad group');
   count++;
  }
  assert.deepEqual(controls.sort(),[...expected].sort(),'all original controls preserved for '+device);
  assert.ok(manifest.records.some(e=>e.marks.length>=3),'related controls share actual context image');
  assert.ok(manifest.records.filter(e=>!e.state.startsWith('main-')).length<expected.length,'do not fragment each isolated control into separate screenshot');
 }
 return count;
}
