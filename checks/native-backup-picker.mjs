// Genuine isolated OS file selection, with no interception of filechooser.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {chromium} from 'playwright';
const [home,out]=process.argv.slice(2);assert.ok(home&&out);
const downloads=join(home,'Downloads');await mkdir(downloads,{recursive:true});await mkdir(out,{recursive:true});
const app=await readFile(new URL('../site/index.html',import.meta.url)),sha=b=>createHash('sha256').update(b).digest('hex');
const record={schema:'gas-leak-actual-native-chooser-v1',appSHA:sha(app),publicPresetOnly:true,isolatedHome:true,noPrivateFiles:true,captures:[]};
const server=createServer((q,r)=>{if(q.url==='/'){r.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end(app);}else{r.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const env={...process.env,HOME:home,XDG_CONFIG_HOME:join(home,'.config'),XDG_CACHE_HOME:join(home,'.cache'),XDG_DATA_HOME:join(home,'.local','share'),LANG:'en_US.UTF-8',LC_ALL:'en_US.UTF-8'};
function cmd(program,...args){const p=spawnSync(program,args,{env,encoding:'utf8',timeout:15000});if(p.error||p.status!==0)throw Error(program+' failed: '+String(p.stderr??'').slice(0,200));return p.stdout.trim();}
const key=(...a)=>cmd('xdotool','key','--clearmodifiers',...a),wait=ms=>new Promise(r=>setTimeout(r,ms));
function active(){const id=cmd('xdotool','getactivewindow');return {id,title:cmd('xdotool','getwindowname',id),geometry:cmd('xdotool','getwindowgeometry','--shell',id)};}
async function modal(){for(let i=0;i<40;i++){try{const w=active();if(/select|choose|open|file/i.test(w.title)&&!/Chromium|Chrome|氣體偵測器/i.test(w.title))return w;}catch{}await wait(200);}throw Error('Actual OS picker window did not activate');}
async function capture(name,w,kind){cmd('import','-window','root',join(out,name));const bytes=await readFile(join(out,name));const dims=[bytes.readUInt32BE(16),bytes.readUInt32BE(20)];assert.deepEqual(dims,[1440,1000]);record.captures.push({name,kind,sha256:sha(bytes),bytes:bytes.length,width:dims[0],height:dims[1],windowTitle:w.title,windowGeometry:w.geometry});}
let browser,context;try{
 browser=await chromium.launch({headless:false,env,args:['--no-first-run','--disable-default-apps','--disable-features=Translate','--start-maximized','--window-size=1440,1000']});
 context=await browser.newContext({viewport:null,locale:'en-US',serviceWorkers:'block',acceptDownloads:true});
 await context.route('**/*',r=>r.request().url().startsWith(origin)||/^(blob:|data:)/.test(r.request().url())?r.continue():r.abort());
 const page=await context.newPage();page.on('dialog',async d=>{await wait(300);if(/覆蓋|匯入/.test(d.message()))await capture('native-backup-confirm.png',active(),'actual-import-confirmation');await d.accept();});await page.goto(origin+'/');
 // Change a display-only field on public preset, export the app-produced backup.
 const row=page.locator('.field-manager-row[data-field-id="note"]');
 await page.locator('#btnToggleOverview').click();await page.locator('#btnFieldDelete').click();await row.locator('[data-role="field-color"]').click();await row.locator('[data-role="color-picker"]').fill('#f3dea0');await row.locator('[data-role="field-color"]').click();await page.locator('#btnSaveFieldLayout').click();await page.waitForFunction(()=>DB.fieldDefs.note.backgroundColor==='#f3dea0');await page.locator('#btnCloseFieldDeleteModal').click();
 const downloadEvent=page.waitForEvent('download');await page.locator('#btnExportFull').click();const download=await downloadEvent;assert.match(download.suggestedFilename(),/\.json$/);
 const backup=await readFile(await download.path()),data=JSON.parse(backup.toString('utf8'));assert.equal(data.db.fieldDefs.note.backgroundColor,'#f3dea0');assert.ok(data.db.gases.HNO3);
 const location=join(downloads,download.suggestedFilename());await writeFile(location,backup);record.actualBackupSHA=sha(backup);record.actualBackupBytes=backup.length;record.actualFilename=download.suggestedFilename();
 // Make a real before/after restoration difference, no hazardous data changed.
 await page.locator('#btnFieldDelete').click();await row.locator('[data-role="field-color"]').click();await row.locator('[data-role="clear-color"]').click();await page.locator('#btnSaveFieldLayout').click();await page.waitForFunction(()=>DB.fieldDefs.note.backgroundColor===null);await page.locator('#btnCloseFieldDeleteModal').click();
 await page.bringToFront();void page.locator('#btnImport').click().catch(()=>{});
 const w=await modal();record.realNativeChooser=true;await capture('native-backup-open.png',w,'native-open');
 key('ctrl+l');await wait(200);cmd('xdotool','type','--clearmodifiers','--delay','5',location);await wait(300);
 assert.equal(active().id,w.id);await capture('native-backup-selected.png',w,'native-file-path-entered');
 key('Return');await wait(900);
 if(active().id===w.id){const g=Object.fromEntries(w.geometry.split('\n').map(x=>x.split('=')));cmd('xdotool','mousemove',String(Number(g.X)+Number(g.WIDTH)-49),String(Number(g.Y)+Number(g.HEIGHT)-38),'click','1');}
 await page.waitForFunction(async()=>unwrapStoredDB(await getDBFromIndexedDB())?.fieldDefs?.note?.backgroundColor==='#f3dea0',null,{timeout:15000});
 record.actualSelected=true;record.actualRestored=true;await page.locator('#q1').fill('HNO3');await page.locator('#btnSearch').click();const value=page.locator('#resultGas [data-result-field="note"]');assert.equal(await value.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(243, 222, 160)');record.actualRestoredColor='#f3dea0';record.actualOriginalNote=await page.evaluate(expected=>DB.gases.HNO3.note===expected,data.db.gases.HNO3.note);assert.equal(record.actualOriginalNote,true);
 await capture('native-backup-restored.png',active(),'actual-restored-result');
 console.log('Actual native file dialog opened, isolated real backup chosen, app readback confirmed');
}finally{await context?.close();await browser?.close();await new Promise(r=>server.close(r));await writeFile(join(out,'receipt.json'),JSON.stringify(record,null,2)+'\n');}
