import assert from 'node:assert/strict';
import {contextualCapture} from './context-capture.mjs';
import {appendixCapture} from './appendix-capture.mjs';
// Complete query/management workflow on the caller's existing invented TEST-only database.
export async function verifyLookupAppendix(page,site,mobile,kind){
 const {capture,finish}=appendixCapture(page,site,mobile?'mobile':'desktop');
 const context=contextualCapture(page,site,mobile?'mobile':'desktop');
 const loc=id=>page.locator('#'+id);
 const shot=(name,label,id)=>capture(name,label,loc(id));
 const click=id=>loc(id).click();
 const state=(name,...targets)=>context.group(name,targets.map(([label,v])=>[label,typeof v==='string'?loc(v):v]));
 await loc('q1').fill('TEST-GAS');await click('btnSearch');
 await state('query-actions',['清空查詢 ↻','btnResetSearch'],['查詢管理','btnQueryManager']);
 await shot('reset-query','清空查詢 ↻','btnResetSearch');await click('btnResetSearch');assert.equal(await loc('q1').inputValue(),'');
 await shot('query-manager','查詢管理','btnQueryManager');await click('btnQueryManager');
 const check=loc('queryFieldSettingList').locator('input[type="checkbox"]').first();await check.waitFor();
 await state('query-display',['查詢顯示欄位',check.locator('..').locator('span').first()],['查詢結果字體大小','queryFontRange'],['重設字體','btnQueryFontReset'],['關閉查詢管理','btnCloseQueryManagerModal']);
 await capture('query-fields','查詢顯示欄位',check.locator('..').locator('span').first());const before=await check.isChecked();await check.setChecked(!before);await check.setChecked(before);
 await shot('query-font','查詢結果字體大小','queryFontRange');
 await loc('queryFontRange').focus();await loc('queryFontRange').press('ArrowRight');
 await shot('query-font-reset','重設字體','btnQueryFontReset');await click('btnQueryFontReset');assert.equal(await loc('queryFontPct').innerText(),'100%');
 await shot('query-close','關閉查詢管理','btnCloseQueryManagerModal');await click('btnCloseQueryManagerModal');
 if(!(await loc('tableWrap').isVisible()))await click('btnToggleOverview');
 await click('btnEditOverview');const rows=loc('tableWrap').locator('tbody tr[data-edit-row]');const n=await rows.count();
 await state('overview-actions',['新增空白列','btnAddOverviewRow'],['取消編輯','btnCancelOverview'],['儲存總覽編輯','btnSaveOverview']);
 await shot('add-overview-row','新增空白列','btnAddOverviewRow');await click('btnAddOverviewRow');assert.equal(await rows.count(),n+1);
 const del=rows.last().getByRole('button',{name:'刪除',exact:true});await state('overview-row',['刪除總覽列',del]);await capture('delete-overview-row','刪除總覽列',del);await del.click();assert.equal(await rows.count(),n);
 await shot('cancel-overview','取消編輯','btnCancelOverview');await click('btnCancelOverview');
 await click('btnEditOverview');await shot('save-overview','儲存總覽編輯','btnSaveOverview');await click('btnSaveOverview');await loc('btnEditOverview').waitFor();
 await click('btnFieldDelete');await loc('fieldDeleteModal').waitFor();
 await state('field-create',['新增欄位名稱','newFieldName'],['新增欄位','btnAddField'],['套用欄位設定','btnSaveFieldLayout']);
 await shot('field-name','新增欄位名稱','newFieldName');await loc('newFieldName').fill('合成欄位');
 await shot('add-field','新增欄位','btnAddField');await click('btnAddField');
 const row=loc('fieldManagerList').locator('.field-manager-row').filter({has:page.locator('input[value="合成欄位"]')});
 await row.waitFor();await state('field-order',['欄位上移',row.getByRole('button',{name:'上移',exact:true})],['欄位下移',row.getByRole('button',{name:'下移',exact:true})],['刪除欄位',row.getByRole('button',{name:'刪除',exact:true})]);await capture('field-up','欄位上移',row.getByRole('button',{name:'上移',exact:true}));await row.getByRole('button',{name:'上移',exact:true}).click();
 await capture('field-down','欄位下移',row.getByRole('button',{name:'下移',exact:true}));await row.getByRole('button',{name:'下移',exact:true}).click();
 await capture('field-remove','刪除欄位',row.getByRole('button',{name:'刪除',exact:true}));await row.getByRole('button',{name:'刪除',exact:true}).click();
 await loc('newFieldName').fill('合成欄位');await click('btnAddField');
 await shot('field-save','套用欄位設定','btnSaveFieldLayout');
 const applied=page.waitForEvent('dialog',d=>d.type()==='alert');await click('btnSaveFieldLayout');assert.equal((await applied).message(),'欄位設定已更新');
 if(!(await loc('fieldDeleteModal').isVisible()))await click('btnFieldDelete');
 const valueChoice=loc('deleteFieldRows').locator('select').first();await valueChoice.waitFor();
 await state('field-values',['欄位內容下拉選擇',valueChoice],['刪除所選欄位內容',loc('deleteFieldRows').locator('.btn-delete-value').first()],['關閉欄位管理','btnCloseFieldDeleteModal']);
 await capture('field-value','欄位內容下拉選擇',valueChoice);
 await capture('field-delete-value','刪除所選欄位內容',loc('deleteFieldRows').locator('.btn-delete-value').first());
 await shot('field-close','關閉欄位管理','btnCloseFieldDeleteModal');await click('btnCloseFieldDeleteModal');
 if(kind==='leak'){
  await click('btnHazardSettings');
  await state('field-display',['介面輸入方式（勾選）',loc('hazardModeCheckbox').locator('..').locator('span').first()],['介面輸入方式（文字）',loc('hazardModeText').locator('..').locator('span').first()],['查詢結果顏色顯示選項',loc('hazardColorizeToggle').locator('..').locator('span').first()],['套用設定','btnSaveHazardSettings'],['關閉欄位顯示設定','btnCloseHazardSettingsModal']);
  await capture('hazard-input','介面輸入方式（勾選）',loc('hazardModeCheckbox').locator('..').locator('span').first());
  await capture('hazard-text','介面輸入方式（文字）',loc('hazardModeText').locator('..').locator('span').first());
  await capture('hazard-display','查詢結果顏色顯示選項',loc('hazardColorizeToggle').locator('..').locator('span').first());
  await shot('hazard-apply','套用設定','btnSaveHazardSettings');const updated=page.waitForEvent('dialog',d=>d.type()==='alert');await click('btnSaveHazardSettings');assert.equal((await updated).message(),'危害欄位設定已更新');
  await loc('hazardSettingsModal').waitFor({state:'hidden'});await click('btnHazardSettings');await loc('hazardSettingsModal').waitFor({state:'visible'});
  await shot('hazard-close','關閉欄位顯示設定','btnCloseHazardSettingsModal');await click('btnCloseHazardSettingsModal');
 }
 await click('btnPhotoManager');await loc('photoModal').waitFor();
 await shot('photo-field','照片管理欄位','selPhotoType');await shot('photo-target','照片管理項目','selPhotoTarget');
 const display=loc('photoFieldSettingList').locator('select').first();
 if(await display.count())await capture('photo-display','照片顯示欄位設定',display);
 const fileInput=kind==='leak'?'assetInput':'imgInput';
 await state('photo-selection',['照片管理欄位','selPhotoType'],['照片管理項目','selPhotoTarget'],...(await display.count()?[['照片顯示欄位設定',display]]:[]),[kind==='leak'?'選擇本機圖片／附件':'選擇本機圖片檔',fileInput],['關閉照片管理','btnClosePhotoModal']);
 await shot('photo-file',kind==='leak'?'選擇本機圖片／附件':'選擇本機圖片檔',fileInput);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL3sAAAAASUVORK5CYII=','base64');
 await loc(fileInput).setInputFiles({name:'TEST-PIXEL.png',mimeType:'image/png',buffer:png});
 const single=loc('imgManageGrid').getByRole('button',{name:/刪除這張|刪除此照片/}).first();await single.waitFor();
 await capture('photo-delete','刪除單張合成圖片',single);
 if(kind==='leak'){
  const toggle=loc('imgManageGrid').locator('[data-action="toggle-asset-visible"]').first();
  await state('photo-actions',['刪除單張合成圖片',single],['圖片顯示勾選',toggle],['圖片裁切錨點',loc('imgManageGrid').locator('.crop-handle.nw').first()],['清除目前項目全部照片','btnClearImgs']);
  await capture('asset-visible','圖片顯示勾選',toggle);const checked=await toggle.isChecked();
  for(const want of [!checked,checked]){
   const old=await toggle.elementHandle();assert.ok(old);await toggle.click();
   await page.waitForFunction(e=>!e.isConnected,old);await old.dispose();
   assert.equal(await toggle.isChecked(),want);
  }
  await capture('image-crop','圖片裁切錨點',loc('imgManageGrid').locator('.crop-handle.nw').first());
 }

 await shot('photo-clear','清除目前項目全部照片','btnClearImgs');
 await shot('photo-close','關閉照片管理','btnClosePhotoModal');await click('btnClosePhotoModal');
 await loc('q1').fill('TEST-GAS');await click('btnSearch');
 const img=loc('resultGas').locator('img[src^="data:image/"]').first();await img.waitFor({state:'visible'});await img.click();
 await loc('imageViewerModal').waitFor({state:'visible'});
 await state('image-viewer',['圖片縮小','btnViewerZoomOut'],['圖片放大','btnViewerZoomIn'],['圖片縮放滑桿','viewerZoomRange'],['圖片縮放重設','btnViewerZoomReset'],['關閉圖片檢視','btnCloseImageViewer']);
 await shot('viewer-out','圖片縮小','btnViewerZoomOut');await click('btnViewerZoomOut');
 await shot('viewer-in','圖片放大','btnViewerZoomIn');await click('btnViewerZoomIn');
 await shot('viewer-range','圖片縮放滑桿','viewerZoomRange');
 await shot('viewer-reset','圖片縮放重設','btnViewerZoomReset');await click('btnViewerZoomReset');assert.equal(await loc('viewerZoomPct').innerText(),'100%');
 await shot('viewer-close','關閉圖片檢視','btnCloseImageViewer');await click('btnCloseImageViewer');
 await click('btnPhotoManager');
 const deleted=page.waitForEvent('dialog',d=>d.type()==='alert');await loc('imgManageGrid').getByRole('button',{name:/刪除這張|刪除此照片/}).first().click();assert.equal((await deleted).message(),'已刪除指定檔案');await single.waitFor({state:'hidden'});
 if(kind==='leak'){
  // Two invented text-only PDF pages; no private attachment or safety information.
  const parts=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 120] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R >>'];
  const stream=t=>'<< /Length '+t.length+' >>\nstream\n'+t+'\nendstream';
  parts.push(stream('BT /F1 12 Tf 20 65 Td (Synthetic page one) Tj ET'),'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 120] /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>',stream('BT /F1 12 Tf 20 65 Td (Synthetic page two) Tj ET'),'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  let pdf='%PDF-1.4\n',offsets=[0];for(let i=0;i<parts.length;i++){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+parts[i]+'\nendobj\n';}
  const xref=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  await loc('assetInput').setInputFiles({name:'TEST-ONLY.pdf',mimeType:'application/pdf',buffer:Buffer.from(pdf)});
  const card=loc('imgManageGrid').locator('.pdf-manage-card').first();await card.waitFor({timeout:30000});
  await card.locator('.pdf-page-manage-item img').first().waitFor({timeout:30000});
  const summary=card.locator('.pdf-page-filter summary');await state('pdf-filter',['PDF 頁面勾選',summary]);await capture('pdf-page-filter','PDF 頁面勾選',summary);await summary.click();
  const pageToggle=card.locator('.pdf-page-filter-list [data-action="toggle-page"]').first();
  await state('pdf-toggle',['PDF 單頁顯示勾選',pageToggle]);
  await capture('pdf-page-toggle','PDF 單頁顯示勾選',pageToggle);
  const selected=await pageToggle.isChecked();
  const floating=card.locator('.asset-float-toggle input[data-action="toggle-page"]').first();
  await pageToggle.click();
  await page.waitForFunction(want=>{const c=document.querySelector('.pdf-manage-card');return c&&!c.querySelector('details').open&&c.querySelector('.asset-float-toggle input')?.checked===want;},!selected);
  await summary.click();await pageToggle.click();
  await page.waitForFunction(want=>{const c=document.querySelector('.pdf-manage-card');return c&&!c.querySelector('details').open&&c.querySelector('.asset-float-toggle input')?.checked===want;},selected);
  assert.equal(await floating.isChecked(),selected);
  await state('pdf-actions',['PDF 頁面裁切錨點',card.locator('.crop-handle.nw').first()],['刪除 PDF 單頁',card.getByRole('button',{name:'刪除此頁',exact:true}).first()],['刪除整份 PDF',card.locator('button[data-action="delete-asset"]')]);
  await capture('pdf-crop','PDF 頁面裁切錨點',card.locator('.crop-handle.nw').first());
  const delPage=card.getByRole('button',{name:'刪除此頁',exact:true}).first();await capture('pdf-delete-page','刪除 PDF 單頁',delPage);
  const delFile=card.locator('button[data-action="delete-asset"]');await capture('pdf-delete-file','刪除整份 PDF',delFile);
  const cleared=page.waitForEvent('dialog',d=>d.type()==='alert');await click('btnClearImgs');assert.equal((await cleared).message(),'已清除');await card.waitFor({state:'hidden'});
 }
 await click('btnClosePhotoModal');
 await loc('q1').fill('TEST-GAS');await click('btnSearch');assert.ok((await loc('resultGas').innerText()).includes('TEST-DETECTOR'));
 finish();context.finish();
}
