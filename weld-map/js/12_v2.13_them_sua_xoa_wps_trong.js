/* ================= v2.13: thêm / sửa / xóa WPS trong danh mục (bước B) =================
   WPS người dùng thêm được đánh dấu d.user=true. WPS gốc S01–S07 (register
   AL-5627-JEN 2062-2068-PR-01 Rev.02 Section B) không sửa / xóa được, chỉ nhân bản.
   Công cụ vẫn KHÔNG tự gán WPS cho mối hàn: WPS mới chỉ xuất hiện trong danh sách chọn. */
const WPS_PROCS=['GTAW','FCAW','SMAW','GMAW','SAW','GTAW + FCAW','GTAW + SMAW'];
const WPS_STDS=['AWS D1.1 2025','AWS D1.6 2017','ASME IX'];
function wpsGroupOptions(){const g=new Set(GROUP_OPTIONS);(S.wpsDb||[]).forEach(d=>(d.groups||[]).forEach(x=>x&&g.add(x)));(S.materials||[]).forEach(m=>m.group&&g.add(m.group));return [...g]}
function wpsOdText(r){const [a,b]=r;return a==null&&b==null?'All sizes':b==null?'>= '+a:a==null?'<= '+b:a+'~'+b}
function wpsNextNo(){let mx=0;(S.wpsDb||[]).forEach(d=>{const m=/^AL-5627-WPS-S(\d+)$/i.exec(d.no);if(m)mx=Math.max(mx,+m[1])});return 'AL-5627-WPS-S'+String(mx+1).padStart(2,'0')}
function wpsUsedBy(no){return S.welds.filter(w=>wpsAll(w).includes(no))}
function wpsFormHtml(d,isNew){
  const v=k=>esc(d[k]==null?'':d[k]),gs=wpsGroupOptions().filter(Boolean),cur=d.groups||[];
  const other=cur.filter(g=>!gs.includes(g)).join(', ');
  const n=(a,i)=>a&&a[i]!=null?a[i]:'';
  return `<datalist id="wfProcL">${WPS_PROCS.map(p=>`<option value="${esc(p)}">`).join('')}</datalist><datalist id="wfStdL">${WPS_STDS.map(p=>`<option value="${esc(p)}">`).join('')}</datalist>
  <div class="hint small">Nhập đúng theo WPS / PQR đã duyệt. Ô có dấu <b style="color:var(--err)">*</b> bắt buộc. <b>Nhóm base metal</b> và <b>phạm vi chiều dày / OD</b> được dùng để kiểm tra mối hàn ở bước C / D. Công cụ không tự gán WPS mới cho mối hàn nào.</div>
  <div class="frm" style="grid-template-columns:150px minmax(0,1fr) 150px minmax(0,1fr)">
   <label>WPS No. <b style="color:var(--err)">*</b></label><input id="wfNo" value="${v('no')}" placeholder="vd AL-5627-WPS-S08">
   <label>Revision</label><input id="wfRev" value="${v('rev')}">
   <label>Process <b style="color:var(--err)">*</b></label><input id="wfProc" list="wfProcL" value="${v('process')}" placeholder="GTAW / FCAW / SMAW…">
   <label>PQR No.</label><input id="wfPqr" value="${v('pqr')}">
   <label>Standard</label><input id="wfStd" list="wfStdL" value="${v('std')}">
   <label>Base material (ghi theo WPS)</label><input id="wfBase" value="${v('base')}" placeholder="vd Gr-No. I/II or equivalent">
   <label>Groove min (mm) <b style="color:var(--err)">*</b></label><input id="wfGlo" type="number" min="0" step="any" value="${n(d.groove,0)}" placeholder="trống = WPS không ghi giới hạn dưới">
   <label>Groove max (mm)</label><input id="wfGhi" type="number" min="0" step="any" value="${n(d.groove,1)}" placeholder="trống = không giới hạn">
   <label>Pipe OD min (mm)</label><input id="wfOlo" type="number" min="0" step="any" value="${n(d.odRange,0)}" placeholder="trống = mọi cỡ">
   <label>Pipe OD max (mm)</label><input id="wfOhi" type="number" min="0" step="any" value="${n(d.odRange,1)}" placeholder="trống = không giới hạn">
   <label>Fillet thickness</label><input id="wfFil" value="${v('fillet')}" placeholder="vd Unlimited">
   <label>Position</label><input id="wfPos" value="${v('pos')}" placeholder="vd All / Uphill">
   <label>AWS spec / class</label><input id="wfAws" value="${v('aws')}">
   <label>Brand</label><input id="wfBrand" value="${v('brand')}">
   <label>Remarks</label><input id="wfRem" value="${v('remarks')}">
   <label>Nguồn / tài liệu</label><input id="wfSrc" value="${v('src')}" placeholder="vd số WPS register / số phê duyệt">
  </div>
  <div class="frm" style="grid-template-columns:150px minmax(0,1fr)">
   <label>Nhóm base metal <b style="color:var(--err)">*</b></label>
   <div>${gs.map(g=>`<label class="chk" style="display:inline-flex;margin-right:12px"><input type="checkbox" data-wfg="${esc(g)}" ${cur.includes(g)?'checked':''}> ${esc(g)}</label>`).join('')}
    <input id="wfGx" value="${esc(other)}" placeholder="nhóm khác, cách nhau bằng dấu phẩy (vd Q355D)" style="margin-top:4px">
    <div class="small muted">Mối hàn chỉ được báo "SUPPORTED" khi vật liệu A/B có nhóm (đã xác nhận ở bảng vật liệu) nằm trong các nhóm này.</div></div>
  </div>${isNew?'':`<p class="small muted" style="padding:0 12px">Đổi WPS No. sẽ đổi luôn ở ${wpsUsedBy(d.no).length} mối hàn đang dùng WPS này.</p>`}`;
}
/* "20~100" -> [20,100]; ">= 600" -> [600,null]; "<= 60" -> [null,60]; "All sizes" -> [null,null] */
function wpsOdParse(t){t=String(t||'');let m=/(\d+(?:\.\d+)?)\s*(?:~|to|-|÷)\s*(\d+(?:\.\d+)?)/i.exec(t);if(m)return [+m[1],+m[2]];
  m=/(?:>=|≥|min\.?|over|above)\s*(\d+(?:\.\d+)?)/i.exec(t);if(m)return [+m[1],null];m=/(?:<=|≤|max\.?|up to)\s*(\d+(?:\.\d+)?)/i.exec(t);if(m)return [null,+m[1]];return [null,null]}
function wpsReadForm(b,old){
  const g=id=>b.querySelector('#'+id).value.trim(),num=id=>{const s=g(id);if(s==='')return null;const x=Number(s);return isFinite(x)&&x>=0?x:NaN};
  const no=g('wfNo'),proc=g('wfProc');
  if(!no)return 'Nhập WPS No.';
  if(/[<>"]/.test(no))return 'WPS No. không được có ký tự < > "';
  if(S.wpsDb.some(x=>x!==old&&x.no.trim().toLowerCase()===no.toLowerCase()))return `${no} đã có trong danh mục.`;
  if(!proc)return 'Nhập Process.';
  const glo=num('wfGlo'),ghi=num('wfGhi'),olo=num('wfOlo'),ohi=num('wfOhi');
  if([glo,ghi,olo,ohi].some(x=>Number.isNaN(x)))return 'Chiều dày / OD phải là số ≥ 0.';
  if(glo==null&&ghi==null&&!wpsGrooveCo(old))return 'Nhập Groove min (mm), hoặc Groove max nếu WPS chỉ ghi giới hạn trên.';
  if(ghi!=null&&glo!=null&&ghi<glo)return 'Groove max nhỏ hơn Groove min.';
  if(olo!=null&&ohi!=null&&ohi<olo)return 'Pipe OD max nhỏ hơn Pipe OD min.';
  const groups=[...b.querySelectorAll('[data-wfg]')].filter(x=>x.checked).map(x=>x.dataset.wfg).concat(g('wfGx').split(',').map(s=>s.trim()).filter(Boolean));
  const gu=[...new Set(groups)];if(!gu.length)return 'Chọn ít nhất một nhóm base metal.';
  return {no,rev:g('wfRev'),process:proc,pqr:g('wfPqr'),std:g('wfStd'),base:g('wfBase')||gu.join(' / '),groups:gu,groove:[glo,ghi],fillet:g('wfFil'),
    od:wpsOdText([olo,ohi]),odRange:[olo,ohi],pos:g('wfPos'),aws:g('wfAws'),brand:g('wfBrand'),remarks:g('wfRem'),src:g('wfSrc'),user:true};
}
/* mode: 'add' | 'edit' | 'copy' */
async function wpsDialog(mode,no,pre){
  const src=no?S.wpsDb.find(x=>x.no===no):null;if(mode!=='add'&&!src)return;
  const d=pre&&mode==='edit'?Object.assign(clone(src),pre):pre?clone(pre):mode==='edit'?clone(src):mode==='copy'?{...clone(src),no:wpsNextNo(),src:'Nhân bản từ '+src.no}:{no:wpsNextNo(),groove:[null,null],odRange:[null,null],groups:[]};
  if((!d.odRange||d.odRange.every(x=>x==null))&&d.od)d.odRange=wpsOdParse(d.od);if(!d.groove)d.groove=[null,null];
  let err='';
  const r=await ask(mode==='edit'?'Sửa WPS '+src.no:'+ Thêm WPS',(d._note||'')+wpsFormHtml(d,mode!=='edit')+'<div id="wfErr" class="box erb" hidden></div>',
    [{label:mode==='edit'?'Lưu':'Thêm WPS',cls:'pri',value:b=>{const o=wpsReadForm(b,mode==='edit'?src:null);if(typeof o==='string'){const e=b.querySelector('#wfErr');e.hidden=false;e.textContent=o;return false}return o}},{label:'Huỷ',value:null}],true);
  if(!r)return;
  pushUndo();
  if(mode==='edit'){const oldNo=src.no;Object.assign(src,r,{no:oldNo,user:true,edited:true});wpsSel=oldNo;
    if(r.no!==oldNo&&typeof wpsRenameMany==='function'){if(wpsRenameMany({[oldNo]:r.no})<0)refreshAll()}
    else{if(r.no!==oldNo){src.no=r.no;S.welds.forEach(w=>['wps','wps2','wps3','wps4','wps5'].forEach(k=>{if(w[k]===oldNo)w[k]=r.no}));wpsSel=r.no}refreshAll()}
    toast(`Đã lưu WPS ${r.no}`,'ok')}
  else{S.wpsDb.push(r);wpsSel=r.no;refreshAll();toast(`Đã thêm WPS ${r.no}. Chọn ở khung Mối hàn đang chọn (bước C).`,'ok',5000)}
}
async function wpsDelete(no){
  const d=S.wpsDb.find(x=>x.no===no);if(!d)return;
  if(!d.user)return toast('WPS gốc trong register không xóa được.','warn');
  const u=wpsUsedBy(no);
  if(u.length)return ask('Không xóa được WPS',`<p><b>${esc(no)}</b> đang được dùng ở ${u.length} mối hàn: ${esc(u.map(w=>w.id).join(', '))}.</p><p>Đổi WPS của các mối hàn này trước rồi xóa.</p>`);
  if(!await confirmBox('Xóa WPS',`Xóa <b>${esc(no)}</b> khỏi danh mục? Có thể hoàn tác (Ctrl+Z).`,'Xóa',true))return;
  pushUndo();S.wpsDb=S.wpsDb.filter(x=>x!==d);if(wpsSel===no)wpsSel=null;refreshAll();
  if(!wpsSel)$('bDet').innerHTML='<div class="muted" style="padding:14px">Bấm vào một WPS để xem chi tiết.</div>';toast('Đã xóa WPS '+no,'ok')
}
Object.assign(window,{wpsDialog,wpsDelete});
