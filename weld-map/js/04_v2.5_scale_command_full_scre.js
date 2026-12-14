/* ================= v2.5: SCALE command, full-screen CAD, send DXF to AutoCAD ================= */
/* scale selected CAD entities, weld marks and WM blocks about a base point (PDF / model coords) */
function cadScaleEnts(list,bx,by,f){list.forEach(e=>{
  if(e.t==='L'){for(let i=0;i<e.p.length;i+=2){e.p[i]=r2(bx+(e.p[i]-bx)*f);e.p[i+1]=r2(by+(e.p[i+1]-by)*f)}}
  else if(e.t==='I'){e.m=[e.m[0]*f,e.m[1]*f,e.m[2]*f,e.m[3]*f,+(bx+(e.m[4]-bx)*f).toFixed(4),+(by+(e.m[5]-by)*f).toFixed(4)]}
  else{e.x=r2(bx+(e.x-bx)*f);e.y=r2(by+(e.y-by)*f);if(e.t==='C')e.r=r2(e.r*f);if(e.t==='T')e.h=r2(e.h*f)}
  cadBBox(e)})}
function cadXScale(bx,by,f){const st=cadXState(),F=q=>({x:bx+(q.x-bx)*f,y:by+(q.y-by)*f});
  st.w.forEach(q=>{const w=getW(q.uid);if(!w)return;const nb=F(q.b),s=cadModel&&cadMode?cadSheetAtX(nb.x):w.sheet,o=cadOff(s);w.sheet=s;w.bubble={x:r2(nb.x-o.x),y:r2(nb.y-o.y)};w.targets=q.t.map(t=>{const n=F(t);return {x:r2(n.x-o.x),y:r2(n.y-o.y)}})});
  st.b.forEach(q=>{const o=cadOff(q.s),r=blkRefS(q.k,q.s),n=F(q);r.x=r2(n.x-o.x);r.y=r2(n.y-o.y);if(q.k==='tbl')r.k=+Math.min(4,Math.max(0.3,(+r.k||1)*f)).toFixed(3)})}
let cadScaleLast=2;
async function cadScaleAt(p){
  const sel=cadSelected(),hasX=cadSelX.size>0;if(!sel.length&&!hasX){toast('CAD: chọn đối tượng trước (công cụ Chọn), rồi bấm Scale','warn');return}
  cadPts=[p];cadTmp();
  const v=await ask('Scale',`<div class="frm" style="padding:0"><label>Điểm gốc</label><span class="small mono">x ${p.x.toFixed(1)}  y ${p.y.toFixed(1)}</span>
    <label>Hệ số scale</label><input id="scF" type="number" step="any" min="0.001" value="${cadScaleLast}" style="width:100px">
    <label></label><span class="small muted">vd 2 = phóng to gấp đôi, 0.5 = thu nhỏ một nửa. Áp dụng cho ${sel.length} nét CAD${hasX?' và '+cadSelX.size+' ô W / bảng (ô W giữ nguyên cỡ chữ, chỉ dời vị trí)':''}.</span></div>`,
    [{label:'Scale',cls:'pri',value:b=>{const f=+b.querySelector('#scF').value;if(!(f>0)){toast('Hệ số phải lớn hơn 0','warn');return false}return f}},{label:'Huỷ',value:null}]);
  cadPts=[];cadTmp();if(!v||v===1)return;cadScaleLast=v;
  let app=null;if(hasX){app={before:snapshot()};cadXScale(p.x,p.y,v);app.after=snapshot()}
  const before=sel.map(e=>JSON.parse(JSON.stringify(e)));cadScaleEnts(sel,p.x,p.y,v);cadCommit(before,sel,'scale ×'+v,app);
  toast(`CAD: đã scale ×${v} (${sel.length} nét${hasX?', '+cadSelX.size+' ô W / bảng':''})`,'ok');
}
/* full-screen CAD view: double-click the grey area, the ⛶ button; double-click again or Esc to leave */
function cadFullOn(){const el=document.querySelector('#sC .tw.viewer');return !!(el&&el.classList.contains('cadfull'))}
async function cadFull(on){
  const el=document.querySelector('#sC .tw.viewer');if(!el)return;if(on==null)on=!cadFullOn();
  el.classList.toggle('cadfull',on);$('cadFullBtn')&&($('cadFullBtn').textContent=on?'⛶ Thu nhỏ':'⛶ Toàn màn hình');
  try{if(on&&el.requestFullscreen&&!document.fullscreenElement)await el.requestFullscreen();else if(!on&&document.fullscreenElement)await document.exitFullscreen()}catch(e){}
  setTimeout(()=>{if(cadModel&&cadMode)cadFitAll();else fitPage()},120);
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&cadFullOn())cadFull(false)});
function cadGreyAt(e){const v=$('viewer');if(e.target===v)return true;if(!(cadModel&&cadMode)||!vp1)return false;
  const p=evtToPdf(e);return !cadModel.order.some(s=>{const o=cadModel.off[s];return p.x>=o.x0&&p.x<=o.x1&&p.y>=(cadModel.H-o.h)-0&&p.y<=cadModel.H})||p.y<0||p.y>cadModel.H}
/* send to AutoCAD: a browser page cannot drive a running AutoCAD. Best we can do: keep writing the SAME
   DXF file (Chrome / Edge "save to file" permission), so AutoCAD can re-insert / re-open it after each change. */
let acadHandle=null,acadTold=false;
function acadGuide(saved,name){
  return ask('Gửi sang AutoCAD',`<p><b>${saved?'Đã ghi file':'Đã tải file'} <span class="mono">${esc(name)}</span>.</b></p>
   <p class="small">Trang HTML chạy trong trình duyệt nên <b>không điều khiển trực tiếp được AutoCAD</b> đang mở trên máy (trình duyệt chặn vì bảo mật). Cách dùng thay thế:</p>
   <ol class="small"><li><b>Sửa xong trong AutoCAD, đưa về công cụ:</b> <span class="mono">SAVEAS</span> → chọn kiểu <b>DXF</b> (bất kỳ phiên bản) → trong công cụ bấm <b>← Nhập DXF</b> chọn file đó. Không xóa lớp <span class="mono">WM_META</span> (đang khóa đông) và giữ nguyên chữ W1, W2… trên lớp WELD_MAP.</li><li><b>Mở như bản vẽ mới:</b> trong AutoCAD gõ <span class="mono">OPEN</span>, chọn kiểu file DXF, chọn file trên. Hoặc kéo file thả vào cửa sổ AutoCAD.</li>
   <li><b>Chèn vào bản vẽ đang mở (giữ liên kết):</b> gõ <span class="mono">INSERT</span> → Browse → chọn file DXF → đặt tại 0,0, tỷ lệ 1. Lần sau sửa trong công cụ rồi bấm lại <b>→ AutoCAD</b>${saved?' (file được ghi đè đúng chỗ cũ)':' (lưu đè đúng file cũ)'}, trong AutoCAD chạy lại <span class="mono">INSERT</span> chọn đúng file đó, AutoCAD hỏi <i>"Redefine block?"</i> → <b>Yes</b> là bản vẽ cập nhật.</li></ol>
   <p class="small muted">Đơn vị DXF: mm trên giấy × tỷ lệ ${esc((S.cadCfg&&S.cadCfg.scale)||1)} (đổi ở tab CAD). Lớp WELD_MAP, WELD_MAP_TABLE chứa ô W và bảng. Chữ tiếng Việt bị bỏ dấu, logo không đưa vào DXF.</p>`);
}
async function cadSendAcad(){
  const sheets=cadModel&&cadMode?liveSheets():[curSheet];
  const txt=exportDxf(sheets,{noDownload:true});if(typeof txt!=='string')return;
  const name=dxfName(sheets);
  if(window.showSaveFilePicker&&window.isSecureContext!==false){
    try{if(!acadHandle)acadHandle=await window.showSaveFilePicker({suggestedName:name,types:[{description:'AutoCAD DXF',accept:{'application/dxf':['.dxf']}}]});
      const w=await acadHandle.createWritable();await w.write(new Blob([txt],{type:'application/dxf'}));await w.close();await acadSyncAfterWrite();
      log(`Đã ghi DXF cho AutoCAD: ${acadHandle.name} (${sheets.length} khung)`,'OK');toast('Đã ghi đè '+acadHandle.name+'. Trong AutoCAD chạy lại INSERT (Redefine = Yes) hoặc mở lại file.','ok',7000);
      if(!acadTold){acadTold=true;acadGuide(true,acadHandle.name)}return}
    catch(e){if(e&&e.name==='AbortError')return;acadHandle=null;console.warn(e)}}
  download(new Blob([txt],{type:'application/dxf'}),name);acadGuide(false,name);
}
