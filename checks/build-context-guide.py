"""Rebuild illustrated guide only from unchanged original and genuine capture receipts."""
from pathlib import Path
import re, json, html, hashlib, runpy
from collections import OrderedDict
root=Path(__file__).resolve().parents[1]
site=root/'site'; assets=site/'sop/assets'; guide=site/'sop/index.html'; css=site/'sop/guide.css'
source=guide.read_text()
badge_positions=runpy.run_path(str(root/'checks/guide-annotation.py'))['badge_positions']
states={1:['main-start'],2:['main-result','main-other'],3:['main-overview','main-management'],4:['query-actions','query-display'],5:['overview-actions','overview-row'],6:['field-create','field-order','field-values'],7:['photo-selection','photo-actions'],8:[],9:['image-viewer'],10:['field-display']}
meta={d:json.loads((assets/f'context-{d}.json').read_text()) for d in ('desktop','mobile')}
for d,m in meta.items():
    assert m['publicPresetOnly'] and m['appHash']==hashlib.sha256((site/'index.html').read_bytes()).hexdigest()
    for e in m['records']:
        assert hashlib.sha256((assets/e['filename']).read_bytes()).hexdigest()==e['sha256']
style=css.read_text().split('[data-figure=',1)[0].split('\n.step-grid{display:flex',1)[0]
style=re.sub(r'[^\n]*\.recycle-[^\n]*\n','',style)
style=re.sub(r'\.full-original\{[^}]+\}','',style)
style+='\n.step-grid{display:flex;flex-direction:column;gap:0}.device-panel{width:100%}.device-panel[data-guide-device="mobile"] .capture{margin-inline:auto}.device-panel[data-guide-device="mobile"] figcaption{max-width:390px;margin-inline:auto}.mark-key{display:flex;flex-wrap:wrap;gap:.3rem .8rem;font-size:.93rem;line-height:1.5}.mark-key b{color:#b70019}.capture{container-type:inline-size}.red-box::before{content:attr(data-number);position:absolute;left:var(--badge-x);top:var(--badge-y);width:var(--badge-w);height:var(--badge-h);display:grid;place-items:center;font:bold var(--badge-font)/1 system-ui,sans-serif;color:white;background:#f00020;border:1px solid white;border-radius:3px;white-space:nowrap;box-sizing:border-box}.red-box::after{content:"";position:absolute;display:block;background:#f00020;left:var(--leader-x);top:var(--leader-y);width:var(--leader-w);height:var(--leader-h)}@media(max-width:780px){.step-grid{display:flex}.device-panel[data-guide-device="mobile"]{order:-1}}\n'
rules=[]; seen=set(); count=0
def figure(num,d,j,e):
    global count
    count+=1; name=e['filename']; w,h=e['width'],e['height']; id=f'{d}-{num:02}-{j:02}'
    marks=e['marks']
    grouped=e['state']=='main-management' and len(marks)>1
    if grouped:
        left=min(m['rect'][0] for m in marks);top=min(m['rect'][1] for m in marks)
        right=max(m['rect'][0]+m['rect'][2] for m in marks);bottom=max(m['rect'][1]+m['rect'][3] for m in marks)
        marks=[{'control':'資料總覽管理區：修改與備份','rect':[left,top,right-left,bottom-top],'passive':True}]
    labels=[m['control'] for m in marks]
    assert len(labels)==len(set(labels)) and labels
    title=html.escape('、'.join(labels))
    out=f'<figure class="shot-panel" data-figure="{id}" data-device="{d}"><div class="capture" data-crop="0,0,{w},{h}" data-source="{w},{h}"><img src="assets/{name}" alt="{title}">'
    rules.append(f'[data-figure="{id}"] .capture{{--crop-width:{w}px;--crop-ratio:{w}/{h}}}\n[data-figure="{id}"] .capture img{{width:100%;left:0%;top:0%}}')
    plain=len(marks)==1 or any(m.get('passive') for m in marks)
    badges=[((0,0,0,0),(0,0,0,0))]*len(marks) if plain else badge_positions(assets/name,[m['rect'] for m in marks])
    for k,m in enumerate(marks,1):
        x,y,rw,rh=m['rect']
        assert x>=0 and y>=0 and x+rw<=w and y+rh<=h
        (bx,by,bw,bh),(lx,ly,lw,lh)=badges[k-1]
        out+=f'<span class="red-box" data-control="{html.escape(m["control"])}" data-rect="{x},{y},{rw},{rh}" data-number="{k}" data-badge="{bx},{by},{bw},{bh}" data-leader="{lx},{ly},{lw},{lh}" aria-hidden="true"'+(' data-plain="true"' if plain else '')+(' data-group="main-management"' if grouped else '')+'></span>'
        rules.append(f'[data-figure="{id}"] .red-box:nth-of-type({k}){{left:{x/w*100:.6f}%;top:{y/h*100:.6f}%;width:{rw/w*100:.6f}%;height:{rh/h*100:.6f}%;--badge-x:{(bx-x)/rw*100:.6f}%;--badge-y:{(by-y)/rh*100:.6f}%;--badge-w:{bw/rw*100:.6f}%;--badge-h:{bh/rh*100:.6f}%;--badge-font:{12/w*100:.6f}cqw;--leader-x:{(lx-x)/rw*100:.6f}%;--leader-y:{(ly-y)/rh*100:.6f}%;--leader-w:{lw/rw*100:.6f}%;--leader-h:{lh/rh*100:.6f}%}}')
    out+='</div><figcaption class="mark-key">'+''.join(f'<span>{html.escape(label)}</span>' if plain else f'<span><b>{k}.</b> {html.escape(label)}</span>' for k,label in enumerate(labels,1))+'</figcaption></figure>'
    return out
def panel(num,d,panel):
    entries=[v for v in meta[d]['records'] if v['state'] in states[num]]
    if num==8:
        assert not entries
        return panel[:panel.index('</h4>')+5]+'<p>目前公開預設未附 PDF；有自己的核准附件時才會出現頁面控制。</p></div>'
    assert entries
    for e in entries:
        assert e['filename'] not in seen;seen.add(e['filename'])
    heading=panel[:panel.index('</h4>')+5]
    return heading+''.join(figure(num,d,k,e) for k,e in enumerate(entries,1))+'</div>'
def rewrite(match):
    num=next(counter); s=match.group(0)
    for d in ('desktop','mobile'):
        regex=rf'<div class="device-panel" data-guide-device="{d}">.*?</figure></div>'
        if num==8 and '目前公開預設未附 PDF' in s:
            regex=rf'<div class="device-panel" data-guide-device="{d}">.*?</h4><p>目前公開預設未附 PDF；有自己的核准附件時才會出現頁面控制。</p></div>'
        s,n=re.subn(regex,lambda m:panel(num,d,m.group(0)),s,flags=re.S);assert n==1,(num,d)
    return s
counter=iter(range(1,11))
source=re.sub(r'<section class="sop-step">.*?</section>',rewrite,source,flags=re.S)
source=source.replace('紅框只標示當步驟的實際操作位置。局部畫面直接顯示於手機寬度；原始合成截圖未改動，可另開完整原圖。','同一個實際操作畫面集中標示相關控制；依紅框編號和下方說明操作。電腦與手機畫面均直接顯示，不需另開圖片。')
assert '查看完整原始截圖' not in source and len(seen)==sum(len(v['records']) for v in meta.values())
footer=re.search(r'(<p[^>]*>圖示取自.*?</p>\s*<p[^>]*>.*?下載自含單檔 HTML.*?</p>)\s*(?=<h2[^>]*>功能與按鈕詳解)',source,re.S)
if footer:
    source=source[:footer.start()]+source[footer.end():]
    source=source.replace('</main>',footer.group(1)+'\n</main>') if '</main>' in source else source.replace('</body>',footer.group(1)+'\n</body>')
assert source.index('功能與按鈕詳解')<source.index('下載自含單檔 HTML')
# Recycle actions also use the current captured rectangles, not old hard-coded CSS.
recycle_style='.recycle-guide{padding:1rem;background:#fff;border-radius:12px}.recycle-capture{position:relative;width:100%;margin:0 auto}.recycle-capture img{display:block;width:100%;height:auto}.recycle-capture span{position:absolute;border:3px solid #d50000;box-sizing:border-box;pointer-events:none}.recycle-mobile{max-width:390px}.recycle-desktop{max-width:1100px}\n'
for d in ('desktop','mobile'):
    base=site/'sop/recycle-assets'
    m=json.loads((base/f'recycle-{d}.json').read_text())
    assert m['appHash']==hashlib.sha256((site/'index.html').read_bytes()).hexdigest()
    assert m['sha256']==hashlib.sha256((base/m['filename']).read_bytes()).hexdigest()
    w,h=m['viewport']['width'],m['viewport']['height']
    for k,r in m['rects'].items():
        assert r['x']>=0 and r['y']>=0 and r['x']+r['width']<=w+1 and r['y']+r['height']<=h+1
        recycle_style+=f".recycle-{d} .recycle-{k}{{left:{100*r['x']/w:.6f}%;top:{100*r['y']/h:.6f}%;width:{100*r['width']/w:.6f}%;height:{100*r['height']/h:.6f}%}}\n"
guide.write_text(source);css.write_text(recycle_style+style+'\n.red-box[data-plain="true"]::before,.red-box[data-plain="true"]::after{display:none!important}\n'+'\n'.join(rules)+'\n')
print('context figures',count)
