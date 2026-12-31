import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=()=>readFileSync(new URL('../site/sop/index.html',import.meta.url),'utf8');
const assertTopicImageCount=images=>assert.ok(images.length>=1&&images.length<=3,'desktop operation topic may contain 1–3 readable images');
test('published guide has desktop operation topics with numbered instructions before one to three actual images, no phone screenshots',()=>{
 const s=html();
 assert.doesNotMatch(s,/<img\b[^>]*src="[^"]*mobile[^"]*"/iu);
 assert.doesNotMatch(s,/<h4[^>]*>手機操作/);
 const phone=readFileSync(new URL('../site/sop/mobile.html',import.meta.url),'utf8');
 assert.doesNotMatch(phone,/<img\b[^>]*src="[^"]*desktop[^"]*"/iu);
 assert.match(phone,/手機版<\/a>/);assert.match(phone,/class="guide-toc"/);assert.match(s,/class="guide-toc"/);
 const topics=[...s.matchAll(/<article class="desktop-topic">([\s\S]*?)<\/article>/gu)];
 assert.ok(topics.length>=8);
 for(const [,t] of topics){
  assert.match(t,/^\s*<h4>[^<]+<\/h4>\s*(?:<p class="topic-frame-label">畫面 1<\/p>)?<ol class="topic-actions">[\s\S]+?<\/ol>/u);
  const images=[...t.matchAll(/<img\b[^>]*src="([^"]+)"/gu)];
  assertTopicImageCount(images);
 }
 assert.equal(topics.reduce((n,t)=>n+(t[1].match(/<img\b/g)||[]).length,0),(s.match(/<img\b/g)||[]).length,'all displayed screenshots belong to an operation topic');
});

test('one, two or three real screenshot references per topic are permitted; zero or four are rejected',()=>{
 const images=[...html().matchAll(/<img\b[^>]*src="([^"]+)"/gu)];
 assert.ok(images.length>=4);
 for(const n of [1,2,3])assert.doesNotThrow(()=>assertTopicImageCount(images.slice(0,n)),n+' valid images');
 for(const n of [0,4])assert.throws(()=>assertTopicImageCount(images.slice(0,n)),/1–3 readable images/);
});
