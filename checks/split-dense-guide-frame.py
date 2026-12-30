"""Use original full bitmap in 2 focused figures; no source image duplications."""
from pathlib import Path
import re
p=Path('site/sop/index.html');s=p.read_text();pattern=r'<figure class="shot-panel" data-figure="mobile-06-02".*?</figure>';m=re.search(pattern,s,re.S);f=m[0]
marks=re.findall(r'<span class="red-box"[^>]*></span>',f);captions=re.findall(r'<li data-instruction-for="[^"]+" data-number="\d+"><b>\d+\.</b>.*?</li>',f,re.S);assert len(marks)==len(captions)==5
groups=[('mobile-06-02',[0,1,4]),('mobile-06-04',[2,3])]
def make(id,ix):
 out=f.replace('data-figure="mobile-06-02"',f'data-figure="{id}"',1)
 mark=''.join(re.sub(r'data-number="\d+"',f'data-number="{i}"',marks[k],1) for i,k in enumerate(ix,1))
 out=re.sub(r'(<span class="red-box"[^>]*></span>)+',mark,out)
 cap=''.join(re.sub(r'data-number="\d+"><b>\d+\.</b>',f'data-number="{i}"><b>{i}.</b>',captions[k],1) for i,k in enumerate(ix,1))
 return re.sub(r'<figcaption class="figure-guidance"><ol>.*?</ol></figcaption>','<figcaption class="figure-guidance"><ol>'+cap+'</ol></figcaption>',out,flags=re.S)
p.write_text(s[:m.start()]+''.join(make(*g) for g in groups)+s[m.end():])
p=Path('site/sop/guide.css');s=p.read_text()
base=re.findall(r'\[data-figure="mobile-06-02"\] \.capture(?: img)?\{[^}]*\}',s)
old=re.findall(r'\[data-figure="mobile-06-02"\] \.red-box:nth-of-type\(\d+\)\{[^}]*\}',s);assert len(old)==5
s=re.sub(r'\[data-figure="mobile-06-02"\] \.red-box:nth-of-type\(\d+\)\{[^}]*\}\n?','',s)
for id,ix in groups:
 if id!='mobile-06-02':s+='\n'+'\n'.join(b.replace('mobile-06-02',id) for b in base)
 for i,k in enumerate(ix,1):s+='\n'+re.sub(r'nth-of-type\(\d+\)',f'nth-of-type({i})',old[k].replace('mobile-06-02',id))
p.write_text(s+'\n')
