import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
// Each photo shows one genuinely visible application state. Related marks share
// the frame when visible together; an actual scroll creates a separate section.
export function contextualCapture(page,site,device,publicPreset=null){
 const dir=process.env.SOP_CONTEXT_CAPTURE_DIR,records=[];
 const group=async(name,targets)=>{
  if(!dir||process.env.SOP_CONTEXT_STATES&&!process.env.SOP_CONTEXT_STATES.split(",").includes(name))return;
  assert.match(name,/^[a-z0-9-]+$/);const pending=[...targets];
  while(pending.length){
   const [first,locator,passive]=pending[0];await locator.waitFor({state:'visible'});if(passive)await locator.locator(passive).first().scrollIntoViewIfNeeded();else{await locator.scrollIntoViewIfNeeded();if(await locator.evaluate(e=>!!e.closest('#fieldDeleteModal .modal-card,#photoModal .modal-card')))await locator.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest'}));}
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const marks=[];
   for(const [control,target,passiveChildren] of [...pending]){
    assert.equal(await target.count(),1);
    const rect=await target.evaluate((e,passiveChildren)=>{
     let r=e.getBoundingClientRect();const vw=innerWidth,vh=innerHeight;
     if(passiveChildren){const boxes=[...e.querySelectorAll(passiveChildren)].map(x=>x.getBoundingClientRect());if(!boxes.length||boxes.some(b=>b.width<=0||b.height<=0))return null;
      const left=Math.min(...boxes.map(b=>b.left)),top=Math.min(...boxes.map(b=>b.top)),right=Math.max(...boxes.map(b=>b.right)),bottom=Math.max(...boxes.map(b=>b.bottom));r={left,top,right,bottom,width:right-left,height:bottom-top};}
     // Full actionable DOM control, never an arbitrary text/left crop.
     // If the complete rect is outside the actual viewport, scroll or hold.
     if(r.left<0||r.top<0||r.right>vw||r.bottom>vh)return null;
     const clip=[0,0,vw,vh];
     for(let a=e.parentElement;a;a=a.parentElement){
      const c=getComputedStyle(a),b=a.getBoundingClientRect();
      if(/auto|scroll|hidden|clip|overlay/.test(c.overflowX)){clip[0]=Math.max(clip[0],b.left+a.clientLeft);clip[2]=Math.min(clip[2],b.left+a.clientLeft+a.clientWidth);}
      if(/auto|scroll|hidden|clip|overlay/.test(c.overflowY)){clip[1]=Math.max(clip[1],b.top+a.clientTop);clip[3]=Math.min(clip[3],b.top+a.clientTop+a.clientHeight);}
      // A fixed viewport modal is out of the document scroll flow. Do not
      // intersect the body's scrolled/overflow-hidden client rectangle if
      // this exact modal has no ancestor establishing a fixed containing block.
      if(c.position==='fixed'&&a.classList.contains('modal')&&Math.abs(b.left)<.01&&Math.abs(b.top)<.01&&Math.abs(b.right-vw)<.01&&Math.abs(b.bottom-vh)<.01){
       let viewportRoot=true;for(let n=a.parentElement;n;n=n.parentElement){const q=getComputedStyle(n);
        if(q.transform!=='none'||q.perspective!=='none'||q.filter!=='none'||(q.backdropFilter&&q.backdropFilter!=='none')||/layout|paint|strict|content/.test(q.contain)||/transform|perspective|filter|contain/.test(q.willChange)||q.contentVisibility==='auto'||(q.containerType&&q.containerType!=='normal')){viewportRoot=false;break;}}
       if(viewportRoot)break;
      }
     }
     if(r.left<clip[0]-.01||r.top<clip[1]-.01||r.right>clip[2]+.01||r.bottom>clip[3]+.01)return null;
     const l=Math.max(0,Math.floor(r.left-3)),t=Math.max(0,Math.floor(r.top-3)),rr=Math.min(vw,Math.ceil(r.right+3)),b=Math.min(vh,Math.ceil(r.bottom+3));
     if(l<0||t<0||rr>vw||b>vh||rr-l<7||b-t<7)return null;
     const hitOwn=(x,y)=>{const h=document.elementFromPoint(x,y);return !!h&&(e.contains(h)||h.contains(e));};
     if(!passiveChildren&&!hitOwn(r.left+r.width/2,r.top+r.height/2))return null;
     return {rect:[l,t,rr-l,b-t],sourceRect:[r.left,r.top,r.right-r.left,r.bottom-r.top],clipRect:clip,hitCenterVerified:passiveChildren?null:true,hitInnerCorners:passiveChildren?null:[.25,.75].flatMap(x=>[.25,.75].map(y=>hitOwn(r.left+r.width*x,r.top+r.height*y)))};
    },passiveChildren);
    if(rect){marks.push({control,...rect,...(passiveChildren?{passive:true}: {})});pending.splice(pending.findIndex(v=>v[0]===control),1);}
   }
   if(!marks.some(v=>v.control===first)){
    const d=await locator.evaluate(e=>{const r=e.getBoundingClientRect(),m=e.closest('.modal-card'),q=m?.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {rect:[r.left,r.top,r.width,r.height],viewport:[innerWidth,innerHeight],modal:q?[q.left,q.top,q.width,q.height,m.scrollTop,m.clientHeight]:null,hit:h?.id||h?.tagName||null,ancestorClips:[...function*(){for(let n=e.parentElement;n;n=n.parentElement){const q=getComputedStyle(n),b=n.getBoundingClientRect();if(/auto|scroll|hidden|clip|overlay/.test(q.overflowX+' '+q.overflowY))yield [n.id||n.tagName,q.position,b.left,b.top,n.clientWidth,n.clientHeight];}}()]};});
    assert.fail('actual visible source control '+first+' '+JSON.stringify(d));
   }
   const filename='context-'+device+'-'+name+'-'+String(records.length+1).padStart(2,'0')+'.png';
   mkdirSync(dir,{recursive:true});const bytes=await page.screenshot({path:resolve(dir,filename),scale:'css',animations:'disabled'});
   const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
   for(const {rect:[x,y,w,h]} of marks)assert.ok(x>=0&&y>=0&&x+w<=width&&y+h<=height);
   records.push({filename,state:name,width,height,marks,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
 };
 const finish=()=>{if(!dir)return;assert.ok(records.length);writeFileSync(resolve(dir,'context-'+device+'.json'),JSON.stringify({...(publicPreset?{publicPresetOnly:true,presetSHA:publicPreset}:{syntheticOnly:true}),appHash:createHash('sha256').update(readFileSync(resolve(site,'index.html'))).digest('hex'),records},null,2)+'\n');};
 return {group,finish};
}
