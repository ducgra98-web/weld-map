/* ===== v2.7: "Xóa tất cả đầu vào" – clear every input (PDF, drawing / WM info, BOM, welds, CAD, settings) with in-memory restore ===== */
let inBackup=null;
const CLR_GROUPS=[
 ['pdf','Bản vẽ PDF đang mở','đóng file, bỏ các tờ khỏi công cụ (file gốc trên máy không bị sửa)'],
 ['info','Thông tin bản vẽ & Weld Map','số bản vẽ, revision, tên bản vẽ, số WM, người lập / kiểm, Welding Engineer, ghi chú → để trống'],
 ['bom','BOM','xóa hết các dòng BOM ở bước B'],
 ['welds','Mối hàn, bảng Weld Map, bản CAD','xóa mọi ô W, mũi tên, bảng trên tờ, nét CAD đã sửa, khung đã xóa'],
 ['cfg','Bảng vật liệu & cài đặt ký hiệu','đưa về mặc định (WPS register S01–S07 và WPS bạn đã thêm luôn giữ nguyên)']];
function clrSummary(){
  const n=S.welds.length;return {pdf:pdfDoc?`${esc(S.drawing.fileName||'bản vẽ')} – ${pageCount} tờ`:'chưa mở',info:esc(S.drawing.no||'trống'),
    bom:`${(S.bom||[]).length} dòng`,welds:`${n} mối hàn, ${totPts(S.welds)} điểm, ${Object.keys(S.cad||{}).length} tờ CAD`,cfg:''};
}
async function clearInputs(){
  const sm=clrSummary();
  const v=await ask('Xóa tất cả đầu vào',`<p style="margin:0 0 8px">Đưa công cụ về trạng thái <b>trống</b> để bắt đầu bản vẽ mới. Chọn mục cần xóa:</p>
   ${CLR_GROUPS.map(([k,t,d])=>`<label class="chk" style="color:var(--ink);display:flex;gap:6px;align-items:flex-start;margin:6px 0"><input type="checkbox" data-clr="${k}" checked><span><b>${t}</b>${sm[k]?` <span class="muted">(${sm[k]})</span>`:''}<br><span class="small muted">${d}</span></span></label>`).join('')}
   <div class="box wrb" style="margin-top:8px">Bản vẽ PDF, BOM và bản CAD <b>không hoàn tác được bằng Ctrl+Z</b>. Nên bấm <b>Lưu dự án rồi xóa</b> để giữ file JSON. Trong phiên này vẫn khôi phục được bằng nút <b>↶ Khôi phục dữ liệu vừa xóa</b> ở bước A.</div>`,
   [{label:'Lưu dự án rồi xóa',cls:'pri',value:b=>({save:true,sel:clrRead(b)})},{label:'Xóa',cls:'dngf',value:b=>({save:false,sel:clrRead(b)})},{label:'Huỷ',value:null}],true);
  if(!v)return false;
  if(!Object.values(v.sel).some(Boolean)){toast('Chưa chọn mục nào để xóa','warn');return false}
  if(v.save)await saveProject();
  return await clearInputsApply(v.sel);
}
function clrRead(b){const o={};b.querySelectorAll('[data-clr]').forEach(c=>o[c.dataset.clr]=c.checked);return o}
async function clearInputsApply(sel){
  sel={pdf:true,info:true,bom:true,welds:true,cfg:true,...(sel||{})};if(sel.pdf||sel.welds){projHandle=null;try{projBadge()}catch(e){}}
  try{if(typeof acadSync!=='undefined'&&acadSync.on)acadSyncStop()}catch(e){}
  try{if(typeof cadFullOn==='function'&&cadFullOn())await cadFull(false)}catch(e){}
  if(cadMode)await cadToggle(false);
  inBackup={S:clone(S),pdfBytes:sel.pdf?pdfBytes:null,sheet:curSheet,at:new Date(),sel};
  const base=newProject();
  if(sel.info){S.drawing={...base.drawing,no:'',rev:'',title:'',fileName:sel.pdf?'':S.drawing.fileName,pages:sel.pdf?0:S.drawing.pages};
    S.weldMap={...base.weldMap,no:'',rev:'',notes:'',reviewStatus:'PROPOSED'}}
  if(sel.bom)S.bom=[];
  if(sel.welds){S.welds=[];S.titleBlocks={};S.tables={};S.cad={};S.delSheets=[];S.extraSheets=[];if(typeof cadUndoSt!=='undefined'){cadUndoSt=[];cadRedoSt=[]}}
  if(sel.cfg){S.settings=base.settings;S.materials=base.materials;S.wpsDb=base.wpsDb.concat((S.wpsDb||[]).filter(d=>d.user));S.cadCfg=base.cadCfg}
  if(sel.pdf){pdfUnload();if(!sel.info){S.drawing.fileName='';S.drawing.pages=0}}
  selUid=null;undoStack=[];redoStack=[];
  refreshAll();if(sel.pdf||sel.welds)drawOverlay();
  const what=CLR_GROUPS.filter(g=>sel[g[0]]).map(g=>g[1]).join('; ');
  log('Đã xóa đầu vào: '+what,'OK');toast('Đã xóa tất cả đầu vào. Khôi phục được ở bước A.','ok',6000);
  if(sel.pdf)showSec('sA');return true;
}
/* bỏ PDF đang mở, đưa vùng xem về trống */
function pdfUnload(){if(renderTask){try{renderTask.cancel()}catch(e){}renderTask=null}
  try{pdfDoc&&pdfDoc.destroy()}catch(e){}pdfDoc=null;pdfBytes=null;pageCount=0;pageSizes={};vp1=null;curSheet=1;firstFit=true;fPages=null;
  const c=$('pdfCanvas');c.width=0;c.height=0;c.style.width=c.style.height='0px';$('pageHost').style.width=$('pageHost').style.height='0px';
  const sv=$('overlay');while(sv.firstChild)sv.removeChild(sv.firstChild);$('vEmpty').style.display='';window.__lastRender=null}
async function restoreInputs(){
  if(!inBackup)return toast('Không có dữ liệu để khôi phục');const B=inBackup;
  if((pdfDoc||S.welds.length)&&!await confirmBox('Khôi phục dữ liệu vừa xóa',`Thay dữ liệu hiện tại bằng dữ liệu đã xóa lúc ${inBackup.at.toLocaleTimeString()}? Những gì bạn làm sau khi xóa sẽ mất nếu chưa lưu.`,'Khôi phục'))return;
  if(cadMode)await cadToggle(false);
  S=normalizeProject(B.S);selUid=null;undoStack=[];redoStack=[];inBackup=null;
  if(B.pdfBytes){await loadPdfBytes(B.pdfBytes,S.drawing.fileName);if(pdfDoc&&B.sheet)await gotoSheet(B.sheet,true)}
  refreshAll();toast('Đã khôi phục dữ liệu vừa xóa','ok');
}
function renderClrRestore(){
  const el=$('aRestore');if(!el)return;el.style.display=inBackup?'':'none';
  if(inBackup)el.textContent=`↶ Khôi phục dữ liệu vừa xóa (${inBackup.at.toLocaleTimeString()})`;
}
