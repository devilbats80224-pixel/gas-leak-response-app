import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const numbers=(value,n)=>{const a=value.split(',').map(Number);assert.equal(a.length,n);assert.ok(a.every(Number.isSafeInteger));return a;};
export function verifyGuideSource(html,site,expectedSteps,expectedFigures){
 const steps=[...html.matchAll(/<section class="sop-step"[^>]*>([\s\S]*?)<\/section>/g)];
 assert.equal(steps.length,expectedSteps*2);
 const ids=new Set();let boxes=0;
 for(const [,step] of steps){
  const headings=[...step.matchAll(/<h4 class="device-label">(電腦操作|手機操作)<\/h4>/g)];assert.equal(headings.length,1);const expectedDevice=headings[0][1]==="電腦操作"?"desktop":"mobile";
  const figures=[...step.matchAll(/<figure class="shot-panel" data-figure="([^"]+)" data-device="(desktop|mobile)">([\s\S]*?)<\/figure>/g)];
  if(step.includes('目前公開預設未附 PDF'))assert.equal(figures.length,0);else assert.ok(figures.length>0&&figures.every(f=>f[2]===expectedDevice));
  for(const [,id,device,figure] of figures){
   assert.ok(!ids.has(id)&&id.startsWith(device+'-'));ids.add(id);
   const c=figure.match(/class="capture" data-crop="([^"]+)" data-source="([^"]+)"/);
   assert.ok(c, 'exact crop metadata for '+id);
   const [x,y,w,h]=numbers(c[1],4),[sw,sh]=numbers(c[2],2);
   assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=sw&&y+h<=sh);
   assert.deepEqual([x,y,w,h],[0,0,sw,sh],'full actual operation state '+id);
   const src=figure.match(/<img src="assets\/([a-z0-9-]+\.png)"/);
   assert.ok(src);const p=readFileSync(new URL('sop/assets/'+src[1],site));
   assert.equal(p.readUInt32BE(16),sw);assert.equal(p.readUInt32BE(20),sh);
   const marks=[...figure.matchAll(/class="red-box" data-control="([^"]+)" data-rect="([^"]+)" data-number="([^"]+)" data-badge="([^"]+)" data-leader="([^"]+)"([^>]*)>/g)];
   const overlaps=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
   const inside=a=>a[0]>=0&&a[1]>=0&&a[2]>=0&&a[3]>=0&&a[0]+a[2]<=sw&&a[1]+a[3]<=sh;
   const full=marks.map(m=>({rect:numbers(m[2],4),badge:numbers(m[4],4),leader:numbers(m[5],4),plain:/data-plain="true"/.test(m[6])}));
   for(const [i,m] of full.entries()){
    assert.equal(marks[i][3],String(i+1),'number maps to actual control '+id);
    if(m.plain){assert.deepEqual(m.badge,[0,0,0,0]);assert.deepEqual(m.leader,[0,0,0,0]);continue;}
    assert.ok(inside(m.badge)&&m.badge[2]>=12&&m.badge[3]>=12&&inside(m.leader),'visible number/leader within source '+id);
    for(const [j,o] of full.entries())if(i!==j){
     assert.ok(!overlaps(m.badge,o.rect)&&!overlaps(m.badge,o.badge)&&(!m.leader[2]||!m.leader[3]||!overlaps(m.leader,o.rect)),'number/leader does not cover another actual control '+id);
    }
   }
   assert.equal(marks.length,(figure.match(/class="red-box"/g)||[]).length,'every rectangle must name exact control '+id);
   assert.ok(marks.length>=1&&marks.length<=12,'one rectangle per named control '+id);
   const labels=new Set();
   for(const [,label,rect] of marks){
    assert.ok(label.trim()&&!labels.has(label));labels.add(label);
    const [rx,ry,rw,rh]=numbers(rect,4);
    assert.ok(rx>=x&&ry>=y&&rw>0&&rh>0&&rx+rw<=x+w&&ry+rh<=y+h,'rectangle contained by crop '+id);
    assert.ok(rw*rh<w*h,'whole-crop outline is not a control '+id);boxes++;
   }
  }
 }
 assert.equal(ids.size,expectedFigures);
 assert.ok(!/查看完整原始截圖|class="full-original"/.test(html));
 assert.ok(html.includes('<link rel="stylesheet" href="guide.css">'));assert.ok(!/\bstyle=|<style/i.test(html),'guide must work with inline CSS blocked');
 const css=readFileSync(new URL('sop/guide.css',site),'utf8');assert.ok(css.includes('outline:4px solid #f00020'));
 for(const id of ids)assert.ok(css.includes('[data-figure="'+id+'"] .capture{'));
 return {figures:ids.size,boxes};
}
