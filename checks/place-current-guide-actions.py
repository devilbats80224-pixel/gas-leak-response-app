from pathlib import Path
import re,runpy,html,json
from PIL import Image
place=runpy.run_path('checks/place-action-labels.py')['place_labels']
short=['輸入氣體','查詢','核對結果','其他氣體','展開總覽','編輯資料','欄位管理','附圖管理','匯出設定','匯入備份','還原預設','清空查詢','查詢管理','套用氣體','選顯示欄','關閉管理','調整字體','重設字體','新增空列','取消編輯','儲存編輯','刪除列','輸入欄名','新增欄位','套用設定','拖曳排序','選輸入型','選背景色','清除顏色','刪除欄位','選欄位值','刪除欄位值','關閉管理','選照片欄','選照片項','選附件','關閉管理','選顯示欄','刪除圖片','勾選顯示','調整裁切','清除照片','縮小圖片','放大圖片','拖曳縮放','重設縮放','關閉檢視']
m=json.load(open('site/sop/assets/context-desktop.json'));keys=list(dict.fromkeys(x['control'] for v in m['records'] for x in v['marks']));assert len(keys)==len(short);mapping=dict(zip(keys,short))
for alias in ['輸入 1','輸入處','輸入 2','輸入 2 輸入處']:mapping[alias]='輸入氣體'
mapping.update({'關閉查詢設定':'關閉管理','新增資料列':'新增空列'})
fallback=[];total=0;css=[]
def markup(id,path,rects,labels,avoid=()):
 global total
 out='';large=len(rects)<=2;results=place(path,rects,labels,avoid,large=large);W,H=Image.open(path).size
 if large and any(b is None for b,_,_ in results):large=False;results=place(path,rects,labels,avoid)
 for i,(r,slot) in enumerate(zip(rects,results),1):
  b,line,word=slot;total+=1
  if b is None:
   fallback.append((id,i,word));x,y,w,h=r;side='left' if x+w/2<W/2 else 'right';yy=max(12,min(H-12,y+h/2))
   out+=f'<span class="adjacent-action side-action {side}" data-number="{i}">{word}</span>'
   css.append(f'[{id}] .adjacent-action[data-number="{i}"]{{top:{yy/H*100:.6f}%;}}')
  else:
   x,y,w,h=b;out+=f'<span class="adjacent-action" data-number="{i}">{word}</span>'
   css.append(f'[{id}] .adjacent-action[data-number="{i}"]{{left:{x/W*100:.6f}%;top:{y/H*100:.6f}%;width:{w/W*100:.6f}%;height:{h/H*100:.6f}%;font-size:{(13 if large else (9 if W<500 else 11))/W*100:.6f}cqw}}')
   if line:
    x,y,w,h=line;out+=f'<i class="action-leader" data-number="{i}"></i>';css.append(f'[{id}] .action-leader[data-number="{i}"]{{left:{x/W*100:.6f}%;top:{y/H*100:.6f}%;width:{w/W*100:.6f}%;height:{h/H*100:.6f}%}}')
 return out
s=Path('site/sop/index.html').read_text()
def inject(frag,add):
 return re.sub(r'</div><div class="image-action-strip">.*?</div></div><figcaption',add+'</div></div><figcaption',frag,flags=re.S)
def fig(m):
 frag=m[0];id=re.search(r'data-figure="([^"]+)"',frag)[1];src=re.search(r'<img src="([^"]+)"',frag)[1];marks=re.findall(r'data-control="([^"]+)" data-rect="([^"]+)" data-number="\d+" data-badge="([^"]+)" data-leader="([^"]+)"',frag)
 rects=[tuple(map(int,x[1].split(','))) for x in marks];avoid=[tuple(map(int,z.split(','))) for x in marks for z in x[2:] if z!='0,0,0,0']
 labels=[mapping.get(html.unescape(x[0]),html.unescape(x[0])[:4]) for x in marks]
 if id.startswith('mobile') or id=='desktop-06-02':
  compact={'輸入氣體':'輸入','核對結果':'核對','其他氣體':'其他','展開總覽':'展開','編輯資料':'編輯','欄位管理':'欄位','附圖管理':'附圖','匯出設定':'匯出','匯入備份':'匯入','還原預設':'還原','取消編輯':'取消','拖曳排序':'排序','選輸入型':'選型','選背景色':'選色','清除顏色':'清色','刪除欄位':'刪除','輸入欄名':'欄名','關閉管理':'關閉','選照片欄':'選欄','選照片項':'選項','選附件':'附件','選顯示欄':'顯示','刪除圖片':'刪圖','勾選顯示':'勾選','調整裁切':'裁切','清除照片':'清圖','關閉檢視':'關閉'};labels=[compact.get(x,x) for x in labels]
 return inject(frag,markup(f'data-figure="{id}"',Path('site/sop')/src,rects,labels,avoid))
s=re.sub(r'<figure class="shot-panel".*?</figure>',fig,s,flags=re.S)
for kind, (rects,labs) in {'open':([(369,168,112,24)],['開下載夾']),'selected':([(367,102,908,36),(1189,879,87,35)],['核對檔名','點開啟']),'confirm':([(514,135,119,25),(854,167,76,48)],['匯入成功','按確定']),'restored':([(207,320,170,53)],['核對結果'])}.items():
 id=f'native-{kind}';m=re.search(rf'<figure class="native-picker" id="{id}">.*?</figure>',s,re.S);frag=m[0];s=s.replace(frag,inject(frag,markup(f'id="{id}"',Path(f'site/sop/native-picker-assets/native-backup-{kind}.png'),rects,labs)))
for d in ('desktop','mobile'):
 m=json.load(open(f'site/sop/recycle-assets/recycle-{d}.json'));rects=[tuple(round(r[k]) for k in ('x','y','width','height')) for r in m['rects'].values()]
 a=re.search(rf'<figure class="recycle-step"><div class="annotation-frame recycle-frame-{d}">.*?</figure>',s,re.S);frag=a[0].replace('<figure class="recycle-step">',f'<figure class="recycle-step" data-recycle-figure="{d}">')
 frag=inject(frag,markup(f'data-recycle-figure="{d}"',Path('site/sop/recycle-assets')/m['filename'],rects,['還原','刪除'] if d=='mobile' else ['點還原','永久刪除']));s=s[:a.start()]+frag+s[a.end():]
Path('site/sop/index.html').write_text(s)
p=Path('site/sop/guide.css');p.write_text(p.read_text()+'\n.adjacent-action{position:absolute;z-index:3;color:#bc0018;background:#fff3f3;border:1px solid #d50000;border-radius:2px;font-weight:750;line-height:1;display:grid;place-items:center;white-space:nowrap;pointer-events:none;box-sizing:border-box}.action-leader{position:absolute;z-index:2;background:#d50000;pointer-events:none}.native-source-screen{container-type:inline-size}.side-action{transform:translateY(-50%);font-size:11px;height:19px;padding:1px 3px}.side-action.left{right:100%}.side-action.right{left:100%}\n'+'\n'.join(css)+'\n')
print('labels',total,'fallback',len(fallback),fallback)
