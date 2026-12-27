import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
// Actual source-control crop on isolated synthetic pages only. No new app code or data.
export function appendixCapture(page,site,device){
 const dir=process.env.SOP_APPENDIX_CAPTURE_DIR, records=[];
 const capture=async(name,control,locator)=>{
  assert.match(name,/^[a-z0-9-]+$/);assert.ok(control&&typeof control==='string');
  await locator.waitFor({state:'visible'});assert.equal(await locator.count(),1);
  if(!dir)return;
  await locator.scrollIntoViewIfNeeded();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const g=await locator.evaluate(e=>{
   let r=e.getBoundingClientRect(),portion='whole';const vw=innerWidth,vh=innerHeight;
   // Use exact printed label for controls whose empty background spans the page.
   if(r.width>vw-16||r.width>470){
    if(['INPUT','SELECT','TEXTAREA'].includes(e.tagName)){r={left:r.left,top:r.top,right:Math.min(r.right,r.left+Math.min(320,vw-12)),bottom:r.bottom};portion='left-input';}
    else{const range=document.createRange();range.selectNodeContents(e);const text=range.getBoundingClientRect();if(text.width>0&&text.width<Math.min(vw-16,470)&&text.height>0){r=text;portion='label';}}
   }
   const l=Math.max(2,Math.floor(r.left-3)),t=Math.max(2,Math.floor(r.top-3)),rr=Math.min(vw-2,Math.ceil(r.right+3)),bb=Math.min(vh-2,Math.ceil(r.bottom+3));
   if(rr-l<7||bb-t<7||rr-l>Math.min(vw,500))return null;
   const w=Math.min(vw,Math.max(Math.min(vw,350),rr-l+44)),h=Math.min(vh,Math.max(170,bb-t+100));
   const x=Math.max(0,Math.min(vw-w,Math.floor((l+rr-w)/2))),y=Math.max(0,Math.min(vh-h,Math.floor((t+bb-h)/2)));
   return {clip:{x,y,width:w,height:h},rect:[l-x,t-y,rr-l,bb-t],portion};
  });
  assert.ok(g,'exact visible control crop '+name);
  const filename='appendix-'+device+'-'+name+'.png';mkdirSync(dir,{recursive:true});
  const bytes=await page.screenshot({path:resolve(dir,filename),clip:g.clip,scale:'css',animations:'disabled'});
  const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
  assert.deepEqual([width,height],[g.clip.width,g.clip.height]);assert.ok(g.rect[0]+g.rect[2]<=width&&g.rect[1]+g.rect[3]<=height);
  records.push({filename,control,width,height,rect:g.rect,portion:g.portion,sha256:createHash('sha256').update(bytes).digest('hex')});
 };
 const finish=()=>{if(!dir)return;assert.ok(records.length);writeFileSync(resolve(dir,'appendix-'+device+'.json'),JSON.stringify({syntheticOnly:true,appHash:createHash('sha256').update(readFileSync(resolve(site,'index.html'))).digest('hex'),records},null,2)+'\n');};
 return {capture,finish};
}
