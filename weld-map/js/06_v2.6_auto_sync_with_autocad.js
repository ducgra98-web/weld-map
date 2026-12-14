/* ================= v2.6: auto-sync with AutoCAD through one DXF file =================
   Chrome / Edge only (File System Access API). The user picks the DXF once; the app checks its
   "last modified" time every 1.5 s. When AutoCAD saves the file (QSAVE / SAVEAS DXF to the same file),
   the file is re-imported: applied directly when every W number matches, otherwise the preview is shown. */
const ACAD_SYNC_MS=1500;
let acadSync={on:false,timer:null,last:0,size:-1,pend:null,busy:false,n:0,lastMsg:'',name:''};
function acadSyncSupported(){return !!(window.showOpenFilePicker&&window.showSaveFilePicker)&&window.isSecureContext!==false}
function acadSyncStatus(msg,lvl){acadSync.lastMsg=msg;const el=$('cadSyncSt');if(el){el.textContent=msg;el.style.color=lvl==='bad'?'var(--bad)':lvl==='ok'?'var(--ok)':''}
  const b=$('cadSyncBtn');if(b){b.classList.toggle('on',acadSync.on);b.textContent=acadSync.on?'⟳ Đồng bộ AutoCAD: BẬT':'⟳ Đồng bộ AutoCAD'}}
async function acadPerm(h){try{const o={mode:'readwrite'};if(h.queryPermission&&await h.queryPermission(o)==='granted')return true;if(h.requestPermission)return (await h.requestPermission(o))==='granted';return true}catch(e){return true}}
async function acadSyncToggle(){
  if(acadSync.on)return acadSyncStop('Đã tắt đồng bộ.');
  if(!acadSyncSupported())return ask('Đồng bộ AutoCAD',`<p>Trình duyệt này không cho trang web theo dõi file trên máy (cần <b>Google Chrome</b> hoặc <b>Microsoft Edge</b> bản mới, mở file HTML trực tiếp).</p><p>Vẫn làm được bằng tay: <b>→ AutoCAD</b> để ghi DXF, sửa trong AutoCAD, <span class="mono">SAVEAS → DXF</span>, rồi bấm <b>← Nhập DXF</b>.</p>`);
  if(!pdfDoc)return toast('Mở bản vẽ PDF ở bước A trước','warn');
  let h=acadHandle;
  if(!h){const c=await ask('Đồng bộ AutoCAD',`<p>Chọn file DXF dùng chung giữa công cụ và AutoCAD:</p><ul class="small"><li><b>Tạo file mới</b>: công cụ ghi bản vẽ hiện tại (${cadModel&&cadMode?liveSheets().length+' khung':'tờ '+curSheet}) ra file DXF, rồi anh mở file đó trong AutoCAD.</li><li><b>Chọn file có sẵn</b>: file DXF đã xuất từ công cụ trước đây (đang mở trong AutoCAD).</li></ul>`,
      [{label:'Tạo file mới',cls:'pri',value:'new'},{label:'Chọn file có sẵn',value:'open'},{label:'Huỷ',value:null}]);
    if(!c)return;
    if(c==='new'){await cadSendAcad();h=acadHandle;if(!h)return}
    else{try{[h]=await window.showOpenFilePicker({types:[{description:'AutoCAD DXF',accept:{'application/dxf':['.dxf']}}],multiple:false})}catch(e){return}acadHandle=h}}
  if(!await acadPerm(h))return toast('Chưa được cấp quyền đọc / ghi file','warn');
  try{const f=await h.getFile();acadSync.last=f.lastModified;acadSync.size=f.size}catch(e){return ask('Đồng bộ AutoCAD','Không đọc được file: '+esc(e.message||e))}
  acadSync.on=true;acadSync.name=h.name;acadSync.pend=null;clearInterval(acadSync.timer);acadSync.timer=setInterval(acadSyncTick,ACAD_SYNC_MS);
  acadSyncStatus(`Đang theo dõi ${h.name}`,'ok');log(`Đồng bộ AutoCAD: theo dõi ${h.name}. Sửa trong AutoCAD rồi lưu (QSAVE) đúng file này dạng DXF, công cụ tự cập nhật.`,'OK');
  if(!acadSyncTold){acadSyncTold=true;ask('Đồng bộ AutoCAD: BẬT',`<p>Đang theo dõi <b class="mono">${esc(h.name)}</b> (kiểm tra mỗi ${ACAD_SYNC_MS/1000} giây).</p><ol class="small"><li>Trong AutoCAD mở đúng file này (<span class="mono">OPEN</span>, kiểu file DXF).</li><li>Sửa bản vẽ, dời ô W… rồi <span class="mono">QSAVE</span> (Ctrl+S). Nếu AutoCAD hỏi định dạng thì chọn <b>DXF</b>, lưu đè đúng file đó, không đổi tên.</li><li>Công cụ tự nhập lại: khớp ô W theo số W1, W2…, cập nhật bảng Weld Map. Nếu có số W lạ, ô W bị mất hoặc mũi tên không gán được thì hiện bảng xem trước để anh quyết định.</li></ol><p class="small muted">Chiều ngược lại: sửa trong công cụ rồi bấm <b>→ AutoCAD</b> (ghi đè file), trong AutoCAD đóng file rồi mở lại để thấy thay đổi. Giữ trang này mở thì đồng bộ mới chạy.</p>`)}
}
let acadSyncTold=false;
function acadSyncStop(msg){clearInterval(acadSync.timer);acadSync.timer=null;acadSync.on=false;acadSync.pend=null;acadSyncStatus(msg||'');if(msg)toast(msg)}
async function acadSyncTick(){
  if(!acadSync.on||acadSync.busy||!acadHandle)return;if(!$('mAsk').hidden)return;
  acadSync.busy=true;
  try{const f=await acadHandle.getFile();
    if(f.lastModified===acadSync.last&&f.size===acadSync.size){acadSync.pend=null;return}
    // wait one more tick with the same time and size, so AutoCAD has finished writing
    if(!acadSync.pend||acadSync.pend.t!==f.lastModified||acadSync.pend.s!==f.size){acadSync.pend={t:f.lastModified,s:f.size};acadSyncStatus('Phát hiện file thay đổi, chờ AutoCAD lưu xong…');return}
    acadSync.last=f.lastModified;acadSync.size=f.size;acadSync.pend=null;
    const r=await importDxfFile(f,{auto:true});const tm=new Date().toLocaleTimeString();acadSync.n++;
    if(r&&r.applied)acadSyncStatus(`Đã cập nhật lúc ${tm}${r.preview?' (đã xem trước)':''} · ${r.matched} ô W khớp${r.changed?', '+r.changed+' ô đổi':''}`,'ok');
    else acadSyncStatus(`File đổi lúc ${tm}, chưa áp dụng (huỷ hoặc lỗi). Lưu lại trong AutoCAD để thử lại.`,'bad');}
  catch(e){console.warn(e);acadSyncStatus('Không đọc được file: '+(e.message||e)+'. Đồng bộ vẫn bật, sẽ thử lại.','bad')}
  finally{acadSync.busy=false}
}
/* the app writes the file itself (→ AutoCAD): remember the new time so it is not re-imported */
async function acadSyncAfterWrite(){if(!acadSync.on||!acadHandle)return;try{const f=await acadHandle.getFile();acadSync.last=f.lastModified;acadSync.size=f.size;acadSync.pend=null;acadSyncStatus(`Đã ghi ${f.name} lúc ${new Date().toLocaleTimeString()} · đang theo dõi`,'ok')}catch(e){}}
