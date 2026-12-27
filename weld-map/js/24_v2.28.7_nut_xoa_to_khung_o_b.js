/* v2.28.7: nút xóa tờ / khung ở bước A */
function aShDeleted(s){return (S.delSheets||[]).map(Number).includes(+s)}
function aShBtn(s){if(aShDeleted(s))return `<button class="sm" data-shres="${s}" title="Khôi phục tờ đã xóa">↺ Khôi phục</button>`;
  return `<button class="sm dng" data-shdel="${s}" title="${isExtra(s)?'Xóa khung thêm này':'Xóa (ẩn) tờ này khỏi Weld Map'}">🗑</button>`}
async function aSheetDel(s){s=+s;const ws=sortWelds(S.welds.filter(w=>w.sheet===s));
  if(ws.length)return ask('Chưa xóa được tờ '+s,`<p>Tờ ${s} còn <b>${ws.length} mối hàn</b>: <b>${esc(ws.map(w=>w.id).join(', '))}</b>.</p><p>Xóa hoặc chuyển các mối hàn này sang tờ khác trước (ô "Tờ" của mối hàn, hoặc kéo trong CAD). Chương trình không tự xóa mối hàn.</p>`);
  const live=liveSheets();if(live.length<=1)return toast('Phải còn ít nhất 1 tờ','warn');
  const x=extraGet(s);
  if(x&&s===nPages()){ /* khung thêm ở cuối: xóa hẳn */
    if(!await confirmBox('Xóa khung thêm',`Xóa hẳn <b>tờ ${s}</b> (${esc(x.name||('Khung thêm – mẫu tờ '+x.tpl))})?<br>Nét CAD, bảng Weld Map và khung tên của tờ này cũng bị xóa. Có thể Ctrl+Z.`,'Xóa',true))return;
    if(typeof cadModel!=='undefined'&&cadModel&&typeof cadModelFlush==='function')cadModelFlush();
    pushUndoAll('sheet',s);S.extraSheets=(S.extraSheets||[]).filter(e=>+e.s!==s);if(S.cad)delete S.cad[s];if(S.tables)delete S.tables[s];if(S.titleBlocks)delete S.titleBlocks[s];
    S.delSheets=(S.delSheets||[]).map(Number).filter(v=>v!==s);
    if(typeof cadModel!=='undefined'&&cadModel&&typeof cadModelBuild==='function'){await cadModelBuild();vp1=cadModel.vp;layoutPage()}
    if(curSheet===s||curSheet>nPages())await gotoSheet(liveSheets()[0]||1,true);
    refreshAll();if(typeof cadRefresh==='function')cadRefresh();log('Đã xóa khung thêm tờ '+s+'. Còn '+nPages()+' tờ.','OK');return toast('Đã xóa khung thêm tờ '+s,'ok')}
  return cadDelFrames([s])}
async function aSheetRestore(s){await cadRestoreFrame(s)}
