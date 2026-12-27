import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {contextualCapture} from './context-capture.mjs';
const H=value=>createHash('sha256').update(value).digest('hex');
export function readPublishedGuidePreset(site){
 const app=readFileSync(resolve(site,'index.html'),'utf8'),start=app.indexOf('const PRESET = ')+'const PRESET = '.length,end=app.indexOf('\n};',start)+2;
 const raw=app.slice(start,end),preset=JSON.parse(raw),gas='HNO3',paper='1-410-070',detector='CLPX';
 assert.equal(Object.keys(preset.gases).length,35);assert.ok(preset.gases[gas].detectors.includes(detector)&&preset.gases[gas].papers.includes(paper)&&preset.gases[gas].note);
 assert.ok(preset.paper2gas[paper].includes(gas)&&preset.fieldImages.detectors[detector][0].startsWith('data:image/'));
 return {gas,paper,detector,photo:preset.fieldImages.detectors[detector][0],presetSHA:H(raw)};
}
// Real approved embedded public catalogue only. A fresh isolated browser
// context has no personal/local DB, and draft operations are never saved.
export async function verifyPublishedLookupGuide(page,site,mobile){
 const {gas,paper,detector,photo,presetSHA}=readPublishedGuidePreset(site);
 const context=contextualCapture(page,site,mobile?'mobile':'desktop',presetSHA);
 const loc=id=>page.locator('#'+id),click=id=>loc(id).click();
 const state=(name,...targets)=>context.group(name,targets.map(([label,v,passive])=>[label,typeof v==='string'?loc(v):v,passive]));
 await state('main-start',[mobile?'輸入 1':'輸入 1 輸入處',loc('q1').locator('..')],['查詢','btnSearch']);
 await loc('q1').fill(gas);await click('btnSearch');
 const card=loc('resultGas').locator('.result-card');
 assert.ok((await loc('resultGas').innerText()).includes(gas));assert.ok((await loc('resultGas').innerText()).includes(detector));
 if(mobile)await card.locator('.badge').first().evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest'}));
 await state('main-result',['查詢結果：氣體、偵測器、CLPX 紙帶與備註',card,':scope > .badge']);
 const other=card.locator('.other-gas summary');await other.click();
 await state('main-other',['可量測其他氣體',other]);
 await other.click();
 await state('main-overview',['展開資料總覽','btnToggleOverview']);
 if(!(await loc('tableWrap').isVisible()))await click('btnToggleOverview');
 if(mobile)await loc('overviewTopRight').evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest'}));
 await state('main-management',['編輯資料總覽','btnEditOverview'],['欄位管理','btnFieldDelete'],['危害欄位設定','btnHazardSettings'],['照片與檔案管理','btnPhotoManager'],['匯出完整設定(JSON)','btnExportFull'],['匯入並覆蓋','btnImport'],['還原預設','btnPreset']);
 await state('query-actions',['清空查詢 ↻','btnResetSearch'],['查詢管理','btnQueryManager']);await click('btnResetSearch');await click('btnQueryManager');
 await loc('queryFieldGasSelect').selectOption(gas);assert.equal(await loc('queryFieldGasSelect').inputValue(),gas);
 const check=loc('queryFieldSettingList').locator('input[data-query-field="detectors"]');await check.waitFor();
 await state('query-display',['套用氣體','queryFieldGasSelect'],['查詢顯示欄位',check.locator('..')],['查詢結果字體大小','queryFontRange'],['重設字體','btnQueryFontReset'],['關閉查詢管理','btnCloseQueryManagerModal']);await click('btnCloseQueryManagerModal');
 if(!(await loc('tableWrap').isVisible()))await click('btnToggleOverview');await click('btnEditOverview');
 const rows=loc('tableWrap').locator('tbody tr[data-edit-row]'),n=await rows.count();assert.equal(n,35);
 await state('overview-actions',['新增空白列','btnAddOverviewRow'],['取消編輯','btnCancelOverview'],['儲存總覽編輯','btnSaveOverview']);
 await click('btnAddOverviewRow');assert.equal(await rows.count(),n+1);
 await state('overview-row',['刪除總覽列',rows.last().getByRole('button',{name:'刪除',exact:true})]);await click('btnCancelOverview');
 await click('btnFieldDelete');await loc('fieldDeleteModal').waitFor();
 await state('field-create',['新增欄位名稱','newFieldName'],['新增欄位','btnAddField'],['套用欄位設定','btnSaveFieldLayout']);
 const row=loc('fieldManagerList').locator('.field-manager-row[data-field-id="detectors"]');await row.waitFor();
 await state('field-order',['欄位上移',row.getByRole('button',{name:'上移',exact:true})],['欄位下移',row.getByRole('button',{name:'下移',exact:true})],['刪除欄位',row.getByRole('button',{name:'刪除',exact:true})]);
 const choice=loc('deleteFieldRows').locator('select').first();await choice.waitFor();
 await state('field-values',['欄位內容下拉選擇',choice],['刪除所選欄位內容',loc('deleteFieldRows').locator('.btn-delete-value').first()],['關閉欄位管理','btnCloseFieldDeleteModal']);await click('btnCloseFieldDeleteModal');
 await click('btnHazardSettings');await loc('hazardSettingsModal').waitFor();
 await state('field-display',['介面輸入方式（勾選）',loc('hazardModeCheckbox').locator('..')],['介面輸入方式（文字）',loc('hazardModeText').locator('..')],['查詢結果顏色顯示選項',loc('hazardColorizeToggle').locator('..')],['套用設定','btnSaveHazardSettings'],['關閉欄位顯示設定','btnCloseHazardSettingsModal']);await click('btnCloseHazardSettingsModal');
 await click('btnPhotoManager');await loc('photoModal').waitFor();
 await loc('selPhotoType').selectOption('detectors');await loc('selPhotoTarget').selectOption(detector);
 const display=loc('photoFieldSettingList').locator('select[data-photo-field="detectors"]');assert.equal(await display.count(),1);
 await state('photo-selection',['照片管理欄位','selPhotoType'],['照片管理項目','selPhotoTarget'],...(await display.count()?[['照片顯示欄位設定',display]]:[]),['選擇本機圖片／附件','assetInput'],['關閉照片管理','btnClosePhotoModal']);
 const single=loc('imgManageGrid').getByRole('button',{name:/刪除這張|刪除此照片/}).first();await single.waitFor();
 assert.equal(await loc('imgManageGrid').locator('img').first().getAttribute('src'),photo);
 await state('photo-actions',['刪除單張圖片',single],['圖片顯示勾選',loc('imgManageGrid').locator('[data-action="toggle-asset-visible"]').first().locator('..')],['圖片裁切範圍',loc('imgManageGrid').locator('.crop-box').first()],['清除目前項目全部照片','btnClearImgs']);
 assert.equal(await loc('imgManageGrid').locator('.pdf-manage-card').count(),0,'published original has no PDF attachment');await click('btnClosePhotoModal');
 await loc('q1').fill(gas);await click('btnSearch');
 const img=loc('resultGas').locator('img[src^="data:image/"]').first();await img.waitFor({state:'visible'});assert.equal(await img.getAttribute('src'),photo);await img.click();
 await loc('imageViewerModal').waitFor({state:'visible'});
 await page.waitForFunction(()=>{const i=document.querySelector('#imageViewerImg');return i&&i.complete&&i.naturalWidth>0&&i.naturalHeight>0&&i.getBoundingClientRect().width>=100;});
 assert.equal(await loc('imageViewerImg').getAttribute('src'),photo);
 await state('image-viewer',['圖片縮小','btnViewerZoomOut'],['圖片放大','btnViewerZoomIn'],['圖片縮放滑桿','viewerZoomRange'],['圖片縮放重設','btnViewerZoomReset'],['關閉圖片檢視','btnCloseImageViewer']);await click('btnCloseImageViewer');
 context.finish();
}
