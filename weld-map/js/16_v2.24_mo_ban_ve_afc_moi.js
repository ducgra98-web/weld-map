/* ================= v2.24: mở bản vẽ AFC mới =================
   Không còn dữ liệu mặc định DFS-0001 (bản vẽ nhúng, 20 mối hàn đề xuất, BOM, số bản vẽ).
   Khi chọn / kéo thả một PDF AFC mới:
   - nếu đang có dữ liệu của bản vẽ khác: hỏi xóa dữ liệu bản vẽ cũ (mối hàn, BOM, CAD, thông tin bản vẽ / Weld Map)
     hay giữ lại (vd chỉ đổi revision). WPS, vật liệu, cài đặt luôn giữ. Khôi phục được ở bước A.
   - tự đọc bảng BOM trong lớp chữ PDF: BOM trống -> nạp thẳng; BOM cũ giữ lại -> mở bảng xem trước để chọn. */
async function afcOpenNew(bytes,name){
  const has=(S.welds||[]).length||(S.bom||[]).length||Object.keys(S.cad||{}).length||(S.extraSheets||[]).length;
  const same=pdfDoc&&S.drawing.fileName&&S.drawing.fileName===name;
  let mode='new';
  if(has&&!same){
    const v=await ask('Mở bản vẽ AFC mới',`<p>Đang có dữ liệu của bản vẽ <b>${esc(S.drawing.no||S.drawing.fileName||'trước')}</b>: ${S.welds.length} mối hàn, ${(S.bom||[]).length} dòng BOM${Object.keys(S.cad||{}).length?', CAD':''}.</p>
      <p>Mở <b>${esc(name)}</b> như thế nào?</p>
      <label class="chk" style="color:var(--ink);display:flex;gap:6px;margin:6px 0"><input type="radio" name="afcM" value="new" checked><span><b>Bản vẽ mới</b>: xóa mối hàn, BOM, CAD, thông tin bản vẽ / Weld Map cũ, tự nhập BOM của bản vẽ mới. Giữ WPS, vật liệu, cài đặt.</span></label>
      <label class="chk" style="color:var(--ink);display:flex;gap:6px;margin:6px 0"><input type="radio" name="afcM" value="keep"><span><b>Giữ dữ liệu</b>, chỉ thay file PDF (vd cùng bản vẽ, revision mới). BOM mới được so với BOM cũ để chọn.</span></label>
      <p class="small muted" style="margin:6px 0 0">Dữ liệu bị xóa khôi phục được bằng nút khôi phục ở bước A.</p>`,[{label:'Mở',cls:'pri',value:b=>b.querySelector('[name="afcM"]:checked').value},{label:'Huỷ',value:null}]);
    if(!v)return;mode=v;
    if(mode==='new')await clearInputsApply({pdf:false,info:true,bom:true,welds:true,cfg:false});
  }
  await loadPdfBytes(bytes,name);
  if(!pdfDoc||pdfBytes!==bytes)return;
  await afcAutoBom(mode,name);
}
async function afcAutoBom(mode,name){
  let res;try{prog(.5,'Đang đọc BOM…');res=bomPdfParse(await wpsPdfItems(pdfBytes))}catch(e){console.error(e);res={rows:[],warn:[]}}finally{prog(0)}
  /* v2.54: bản vẽ dùng mã chữ (EN12, DR16…) hoặc bảng MTO không có cột QTY rõ: lấy bảng vật tư dùng chung (cùng lõi đọc với Steel Plate Cutting) */
  if(res.rows.filter(r=>!r.dup).length<4&&window.BanVe){const n=await afcBomChung(name,mode,res.rows.length);if(n)return n}
  if(!res.rows.length){toast('Không tìm thấy bảng BOM (ITEM / DESCRIPTION / QTY) trong lớp chữ của PDF. Nhập BOM ở bước B.','warn',8000);log('Không tự nhập được BOM: không thấy bảng BOM trong '+name,'WARN');return 0}
  if(mode==='keep'&&(S.bom||[]).length){toast(`Tìm thấy ${res.rows.length} dòng BOM trong bản vẽ mới. So với BOM hiện tại rồi chọn.`,'ok',5000);showSec('sB');bomAfcImport();return res.rows.length}
  const rows=res.rows.filter(r=>!r.dup);
  pushUndo();
  S.bom=rows.map(r=>({item:r.item,desc:r.desc,qty:r.qty==null?0:r.qty,size:r.size,spec:r.spec,material:r.material,sheets:r.sheets||'',nonWelded:!!r.nonWelded,src:`AFC PDF trang ${r._p}`}));
  refreshAll();
  const pg=[...new Set(rows.map(r=>r._p))].join(', ');
  toast(`Đã tự nhập ${rows.length} dòng BOM từ ${name} (trang ${pg}). Kiểm tra ở bước B.`,'ok',8000);
  log(`Tự nhập BOM: ${rows.length} dòng từ trang ${pg} của ${name}.`+(res.warn.length?' Lưu ý: '+res.warn.join(' '):''),res.warn.length?'WARN':'OK');
  return rows.length;
}
async function afcBomChung(name,mode,own){let rows=[];const by=pdfBytes;
  try{prog(.3,'Đang đọc bảng vật tư…');rows=BanVe.toWm(await BanVe.bom(pdfBytes.slice(),name,{say:(n,t)=>prog(.3+.6*n/t,'Đang đọc bảng vật tư, trang '+n+'/'+t)}))}catch(e){console.error(e);log('Không đọc được bảng vật tư dùng chung: '+e.message,'WARN')}finally{prog(0)}
  if(rows.length<=Math.max(own,3)||pdfBytes!==by)return 0;
  if(mode==='keep'&&(S.bom||[]).length){const v=await ask('Bảng vật tư của bản vẽ mới',`<p>Đọc được <b>${rows.length}</b> mã trong <b>${esc(name)}</b>. BOM đang có ${S.bom.length} dòng.</p>`,[{label:'Thay BOM đang có',cls:'pri',value:1},{label:'Giữ BOM đang có',value:0}]);if(!v)return S.bom.length}
  pushUndo();S.bom=rows;refreshAll();toast(`Đã tự nhập ${rows.length} mã từ bảng vật tư của ${name}. Kiểm tra ở bước B.`,'ok',8000);log(`Tự nhập BOM: ${rows.length} mã từ bảng vật tư dùng chung (${name}).`,'OK');return rows.length}
Object.assign(window,{afcOpenNew,afcAutoBom});
