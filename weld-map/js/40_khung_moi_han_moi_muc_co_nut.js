/* ===== Khung mối hàn: mỗi mục có nút thu gọn ▼/▶, bỏ các phần người dùng gạch X (ảnh 12/2026) =====
   - Mục thu gọn được: Gộp ô, Nguồn dữ liệu (đã có), Thông tin cho bảng Weld Map, WPS (tách riêng), NDT, Chi tiết mối hàn,
     Kết quả kiểm tra. Bấm tiêu đề để gom / mở; trạng thái nhớ trong trình duyệt (localStorage wm_ui_fold).
   - Bỏ khỏi khung: hộp "WPS: … → TO BE CONFIRMED / nhóm vật liệu chưa xác nhận" (bước D vẫn báo), hàng "Bóng số gần mũi tên"
     dưới Item, hàng "Số DIM gần mũi tên" dưới Chiều dài hàn (nút 🎯 vẫn dùng được). Vị trí / Tham chiếu / Nhóm / Ghi chú đã ẩn từ v2.42. */
const FOLD=(()=>{try{return new Set(JSON.parse(localStorage.getItem('wm_ui_fold')||'[]'))}catch(e){return new Set()}})();
function foldSave(){try{localStorage.setItem('wm_ui_fold',JSON.stringify([...FOLD]))}catch(e){}}
function foldKey(t){return String(t||'').replace(/[▼▶]/g,'').replace(/\(.*$/,'').trim().toUpperCase()}
function foldApply(host){
  /* tách WPS thành mục riêng */
  const pw=host.querySelector('#pWps');const frm=pw&&pw.closest('.frm');
  if(frm&&!host.querySelector('#foldWpsH')){const lb=pw.previousElementSibling;if(lb&&lb.tagName==='LABEL'){
    const h=document.createElement('div');h.className='subh';h.id='foldWpsH';h.textContent='WPS';const f2=document.createElement('div');f2.className='frm';f2.id='foldWpsF';
    let n=lb;while(n){const nx=n.nextElementSibling;f2.appendChild(n);n=nx}frm.after(h);h.after(f2)}}
  /* bỏ hộp kết quả WPS (vàng / đỏ / xanh) trong khung */
  const f2=host.querySelector('#foldWpsF');if(f2){let n=f2.nextElementSibling;while(n&&!n.classList.contains('subh')){const nx=n.nextElementSibling;if(n.classList.contains('box')&&/^\s*WPS:/.test(n.textContent))n.remove();n=nx}}
  /* bỏ gợi ý bóng số / số DIM */
  ['pItSug','pLnSug'].forEach(id=>{const el=host.querySelector('#'+id);if(!el)return;el.style.display='none';const lb=el.previousElementSibling;if(lb&&lb.tagName==='LABEL'&&!lb.textContent.trim())lb.style.display='none'});
  /* tiêu đề thu gọn */
  [...host.children].filter(x=>x.classList.contains('subh')).forEach(h=>{const key=foldKey(h.textContent);
    if(!h.dataset.fold){h.dataset.fold=key;h.style.cursor='pointer';h.style.userSelect='none';h.title='Bấm để thu gọn / mở';h.insertAdjacentHTML('afterbegin','<span class="foldI" style="display:inline-block;width:14px">▼</span>');
      h.addEventListener('click',()=>{if(FOLD.has(key))FOLD.delete(key);else FOLD.add(key);foldSave();foldSet(h)})}
    foldSet(h)})}
function foldSet(h){const shut=FOLD.has(h.dataset.fold);const ic=h.querySelector('.foldI');if(ic)ic.textContent=shut?'▶':'▼';
  let n=h.nextElementSibling;while(n&&!n.classList.contains('subh')&&n.id!=='pvStrip'&&n.id!=='tidyMerge'){if(shut){if(!n.dataset.foldHid){n.dataset.foldHid='1';n.dataset.foldDisp=n.style.display||'';n.style.display='none'}}else if(n.dataset.foldHid){n.style.display=n.dataset.foldDisp;delete n.dataset.foldHid;delete n.dataset.foldDisp}n=n.nextElementSibling}}
/* bọc sau cùng (sau module an toàn thêm Nguồn dữ liệu) */
document.addEventListener('DOMContentLoaded',()=>{const o=renderC;renderC=function(){const r=o.apply(this,arguments);try{if(typeof cTab==='undefined'||cTab==='sel'||!['cad','list','set'].includes(cTab)){const h=$('cDet');if(h&&h.querySelector('#pWps'))foldApply(h)}}catch(e){console.error(e)}return r}});
Object.assign(window,{foldApply,FOLD});

/* ===== Sửa tên / số WPS (người dùng: "có thể tự sửa tên WPS") =====
   ✎ ở mỗi dòng bảng WPS bước B: sửa số WPS (kể cả WPS gốc). "✎ Đổi tiền tố…": đổi tiền tố cho nhiều WPS cùng lúc
   (vd AL-5313- -> AL-5494-). Mối hàn đang dùng (cả 5 ô WPS), thứ tự Tự điền WPS, WPS đang chọn đều đổi theo. Không cho trùng số. Ctrl+Z hoàn tác. */
function wpsRenameMany(map){const pairs=Object.entries(map).filter(([a,b])=>a&&b&&a!==b);if(!pairs.length)return 0;
  const M=new Map(pairs);const after=S.wpsDb.map(d=>M.get(d.no)||d.no);
  const dup=after.filter((x,i)=>after.findIndex(y=>y.toUpperCase()===x.toUpperCase())!==i);if(dup.length){toast('Trùng số WPS: '+[...new Set(dup)].join(', '),'err',6000);return -1}
  pushUndo();S.wpsDb.forEach(d=>{if(M.has(d.no))d.no=M.get(d.no)});let nw=0;
  S.welds.forEach(w=>{let ch=false;WPS_KEYS.forEach(k=>{if(w[k]&&M.has(w[k])){w[k]=M.get(w[k]);ch=true}});if(ch)nw++});
  const c=wpsAutoCfg();c.order=(c.order||[]).map(n=>M.get(n)||n);if(Array.isArray(c.off))c.off=c.off.map(n=>M.get(n)||n);
  if(typeof wpsSel!=='undefined'&&M.has(wpsSel))wpsSel=M.get(wpsSel);
  refreshAll();toast(`Đã đổi ${pairs.length} số WPS${nw?`, cập nhật ${nw} mối hàn`:''} (Ctrl+Z để hoàn tác)`,'ok',6000);log('Đổi số WPS: '+pairs.map(([a,b])=>a+' → '+b).join('; '));return pairs.length}
async function wpsRenameDialog(no){const d=S.wpsDb.find(x=>x.no===no);if(!d)return;const n=wpsUsedBy(no).length;
  setTimeout(()=>{const i=$('wrnIn');if(i){i.focus();i.select()}},40);
  const v=await ask('Sửa số WPS',`<p class="small">Số hiện tại: <b>${esc(no)}</b>${n?` – ${n} mối hàn đang dùng, sẽ đổi theo`:''}.</p><input id="wrnIn" value="${esc(no)}" style="width:100%" class="mono">`,
    [{label:'Hủy',value:null},{label:'Đổi số',cls:'pri',value:B=>{const x=B.querySelector('#wrnIn').value.trim().replace(/\s+/g,'');if(!x){toast('Số WPS không được trống','err');return false}return x}}]);
  if(v&&v!==no)wpsRenameMany({[no]:v})}
async function wpsPrefixDialog(){const pf=[...new Set(S.wpsDb.map(d=>wpsPrefix(d.no)).filter(Boolean))];if(!pf.length)return toast('Không có WPS nào dạng "…-WPS-…".','warn');
  const prev=()=>{const B=$('askB');if(!B)return;const a=B.querySelector('#wpfOld').value,b=B.querySelector('#wpfNew').value.trim().replace(/\s+/g,'');
    const L=S.wpsDb.filter(d=>wpsPrefix(d.no)===a);B.querySelector('#wpfPrev').innerHTML=L.map(d=>`<div class="mono small">${esc(d.no)} → <b>${esc(b?b+d.no.slice(a.length):'?')}</b>${wpsUsedBy(d.no).length?` <span class="muted">(${wpsUsedBy(d.no).length} mối hàn)</span>`:''}</div>`).join('')};
  setTimeout(()=>{const B=$('askB');if(!B)return;B.querySelector('#wpfOld').onchange=()=>{B.querySelector('#wpfNew').value=B.querySelector('#wpfOld').value;prev()};B.querySelector('#wpfNew').oninput=prev;prev()},40);
  const v=await ask('Đổi tiền tố WPS',`<p class="small">Đổi phần đầu số WPS cho tất cả WPS cùng tiền tố. Mối hàn đang dùng đổi theo.</p>
    <div class="frm"><label>Tiền tố hiện tại</label><select id="wpfOld">${pf.map(x=>`<option>${esc(x)}</option>`).join('')}</select>
    <label>Tiền tố mới</label><input id="wpfNew" value="${esc(pf[0])}" class="mono" placeholder="vd AL-5494-WPS-"></div><div id="wpfPrev" style="margin-top:8px;max-height:40vh;overflow:auto"></div>`,
    [{label:'Hủy',value:null},{label:'Đổi tiền tố',cls:'pri',value:B=>{const a=B.querySelector('#wpfOld').value,b=B.querySelector('#wpfNew').value.trim().replace(/\s+/g,'');if(!b){toast('Nhập tiền tố mới','err');return false}return {a,b}}}]);
  if(!v||v.a===v.b)return;const map={};S.wpsDb.forEach(d=>{if(wpsPrefix(d.no)===v.a)map[d.no]=v.b+d.no.slice(v.a.length)});wpsRenameMany(map)}
renderB=(o=>function(){const r=o.apply(this,arguments);try{
  document.querySelectorAll('#bWps tbody tr[data-wps]').forEach(tr=>{const del=tr.querySelector('[data-wdel]');if(!del||tr.querySelector('[data-wren]'))return;
    del.insertAdjacentHTML('beforebegin',`<button class="sm" data-wren="${esc(tr.dataset.wps)}" title="Sửa WPS: số, Rev, Process, Standard, base metal, groove, OD… (mối hàn đang dùng đổi theo)">✎</button> `)});
  const au=$('bWpsAuto')||$('bWpsPdf');if(au&&!$('bWpsPfx')){au.insertAdjacentHTML('afterend',' <button id="bWpsPfx" title="Đổi tiền tố số WPS hàng loạt, vd AL-5313- → AL-5494-">✎ Đổi tiền tố…</button>');$('bWpsPfx').onclick=()=>wpsPrefixDialog()}
}catch(e){console.error(e)}return r})(renderB);
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-wren]');if(!b)return;e.preventDefault();e.stopPropagation();wpsDialog('edit',b.dataset.wren)},true);
Object.assign(window,{wpsRenameMany,wpsRenameDialog,wpsPrefixDialog});
