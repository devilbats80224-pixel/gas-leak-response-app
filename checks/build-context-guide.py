"""Rebuild illustrated guide only from unchanged original and genuine capture receipts."""
from pathlib import Path
import re, json, html, hashlib, runpy, math
from collections import OrderedDict
root=Path(__file__).resolve().parents[1]
site=root/'site'; assets=site/'sop/assets'; guide=site/'sop/index.html'; css=site/'sop/guide.css'
source=guide.read_text()
badge_positions=runpy.run_path(str(root/'checks/guide-annotation.py'))['badge_positions']
states={1:['main-start'],2:['main-result','main-other'],3:['main-overview','main-management'],4:['query-actions','query-display'],5:['overview-actions','overview-row'],6:['field-create','field-order','field-values'],7:['photo-selection','photo-actions'],8:[],9:['image-viewer']}
meta={d:json.loads((assets/f'context-{d}.json').read_text()) for d in ('desktop','mobile')}
for d,m in meta.items():
    assert m['publicPresetOnly'] and m['appHash']==hashlib.sha256((site/'index.html').read_bytes()).hexdigest()
    for e in m['records']:
        assert hashlib.sha256((assets/e['filename']).read_bytes()).hexdigest()==e['sha256']
style=css.read_text().split('[data-figure=',1)[0].split('\n.step-grid{display:flex',1)[0]
style=re.sub(r'[^\n]*\.recycle-[^\n]*\n','',style)
style=re.sub(r'\.full-original\{[^}]+\}','',style)
style+='\n.figure-guidance{margin:.65rem auto 1.15rem;color:#273448}.figure-guidance ol{list-style:none;padding:0;margin:0;display:grid;gap:.38rem}.figure-guidance li{padding:.3rem .55rem;border-left:3px solid #c40018;line-height:1.5}.figure-guidance b{color:#bd0018}.figure-guidance strong{color:#172b40}.device-panel[data-guide-device=\"mobile\"] .figure-guidance{max-width:390px}.step-grid{display:flex;flex-direction:column;gap:0}.device-panel{width:100%}.device-panel[data-guide-device="mobile"] .capture{margin-inline:auto}.device-panel[data-guide-device="mobile"] figcaption{max-width:390px;margin-inline:auto}.mark-key{display:flex;flex-wrap:wrap;gap:.3rem .8rem;font-size:.93rem;line-height:1.5}.mark-key b{color:#b70019}.capture{container-type:inline-size}.red-box::before{content:attr(data-number);position:absolute;left:var(--badge-x);top:var(--badge-y);width:var(--badge-w);height:var(--badge-h);display:grid;place-items:center;font:bold var(--badge-font)/1 system-ui,sans-serif;color:white;background:#f00020;border:1px solid white;border-radius:3px;white-space:nowrap;box-sizing:border-box}.red-box::after{content:"";position:absolute;display:block;background:#f00020;left:var(--leader-x);top:var(--leader-y);width:var(--leader-w);height:var(--leader-h)}@media(max-width:780px){.step-grid{display:flex}.device-panel[data-guide-device="mobile"]{order:-1}}\n'
# Each instruction follows its exact numbered control on the same image.
# Preset examples are read-only; destructive controls explicitly state consequences.
instructions={
'輸入 1 輸入處':'輸入目前公開預設的氣體 HNO3，或自己的核准氣體名稱。',
'輸入 1':'輸入目前公開預設的氣體 HNO3，或自己的核准氣體名稱。',
'查詢':'按下查詢，等待對應資料卡片顯示。',
'查詢結果：氣體、偵測器、CLPX 紙帶與備註':'核對 HNO3 的既有氣體、偵測器、紙帶及備註；這不是現場判斷。',
'可量測其他氣體':'點開只查看已登錄可量測的其他氣體；需要時再收合。',
'展開資料總覽':'有維護或備份需要時才點開，平常查詢不必進入。',
'編輯資料總覽':'先備份，再進入既有資料的編輯畫面。',
'欄位管理':'點開後可新增欄位、排序、改輸入類型與背景色。',
'照片與檔案管理':'按下並選擇要維護附件的欄位及對應項目。',
'匯出完整設定(JSON)':'修改資料前，先將完整本機設定下載作為備份。',
'匯入並覆蓋':'僅在確認備份及覆蓋範圍後，才選擇要還原的 JSON。',
'還原預設':'會影響本機自訂資料；先備份並確認確實要還原。',
'清空查詢 ↻':'清除這次查詢輸入，不會增刪資料庫紀錄。',
'查詢管理':'點開顯示設定，再選擇實際要調整的氣體。',
'套用氣體':'畫面示例已選 HNO3；每種氣體可獨立設定。',
'查詢顯示欄位':'勾選想看到的欄位，只改顯示、不刪除原始資料。',
'查詢結果字體大小':'左右拖曳滑桿調整查詢文字大小。',
'重設字體':'按下便恢復原本字體比例，不修改內容。',
'關閉查詢管理':'檢查這次選擇後關閉，回到查詢畫面。',
'新增空白列':'按下新增一列，再依核准來源填入欄位。',
'取消編輯':'若不想保留本次草稿，按取消後返回原資料。',
'儲存總覽編輯':'已核對新增或修改內容後，才按下儲存。',
'刪除總覽列':'只刪除確定選錯的列；自行新增資料可在回收區還原。',
'新增欄位名稱':'填入自己需要的欄位名稱，核對後再新增。',
'新增欄位':'按下將新欄位加入清單，可繼續調整位置與型別。',
'套用欄位設定':'確認欄名、排序、輸入方式及顏色後按下套用。',
'拖曳欄位排序':'按住左側≡直接拖曳到新位置；也可用方向鍵。',
'欄位輸入方式':'每欄獨立選文字或勾選；氣體固定為文字，原始值保留。',
'背景色':'點色塊選自己想要的背景色。示例禁水性為原有藍色、發火性為紅色；顏色不代表新安全判斷。',
'清除背景色':'點色塊旁×恢復無色，不會刪除欄位或原始內容。',
'刪除欄位':'只移除不再需要的欄位；不要為了隱藏顯示而刪欄。',
'欄位內容下拉選擇':'先選定真正要移除的既有項目，核對名稱。',
'刪除所選欄位內容':'確認後才刪選定內容；氣體選項會移除整筆紀錄。',
'關閉欄位管理':'確認欄位設定已套用後，點關閉回到資料總覽。',
'照片管理欄位':'先選附圖所屬欄位；這裡以既有偵測器為例。',
'照片管理項目':'再選該欄既有偵測器，確認畫面實際項目。',
'照片顯示欄位設定':'選擇該欄圖片的呈現方式，只改顯示。',
'選擇本機圖片／附件':'確認要新增的目標後才選自己核准的檔案。',
'關閉照片管理':'確認附件所屬項目及設定後，點關閉。',
'刪除單張圖片':'只有確認該張圖片不需要時才刪除。',
'圖片顯示勾選':'取消勾選可隱藏這張圖，不等於刪除檔案。',
'圖片裁切範圍':'拖曳裁切框確認想顯示的部分，原圖仍保留。',
'清除目前項目全部照片':'確定需要清除此項目所有圖片才操作，先備份。',
'圖片縮小':'按下縮小目前圖片，方便看整體。',
'圖片放大':'按下放大想看清楚的局部內容。',
'圖片縮放滑桿':'拖曳滑桿調整目前圖片的放大比例。',
'圖片縮放重設':'按下重設以回到原本顯示比例。',
'關閉圖片檢視':'關閉放大檢視，回到原本查詢結果。',
}
rules=[]; seen=set(); count=0
def figure(num,d,j,e):
    global count
    count+=1; name=e['filename']; w,h=e['width'],e['height']; id=f'{d}-{num:02}-{j:02}'
    marks=e['marks']
    labels=[m['control'] for m in marks]
    assert len(labels)==len(set(labels)) and labels
    title=html.escape('、'.join(labels))
    out=f'<figure class="shot-panel" data-figure="{id}" data-device="{d}"><div class="annotation-frame"><div class="capture" data-crop="0,0,{w},{h}" data-source="{w},{h}"><img src="assets/{name}" alt="{title}">'
    rules.append(f'[data-figure="{id}"] .capture{{--crop-width:{w}px;--crop-ratio:{w}/{h}}}\n[data-figure="{id}"] .capture img{{width:100%;left:0%;top:0%}}')
    badges=badge_positions(assets/name,[m['rect'] for m in marks])
    for k,m in enumerate(marks,1):
        x,y,rw,rh=m['rect']
        assert x>=0 and y>=0 and x+rw<=w and y+rh<=h
        (bx,by,bw,bh),(lx,ly,lw,lh)=badges[k-1]
        out+=f'<span class="red-box" data-control="{html.escape(m["control"])}" data-rect="{x},{y},{rw},{rh}" data-number="{k}" data-badge="{bx},{by},{bw},{bh}" data-leader="{lx},{ly},{lw},{lh}" aria-hidden="true"'+'></span>'
        rules.append(f'[data-figure="{id}"] .red-box:nth-of-type({k}){{left:{x/w*100:.6f}%;top:{y/h*100:.6f}%;width:{rw/w*100:.6f}%;height:{rh/h*100:.6f}%;--badge-x:{(bx-x)/rw*100:.6f}%;--badge-y:{(by-y)/rh*100:.6f}%;--badge-w:{bw/rw*100:.6f}%;--badge-h:{bh/rh*100:.6f}%;--badge-font:{12/w*100:.6f}cqw;--leader-x:{(lx-x)/rw*100:.6f}%;--leader-y:{(ly-y)/rh*100:.6f}%;--leader-w:{lw/rw*100:.6f}%;--leader-h:{lh/rh*100:.6f}%}}')
    out+='</div><div class="image-action-strip">'+''.join(f'<span class="image-action" data-action-for="{html.escape(label)}" data-number="{k}"><b>{k}</b> {html.escape(instructions[label])}</span>' for k,label in enumerate(labels,1))+'</div></div><figcaption class="figure-guidance"><ol>' +''.join(f'<li data-instruction-for="{html.escape(label)}" data-number="{k}"><b>{k}.</b> <strong>{html.escape(label)}</strong>：{html.escape(instructions[label])}</li>' for k,label in enumerate(labels,1))+'</ol></figcaption></figure>'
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
counter=iter(range(1,10))
source=re.sub(r'<section class="sop-step">.*?</section>',rewrite,source,flags=re.S)
source=source.replace('紅框只標示當步驟的實際操作位置。局部畫面直接顯示於手機寬度；原始合成截圖未改動，可另開完整原圖。','同一個實際操作畫面集中標示相關控制；依紅框編號和下方說明操作。電腦與手機畫面均直接顯示，不需另開圖片。')
assert '查看完整原始截圖' not in source and len(seen)==sum(len(v['records']) for v in meta.values())
footer=re.search(r'(<p[^>]*>圖示取自.*?</p>\s*<p[^>]*>.*?下載自含單檔 HTML.*?</p>)\s*(?=<h2[^>]*>功能與按鈕詳解)',source,re.S)
if footer:
    source=source[:footer.start()]+source[footer.end():]
    source=source.replace('</main>',footer.group(1)+'\n</main>') if '</main>' in source else source.replace('</body>',footer.group(1)+'\n</body>')
assert source.index('功能與按鈕詳解')<source.index('下載自含單檔 HTML')
# Recycle actions also use the current captured rectangles, not old hard-coded CSS.
recycle_style='.recycle-guide{padding:1rem;background:#fff;border-radius:12px}.recycle-capture{position:relative;width:100%;margin:0 auto}.recycle-capture img{display:block;width:100%;height:auto}.recycle-capture{container-type:inline-size}.recycle-step{margin:0 auto 1.2rem}.recycle-capture span{position:absolute;outline:3px solid #d50000;box-sizing:border-box;pointer-events:none}.recycle-capture span::before{content:attr(data-number);position:absolute;display:grid;place-items:center;left:var(--bx);top:var(--by);width:var(--bw);height:var(--bh);font:bold var(--bf)/1 system-ui,sans-serif;color:#fff;background:#d50000;border:1px solid white;border-radius:3px}.recycle-capture span::after{content:"";position:absolute;background:#d50000;left:var(--lx);top:var(--ly);width:var(--lw);height:var(--lh)}.recycle-mobile{max-width:390px}.recycle-desktop{max-width:1100px}\n'
for d in ('desktop','mobile'):
    base=site/'sop/recycle-assets'
    m=json.loads((base/f'recycle-{d}.json').read_text())
    assert m['appHash']==hashlib.sha256((site/'index.html').read_bytes()).hexdigest()
    assert m['sha256']==hashlib.sha256((base/m['filename']).read_bytes()).hexdigest()
    w,h=m['viewport']['width'],m['viewport']['height']
    rects=[(math.floor(r['x']),math.floor(r['y']),math.ceil(r['x']+r['width'])-math.floor(r['x']),math.ceil(r['y']+r['height'])-math.floor(r['y'])) for r in m['rects'].values()]
    placements=badge_positions(base/m['filename'],rects)
    for (k,r),((bx,by,bw,bh),(lx,ly,lw,lh)) in zip(m['rects'].items(),placements):
        x,y,rw,rh=r['x'],r['y'],r['width'],r['height']
        assert x>=0 and y>=0 and x+rw<=w+1 and y+rh<=h+1
        recycle_style+=f".recycle-{d} .recycle-{k}{{left:{100*x/w:.6f}%;top:{100*y/h:.6f}%;width:{100*rw/w:.6f}%;height:{100*rh/h:.6f}%;--bx:{100*(bx-x)/rw:.6f}%;--by:{100*(by-y)/rh:.6f}%;--bw:{100*bw/rw:.6f}%;--bh:{100*bh/rh:.6f}%;--bf:{1200/w:.6f}cqw;--lx:{100*(lx-x)/rw:.6f}%;--ly:{100*(ly-y)/rh:.6f}%;--lw:{100*lw/rw:.6f}%;--lh:{100*lh/rh:.6f}%}}\n"
# Recycle frames preserve the same original actual marks and visible red action words.
for d in ('desktop','mobile'):
    pattern=rf'(<figure class="recycle-step">)(<div class="recycle-capture recycle-{d}">.*?</div>)(<figcaption class="figure-guidance">)'
    strip='<div class="image-action-strip"><span class="image-action"><b>1</b> 誤刪先點還原</span><span class="image-action"><b>2</b> 確認不要才永久刪除</span></div>'
    source,n=re.subn(pattern,lambda m:m[1]+'<div class="annotation-frame recycle-frame-'+d+'">'+m[2]+strip+'</div>'+m[3],source,flags=re.S)
    assert n==1 or ('recycle-frame-'+d) in source
style+='\n.annotation-frame{outline:2px solid #b50018;border-radius:6px;max-width:1100px;margin-inline:auto;background:#fff3f3}.device-panel[data-guide-device="mobile"] .annotation-frame,.recycle-frame-mobile{max-width:390px}.annotation-frame .capture{margin:0}.image-action-strip{display:flex;flex-wrap:wrap;gap:.45rem 1rem;border-top:2px solid #b50018;padding:.65rem .75rem;color:#b50018;font-size:1rem;font-weight:750;line-height:1.5;background:#fff3f3}.image-action{display:inline-flex;align-items:flex-start;gap:.35rem}.image-action b{display:grid;place-items:center;flex:0 0 22px;height:22px;border-radius:50%;color:#fff;background:#c40018;line-height:1}\n'
guide.write_text(source);css.write_text(recycle_style+style+'\n.red-box[data-plain="true"]::before,.red-box[data-plain="true"]::after{display:none!important}\n'+'\n'.join(rules)+'\n')
print('context figures',count)
