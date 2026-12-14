/* ===== Khung "Mối hàn đang chọn" gọn lại (yêu cầu người dùng, ảnh 12/2026) =====
   - Quy trình hàn tự lấy theo WPS đã chọn (vd S01 SMAW + S02 FCAW-GS -> "SMAW + FCAW-GS"), chỉ hiện, không chọn tay.
     w.processAuto = true. Bỏ hết WPS -> quy trình trống. Tự điền WPS không bị quy trình cũ giới hạn.
   - Ẩn ô Vị trí / mô tả, Tham chiếu, Nhóm, Ghi chú (dữ liệu cũ vẫn giữ, vẫn xuất Excel).
   - "Gộp ô / chuyển mũi tên" và "Nguồn dữ liệu" thu gọn mặc định (bấm để mở; nhớ trạng thái trong phiên). */
function procFromWps(w){const out=[];wpsAll(w).forEach(n=>{const d=S.wpsDb.find(x=>x.no===n);if(!d||!d.process)return;
  String(d.process).split(/\s*\+\s*/).forEach(p=>{p=p.trim();if(p&&!out.some(x=>wpN(x).join()===wpN(p).join()))out.push(p)})});return out.join(' + ')}
function procSync(w){if(!w)return;if(w.wps){const p=procFromWps(w);if(p){w.process=p;w.processAuto=true}}else if(w.processAuto){w.process='';w.processAuto=false}}
wpsAutoSet=(o=>function(w){const r=o.apply(this,arguments);procSync(w);return r})(wpsAutoSet);
wpsAutoEval=(o=>function(w){const a=[...arguments];if(w&&w.processAuto)a[0]={...w,process:''};return o.apply(this,a)})(wpsAutoEval);
function tidyWrapRA(){if(refreshAll.tidy)return;const o=refreshAll;refreshAll=function(){try{(S.welds||[]).forEach(w=>{wpsCompact(w);procSync(w)})}catch(e){console.error(e)}return o.apply(this,arguments)};refreshAll.tidy=true}
if(typeof refreshAll==='function')tidyWrapRA();else document.addEventListener('DOMContentLoaded',tidyWrapRA);
const TIDY={merge:false,prov:false};
renderC=(o=>function(){const r=o.apply(this,arguments);try{const w=getW(selUid);const pw=$('pWps');if(!w||!pw)return r;const root=(pw.closest('.frm')||pw.parentElement).parentElement;
  /* ẩn 4 ô */
  ['location','drawingRef','groupType','remarks'].forEach(k=>{const el=root.querySelector(`[data-k="${k}"]`);if(!el)return;el.hidden=true;el.style.display='none';const lb=el.previousElementSibling;if(lb&&lb.tagName==='LABEL'){lb.hidden=true;lb.style.display='none'}});
  /* quy trình hàn chỉ hiện */
  const ps=root.querySelector('select[data-k="process"]');if(ps){const sp=document.createElement('div');sp.id='pProcTxt';sp.className='small';sp.style.cssText='padding:4px 0';
    sp.innerHTML=w.wps?(w.process?`<b>${esc(w.process)}</b> <span class="muted">(theo WPS)</span>`:'<span class="muted">WPS chưa ghi quy trình</span>'):(w.process?`${esc(w.process)} <span class="muted">(nhập trước đây – chọn WPS để tự lấy)</span>`:'<span class="muted">(theo WPS – chưa chọn WPS)</span>');
    ps.replaceWith(sp)}
  /* thu gọn Gộp ô */
  const sh=[...root.querySelectorAll('.subh')].find(x=>/^Gộp ô/i.test(x.textContent.trim()));
  if(sh&&!root.querySelector('#tidyMerge')){const det=document.createElement('details');det.id='tidyMerge';det.open=TIDY.merge;det.className='pad';det.style.margin='4px 0';
    det.innerHTML=`<summary class="small"><b>Gộp ô / chuyển mũi tên sang ô khác</b></summary>`;sh.parentNode.insertBefore(det,sh);sh.remove();
    let n=det.nextElementSibling;while(n&&n.classList.contains('pad')&&!n.querySelector('details,#pvStrip')&&n.id!=='pvStrip'){const nx=n.nextElementSibling;det.appendChild(n);n=nx}
    det.ontoggle=()=>{TIDY.merge=det.open}}
}catch(e){console.error(e)}return r})(renderC);
/* Nguồn dữ liệu do module an toàn (nằm sau) thêm vào -> bọc renderC lần nữa khi DOMContentLoaded */
function tidyProv(){const pv=document.querySelector('#pvStrip details');if(pv){pv.open=TIDY.prov;pv.ontoggle=()=>{TIDY.prov=pv.open}}}
document.addEventListener('DOMContentLoaded',()=>{const o=renderC;renderC=function(){const r=o.apply(this,arguments);try{tidyProv()}catch(e){console.error(e)}return r}});
Object.assign(window,{procFromWps,procSync,TIDY});
