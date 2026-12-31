/* ---------------- navigation ---------------- */
function showSec(id){
  curSec=id;document.querySelectorAll('.sec').forEach(s=>s.classList.toggle('on',s.id===id));
  document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.s===id));
  if(id==='sC'&&vp1){if(firstFit){firstFit=false;fitPage()}else{layoutPage();scheduleRender()}drawOverlay()}
  renderSec(id);
}
function renderSec(id){({sA:renderA,sB:renderB,sC:renderC,sD:renderD,sE:renderE,sF:renderF})[id]()}
function opt(list,val,blank){return (blank!=null?`<option value="">${esc(blank)}</option>`:'')+list.map(o=>{const v=typeof o==='string'?o:o[0],l=typeof o==='string'?o:o[1];return `<option value="${esc(v)}" ${String(v)===String(val)?'selected':''}>${esc(l)}</option>`}).join('')}
function sheetName(i){{const x=extraGet(i);if(x)return x.name||('Khung thêm – mẫu tờ '+x.tpl)}return /DFS-0001/i.test(S.drawing.no)&&SHEET_NAMES_DFS[i]?SHEET_NAMES_DFS[i]:''}
function totPts(list){return list.reduce((a,w)=>a+(+w.qty||0),0)}
function renderNav(){
  const v=validate(),per={COMPLETE:0,WARNING:0,ENG:0};S.welds.forEach(w=>per[weldStatus(w)]++);
  const set=(id,t,c)=>{const e=$(id);e.textContent=t;e.className='badge'+(c?' '+c:'')};
  set('nbA',pageCount?pageCount+' tờ':'-',pageCount?'ok':'');
  set('nbB',S.materials.filter(m=>!m.confirmed).length?S.materials.filter(m=>!m.confirmed).length+' VL chưa XN':'OK',S.materials.some(m=>!m.confirmed)?'wr':'ok');
  set('nbC',wCount(S.welds)+' W',S.welds.length?'ok':'');
  set('nbD',per.ENG?per.ENG+' ENG':per.WARNING?per.WARNING+' WARN':S.welds.length?'OK':'-',per.ENG?'bad':per.WARNING?'wr':'ok');
  set('nbE',S.welds.length+' dòng','');
  set('nbF',stLabel(v.overall),v.overall==='ENG'?'bad':v.overall==='WARNING'?'wr':'ok');
}

/* ---------------- A. drawing ---------------- */
function renderA(){
  renderClrRestore();
  const n=nPages();$('aEmpty').style.display=pageCount?'none':'block';
  $('aFile').textContent=pageCount?`${S.drawing.fileName||'bản vẽ'} · ${pageCount} tờ`:'Chưa mở bản vẽ';
  $('aStats').textContent=pageCount?`${wCount(S.welds)} mối hàn · ${totPts(S.welds)} ${posOn()?'POS':'điểm'}`:'';
  $('aTbl').querySelector('tbody').innerHTML=!pageCount?'':Array.from({length:nPages()},(_,i)=>{const s=i+1,ws=S.welds.filter(w=>w.sheet===s),ps=pageSizes[s]||pageSizes[extraTplPage(s)]||{},t=S.tables[s]||{show:false,scope:'sheet'};
    const fmt=ps.w?(Math.abs(ps.w-1191)<3&&Math.abs(ps.h-842)<3?'A3 ngang':'')+` (${Math.round(ps.w)}×${Math.round(ps.h)} pt)`:'';
    return `<tr data-s="${s}" class="${s===curSheet?'sel':''}"${aShDeleted(s)?' style="opacity:.45"':''}><td><b>${s} / ${n}</b></td><td>${esc(sheetName(s)||'-')}</td><td>${fmt}</td><td class="r">${ws.length}</td><td class="r">${totPts(ws)}</td>
    <td><label class="chk"><input type="checkbox" data-tshow="${s}" ${t.show?'checked':''}> in bảng</label> <select class="sm" data-tscope="${s}">${opt([['sheet','mối hàn của tờ này'],['all','tất cả mối hàn']],t.scope)}</select></td><td>${aShBtn(s)}</td></tr>`}).join('');
  const d=S.drawing,m=S.weldMap;
  $('aDet').innerHTML=`<h3>Thông tin bản vẽ &amp; Weld Map</h3>
  <div class="frm"><label>Số bản vẽ</label><input data-d="no" value="${esc(d.no)}"><label>Revision</label><input data-d="rev" value="${esc(d.rev)}"><label>Tên bản vẽ</label><input data-d="title" value="${esc(d.title)}"><label>File PDF</label><span class="small muted">${esc(d.fileName||'-')}</span></div>
  <div class="subh">Weld Map</div>
  <div class="frm">
  <label>Ghi chú</label><textarea data-m="notes" style="min-height:90px">${esc(m.notes)}</textarea></div>
  <div class="pad small muted">Ghi chú được in ở cuối tờ bảng Weld Map và trong file Excel.</div>`;
}

/* ---------------- B. WPS & materials ---------------- */
function renderB(){try{renderProf();renderWt();renderSz()}catch(e){console.error(e)}
  $('bWps').querySelector('tbody').innerHTML=S.wpsDb.map(d=>`<tr data-wps="${esc(d.no)}" class="${d.no===wpsSel?'sel':''}"><td><b>${esc(d.no)}</b>${d.user?' <span class="chip" title="Người dùng thêm">thêm</span>':''}</td><td>${esc(d.rev)}</td><td>${esc(d.process)}</td><td>${esc(d.std)}</td><td>${esc(d.base)}</td><td>${esc(wpsGrooveHien(d))}</td><td>${esc(d.od)}</td><td class="r">${S.welds.filter(w=>wpsAll(w).includes(d.no)).length}</td></tr>`).join('');
  $('bMat').querySelector('tbody').innerHTML=S.materials.map((m,i)=>`<tr><td><input data-m="${i}" data-f="name" value="${esc(m.name)}" style="width:140px"></td><td><select data-m="${i}" data-f="group">${opt(wpsGroupOptions().map(g=>[g,g||'(chưa chọn)']),m.group)}</select></td><td class="c"><input type="checkbox" data-m="${i}" data-f="confirmed" ${m.confirmed?'checked':''}></td><td><input data-m="${i}" data-f="ref" value="${esc(m.ref)}" placeholder="số phê duyệt WE" style="width:190px"></td><td class="msg">${esc(m.note)}</td></tr>`).join('');
  $('bBom').querySelector('tbody').innerHTML=(S.bom||[]).map((b,i)=>`<tr><td><input data-bi="${i}" data-f="item" value="${esc(b.item)}" style="width:44px"></td><td><input data-bi="${i}" data-f="desc" value="${esc(b.desc)}" style="width:150px"></td><td class="r"><input type="number" min="0" step="1" data-bi="${i}" data-f="qty" value="${esc(b.qty)}" style="width:56px"></td><td><input data-bi="${i}" data-f="size" value="${esc(b.size)}" style="width:170px"></td><td><input data-bi="${i}" data-f="spec" value="${esc(b.spec||'')}" style="width:90px"></td><td><input data-bi="${i}" data-f="material" value="${esc(b.material||'')}" style="width:96px"></td><td><input data-bi="${i}" data-f="sheets" value="${esc(b.sheets||'')}" placeholder="mọi tờ" style="width:48px"></td><td class="c"><input type="checkbox" data-bi="${i}" data-f="nonWelded" ${b.nonWelded?'checked':''}></td><td><button class="sm dng" data-bdel="${i}">✕</button></td></tr>`).join('');
  const d=S.wpsDb.find(x=>x.no===wpsSel);
  if(d)$('bDet').innerHTML=`<h3>${esc(d.no)}</h3><div class="kv">${[['Revision',d.rev],['Process',d.process],['PQR No.',d.pqr],['Standard',d.std],['Base material',d.base],['Groove thickness (mm)',wpsGrooveHien(d)],['Fillet thickness',d.fillet],['Pipe O.D. (mm)',d.od],['Position',d.pos],['AWS spec / class',d.aws],['Brand',d.brand],['Remarks',d.remarks||'-'],['Nguồn',d.user?('Người dùng thêm'+(d.src?' – '+d.src:'')):'AL-5627-JEN 2062-2068-PR-01 Rev.02, Section B'],['Nhóm base metal (kiểm tra)',(d.groups||[]).join(', ')],['Mối hàn đang dùng',S.welds.filter(w=>wpsAll(w).includes(d.no)).map(w=>w.id).join(', ')||'-']].map(r=>`<div>${esc(r[0])}</div><div>${esc(r[1])}</div>`).join('')}</div>
  <div class="bar" style="padding:0 12px 8px">${d.user?`<button class="sm" onclick="wpsDialog('edit',this.dataset.no)" data-no="${esc(d.no)}">Sửa</button><button class="sm dng" onclick="wpsDelete(this.dataset.no)" data-no="${esc(d.no)}">Xóa</button>`:''}<button class="sm" onclick="wpsDialog('copy',this.dataset.no)" data-no="${esc(d.no)}">Nhân bản thành WPS mới</button></div>
${d.user?'':`<div class="box wrb">WPS register không ghi Q355D hoặc ASTM A106 Gr B cho WPS kết cấu nào. Phạm vi áp dụng cho các vật liệu này là <b>TO BE CONFIRMED</b> cho tới khi bạn xác nhận nhóm vật liệu.</div>`}`;
}
function readMaterials(){
  const out=clone(S.materials);document.querySelectorAll('#bMat [data-m]').forEach(el=>{out[+el.dataset.m][el.dataset.f]=el.type==='checkbox'?el.checked:el.value});return out;
}
function saveMaterials(){
  const out=readMaterials().filter(m=>m.name.trim());
  const bad=out.find(m=>m.confirmed&&(!m.group||!String(m.ref).trim()));
  if(bad){toast(`"${bad.name}": muốn xác nhận phải chọn nhóm và ghi tham chiếu xác nhận.`,'err',6000);return false}
  pushUndo();S.materials=out;refreshAll();toast('Đã lưu bảng vật liệu','ok');return true;
}

/* ---------------- C. marking ---------------- */
function renderSheetSel(){
  const n=nPages();$('cSheet').innerHTML=Array.from({length:pageCount?nPages():0},(_,i)=>`<option value="${i+1}" ${i+1===curSheet?'selected':''}>Tờ ${i+1} / ${n}${sheetName(i+1)?' – '+sheetName(i+1):''}${isDelSheet(i+1)?' [ĐÃ XÓA KHUNG]':''} (${S.welds.filter(w=>w.sheet===i+1).length} W)</option>`).join('');
  const ws=S.welds.filter(w=>w.sheet===curSheet);$('cStats').textContent=pageCount?`${ws.length} mối hàn · ${totPts(ws)} điểm trên tờ này`:'';
  $('showTB').checked=!!(S.titleBlocks[curSheet]&&S.titleBlocks[curSheet].show);$('showTbl').checked=!!(S.tables[curSheet]&&S.tables[curSheet].show);
  const pr=false;
  $('banner').style.display=pr?'block':'none';
  $('banner').innerHTML='<b>DANH SÁCH ĐỀ XUẤT (PROPOSED)</b> – các mối hàn nạp sẵn là đề xuất ban đầu từ việc đọc bản vẽ, chưa được duyệt; cần Welding Engineer xem xét trước khi phát hành cho chế tạo.';
}
function renderC(){
  document.querySelectorAll('.wtabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===cTab));
  const host=$('cDet');
  if(cTab==='cad')return cadPanel(host);
  if(cTab==='list')return renderList(host);
  if(cTab==='set')return renderSettings(host);
  const w=getW(selUid);
  if(!w){host.innerHTML=`<div class="pad" style="padding-top:12px"><b>Chưa chọn mối hàn.</b><p class="small muted">Bấm vào một ô W trên bản vẽ, hoặc chọn ở tab <b>Danh sách mối hàn</b>. Muốn thêm mới: bấm <b>+ Thêm mối hàn</b> rồi bấm vào vị trí hàn trên bản vẽ.</p>
    <p class="small">Mối hàn trên tờ ${curSheet}:</p><div>${sortWelds(S.welds.filter(x=>x.sheet===curSheet)).map(x=>`<button class="sm" data-pick="${x.uid}" style="margin:2px">${esc(x.id)}</button>`).join('')||'<span class="muted small">(chưa có)</span>'}</div></div>`;
    host.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>selectWeld(b.dataset.pick,true));return}
  const iss=weldIssues(w),st=weldStatus(w),wc=wpsCheck(w),n=nPages();
  const wpsOpts=S.wpsDb.map(d=>[d.no,wpsShort(d.no)+' – '+d.process]);
  host.innerHTML=`
  <div class="pad" style="padding-top:10px;display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span class="wid" style="font-size:18px">${esc(w.id)}</span><span class="chip s-${st}">${st}</span></div>
  <div class="pad" style="display:flex;gap:4px;flex-wrap:wrap"><button class="sm" id="pDup">Nhân bản</button><button class="sm" id="pLeader">+ Thêm mũi tên</button><button class="sm" id="pPlace">${w.bubble?'Đặt lại vị trí':'Đặt lên bản vẽ'}</button><button class="sm" id="pGo">Tới vị trí</button><button class="sm dng" id="pDel">Xóa</button></div>
  ${(()=>{const oth=sortWelds(S.welds.filter(x=>x!==w&&x.sheet===w.sheet&&x.bubble));if(!oth.length||!w.bubble)return '';const o=opt(oth.map(x=>[x.uid,x.id+(x.items?' ('+x.items+')':'')]),'');
    return `<div class="subh">Gộp ô / chuyển mũi tên sang ô khác</div><div class="pad" style="display:flex;gap:4px;flex-wrap:wrap;align-items:center"><span class="small">Gộp ${esc(w.id)} vào</span><select id="pMgTo" style="max-width:150px">${o}</select><button class="sm pri" id="pMg">Gộp</button></div>`+
    (w.targets.length>1?`<div class="pad" style="display:flex;flex-direction:column;gap:3px">${w.targets.map((t,i)=>`<div style="display:flex;gap:4px;align-items:center"><span class="small" style="width:70px">Mũi tên ${i+1}</span><select data-mvto="${i}" style="max-width:150px">${o}</select><button class="sm" data-mv="${i}">Chuyển</button></div>`).join('')}</div>`:'')+
    `<div class="pad small muted">Hoặc trên bản vẽ: kéo ô ${esc(w.id)} thả lên ô W khác để gộp; kéo chấm xanh ở đầu mũi tên thả lên ô W khác để chuyển mũi tên đó.</div>`})()}
  <div class="subh">Thông tin cho bảng Weld Map</div>
  <div class="frm">
   <label>Weld No.</label><div class="row2"><input id="fId" value="${esc(w.id)}"><button class="sm" id="pIdApply">Đổi số</button></div>
   <label>Item</label><div class="row2"><input data-k="items" value="${esc(w.items)}" placeholder="vd 1-3 (item A - item B)"${w.itemsAuto?' style="background:#fff4e0;border-color:#e8a33c"':''}><button class="sm" id="pItPick" title="Bấm vào bóng số ITEM trên bản vẽ để nhập Item (A-B)">🎯 Chọn</button></div>
   <label></label><div id="pItSug" class="small" style="line-height:2"></div>
   <label>Loại mối hàn</label><div class="row2"><select data-k="jointType">${opt(JOINT_TYPES,w.jointType,'(chọn)')}</select><b class="mono">${esc(weldTypeCode(w.jointType))}</b></div>
   <label>Số điểm (Point)</label><div class="row2"><input type="number" min="1" step="1" data-k="qty" value="${esc(w.qty)}" style="width:80px"><label class="chk"><input type="checkbox" data-k="qtyVerified" ${w.qtyVerified?'checked':''}> đã xác nhận</label></div>
   ${typeof dotRowHtml==='function'?dotRowHtml(w):''}
   ${bomBlocksHtml(w)}
   <label>Tờ</label><select data-k="sheet">${Array.from({length:n},(_,i)=>`<option value="${i+1}" ${w.sheet===i+1?'selected':''}>${i+1} OF ${n}</option>`).join('')}</select>
   <label>WPS</label><select id="pWps">${opt(wpsOpts,w.wps,'WPS TO BE CONFIRMED')}</select>
   <label>WPS thay thế</label><select id="pWps2" ${w.wps?'':'disabled'}>${opt(wpsOpts.filter(o=>o[0]!==w.wps),w.wps2,'(không)')}</select>
  </div>
  <div class="box ${wc.status==='SUPPORTED'?'okb':wc.status==='NOT SUPPORTED'?'erb':'wrb'}"><b>WPS: ${esc(wpsLabel(w)||'chưa gán')} → ${wcLabel(wc.status)}</b><br>${wc.msgs.map(esc).join('<br>')}</div>
  ${w.wps&&wc.status!=='SUPPORTED'?`<div class="box ${w.wpsOverride?'okb':'erb'}"><label class="chk" style="color:var(--ink)"><input type="checkbox" id="pOv" ${w.wpsOverride?'checked':''}><b>Dùng WPS này</b></label> <span class="small muted">(tick = bạn đã tự kiểm, bước D không báo nữa)</span></div>`:''}
  <div class="subh">NDT (theo ITP đã duyệt, vd 100%, 10%, -)</div>
  <div class="ndt">${NDT.map(k=>`<div><label>${k.toUpperCase()}</label><input data-k="${k}" value="${esc(w[k])}"></div>`).join('')}</div>
  <div class="subh">Chi tiết mối hàn</div>
  <div class="frm">
   <label>Vị trí / mô tả</label><textarea data-k="location">${esc(w.location)}</textarea>
   <label>Tham chiếu</label><input data-k="drawingRef" value="${esc(w.drawingRef)}" placeholder="view / section / detail">
   <label>Quy trình hàn</label><select data-k="process">${opt(PROCESSES,w.process,'(chưa nhập)')}</select>
   <label>Kích thước (mm)</label><div class="row2"><input data-k="size" value="${esc(w.size)}"${w.sizeAuto?' style="background:#fff4e0;border-color:#e8a33c" title="Máy tự suy ra – chưa xác nhận"':''}>${w.sizeAuto?'<button class="sm pri" data-szok="1" title="Xác nhận kích thước máy điền">Xác nhận</button>':''}</div>
   <label>Cơ sở kích thước</label><input data-k="sizeBasis" value="${esc(w.sizeBasis)}">
   <label>Chiều dài hàn</label><div class="row2"><input data-k="length" value="${esc(w.length)}" placeholder="mm, =305*4, CHU VI" title="Nhập số, phép tính (=305*4, 2*(200+150)) hoặc CHU VI (chu vi tấm / tiết diện của Item; CHU VI 14 = của Item 14; CHU VI*2)"${w.lengthAuto?' style="background:#fff4e0;border-color:#e8a33c"':''}><input data-k="lengthBasis" value="${esc(w.lengthBasis)}" placeholder="cơ sở"><button class="sm" id="pLnPick" title="Bấm vào con số kích thước (DIM) trên bản vẽ để nhập chiều dài hàn">🎯</button></div>
   <label></label><div id="pLnSug" class="small" style="line-height:2"></div>
   <label>Nhóm</label><select data-k="groupType">${opt([['Individual','Riêng lẻ'],['Typical group','Typical (TYP)']],w.groupType)}</select>
   <label>Vật liệu A</label><input data-k="matA" value="${esc(w.matA)}" list="matList"${w.matAuto?' style="background:#fff4e0;border-color:#e8a33c" title="Theo cột MATERIAL của BOM – chưa xác nhận"':''}>
   <label>Vật liệu B</label><div class="row2"><input data-k="matB" value="${esc(w.matB)}" list="matList"${w.matAuto?' style="background:#fff4e0;border-color:#e8a33c"':''}>${w.matAuto?'<button class="sm pri" data-matok="1" title="Vật liệu lấy theo BOM – xác nhận">Xác nhận</button>':''}</div>
   <label>Chiều dày (mm)</label><input data-k="thk" value="${esc(w.thk)}" placeholder="vd 7 / 10"${w.thkAuto?' style="background:#fff4e0;border-color:#e8a33c"':''}>
   <label>OD ống (mm)</label><input data-k="pipeOD" value="${esc(w.pipeOD)}" placeholder="chỉ mối hàn ống"${w.thkAuto?' style="background:#fff4e0;border-color:#e8a33c"':''}>
   <label></label><div id="pThkSug" class="small" style="line-height:1.9"></div>
   <label>Ký hiệu AWS</label><select data-s="kind">${opt(Object.entries(SYMBOLS),(w.symbol||{}).kind||'none')}</select>
   <label>Ghi chú</label><textarea data-k="remarks">${esc(w.remarks)}</textarea>
  </div>
  <div class="subh">Kết quả kiểm tra</div>${iss.length?iss.map(i=>`<div class="box ${i.lvl==='ENG'?'erb':'wrb'}">${esc(i.msg)}</div>`).join(''):'<div class="box okb">COMPLETE</div>'}
  <datalist id="matList">${S.materials.map(m=>`<option value="${esc(m.name)}">`).join('')}</datalist><div style="height:10px"></div>`;
  bindProps(w,host);
}
function bindProps(w,host){
  itemSugFill();thkSugFill();
  {const c3=host.querySelector('#pBom3');if(c3)c3.onchange=()=>{pushUndo();w.bomOn3=c3.checked;refreshAll()}}
  host.querySelectorAll('[data-k]').forEach(el=>el.addEventListener('change',()=>{const k=el.dataset.k;let v=el.type==='checkbox'?el.checked:el.value;
    if(k==='sheet')v=+v;if(k==='qty'||/^ptsPer\d*$/.test(k))v=Math.max(1,parseInt(v,10)||1);if(/^qtyUse\d*$/.test(k))v=parseInt(v,10)>0?parseInt(v,10):'';pushUndo();w[k]=v;if(k==='sheet')w.dots=[];if(/^bomItem\d*$/.test(k)&&/@/.test(v))itemTagSheet(w,k,v);if(k==='items'){w.itemsAuto=false;bomDimFill(w)}if(k==='thk'||k==='pipeOD')w.thkAuto=false;if(k==='length'||k==='lengthBasis'){w.lengthAuto=false;w.lenOD=false;w.lenProf=false;const oe=w.lenExpr;w.lenExpr='';if(k==='length'&&oe&&String(w.lengthBasis||'').startsWith(oe))w.lengthBasis=''}if(k==='length')lenEval(w);if(k==='pipeOD')pipeLenFill(w);if(k==='size'||k==='sizeBasis')w.sizeAuto=false;if(k==='matA'||k==='matB')w.matAuto=false;if(k==='jointType'||k==='thk'||k==='pipeOD')sizeFill(w);
    if(k==='sheet'&&w.bubble){w.bubble=null;w.targets=[];toast('Đã đổi tờ: bấm "Đặt lên bản vẽ" để đặt vị trí trên tờ '+v,'warn',5000)}
    refreshAll()}));
  host.querySelectorAll('[data-s]').forEach(el=>el.addEventListener('change',()=>{pushUndo();w.symbol=w.symbol||{};w.symbol[el.dataset.s]=el.value;if(el.value!=='none'&&!S.settings.showSymbols)toast('Bật "Hiện ký hiệu AWS" ở tab Cài đặt ký hiệu để in ký hiệu này.','warn',5000);refreshAll()}));
  $('pIdApply').onclick=()=>applyId(w,$('fId').value);$('fId').onkeydown=e=>{if(e.key==='Enter')applyId(w,$('fId').value)};
  $('pWps').onchange=()=>{pushUndo();w.wps=$('pWps').value;if(!w.wps||w.wps2===w.wps)w.wps2='';w.wpsOverride=false;w.wpsOverrideReason='';const c=wpsCheck(w);if(w.wps&&c.status!=='SUPPORTED')toast(`${wpsLabel(w)}: ${wcLabel(c.status)}`,'warn',5000);refreshAll()};
  $('pWps2').onchange=()=>{pushUndo();w.wps2=$('pWps2').value;w.wpsOverride=false;refreshAll()};
  const ov=$('pOv');if(ov){ov.onchange=()=>{pushUndo();w.wpsOverride=ov.checked;refreshAll()}}
  $('pDup').onclick=()=>duplicateWeld(w);$('pDel').onclick=()=>deleteWeld(w);if($('pMg'))$('pMg').onclick=()=>mergeDialog(getW($('pMgTo').value),[w]);host.querySelectorAll('[data-mv]').forEach(b=>b.onclick=()=>{const i=+b.dataset.mv;moveArrowDialog(w,i,getW(host.querySelector('[data-mvto="'+i+'"]').value))});
  $('pLeader').onclick=async()=>{if(!pdfDoc)return toast('Mở bản vẽ trước','warn');if(w.sheet!==curSheet)await gotoSheet(w.sheet);setMode('leader')};
  $('pPlace').onclick=async()=>{if(!pdfDoc)return toast('Mở bản vẽ trước','warn');if(w.sheet!==curSheet)await gotoSheet(w.sheet);setMode('place')};
  $('pGo').onclick=()=>selectWeld(w.uid,true);
}
async function applyId(w,v){v=String(v||'').trim();if(!v)return toast('Số mối hàn không được để trống','err');if(v===w.id)return;
  const o=S.welds.find(x=>x!==w&&x.id.toLowerCase()===v.toLowerCase());if(o){const ok=await confirmBox('Đổi số mối hàn',`<p><b>${esc(o.id)}</b> đã có (tờ ${o.sheet}${o.items?', Item '+esc(o.items):''}).</p><p>Đổi chéo số: <b>${esc(w.id)} → ${esc(o.id)}</b> và <b>${esc(o.id)} → ${esc(w.id)}</b>?</p>${o.sheet!==w.sheet?`<p class="small" style="color:var(--err)">Hai mối hàn ở khác tờ (tờ ${w.sheet} và tờ ${o.sheet}). Khi thêm / xóa mối hàn sau này, số sẽ được đánh lại theo thứ tự tờ.</p>`:''}<p class="small muted">Có thể hoàn tác (Ctrl+Z).</p>`,'Đổi chéo');if(!ok){if($('fId'))$('fId').value=w.id;return}pushUndo();const a=w.id;w.id=o.id;o.id=a;refreshAll();return toast(`Đã đổi chéo: ${o.id} ↔ ${w.id}`,'ok')}
  pushUndo();const old=w.id;w.id=v;refreshAll();toast(`Đã đổi ${old} → ${v}`,'ok')}
function duplicateWeld(w){pushUndo();const c=clone(w);c.uid=uid();c.id=nextId();c.origin='USER';c.qtyVerified=false;c.dots=[];
  if(c.bubble){c.bubble={x:c.bubble.x+18,y:c.bubble.y-18};c.targets=c.targets.map(t=>({x:t.x+18,y:t.y-18}))}
  c.remarks=(c.remarks?c.remarks+' ':'')+'[Nhân bản từ '+w.id+' - kiểm tra lại vị trí]';S.welds.push(c);selUid=c.uid;refreshAll();toast(`${c.id} nhân bản từ ${w.id}. Kéo tới đúng vị trí.`,'ok')}
async function deleteWeld(w){if(!await confirmBox('Xóa mối hàn',`Xóa <b>${esc(w.id)}</b> (${esc(w.items||w.location||'')})? Các số khác không bị đánh lại. Có thể hoàn tác.`,'Xóa',true))return;
  pushUndo();S.welds=S.welds.filter(x=>x!==w);selUid=null;refreshAll();toast('Đã xóa '+w.id)}
function selectWeld(u,jump){selUid=u;cTab='sel';const w=getW(u);if(curSec!=='sC')showSec('sC');
  if(w&&jump&&pdfDoc&&w.sheet!==curSheet)gotoSheet(w.sheet).then(()=>scrollToW(w));else if(w&&jump)scrollToW(w);drawOverlay();renderC()}
function scrollToW(w){if(!w||!w.bubble||!vp1)return;const v=$('viewer'),p=toView(w.bubble.x,w.bubble.y),host=$('pageHost');
  const hx=host.offsetLeft+p.x*zoom,hy=host.offsetTop+p.y*zoom;if(hx<v.scrollLeft+40||hx>v.scrollLeft+v.clientWidth-40||hy<v.scrollTop+40||hy>v.scrollTop+v.clientHeight-40){v.scrollLeft=hx-v.clientWidth/2;v.scrollTop=hy-v.clientHeight/2}}
let LF={sheet:'',wps:'',stat:'',text:''};
function listFiltered(){const ft=norm(LF.text);return sortWelds(S.welds.filter(w=>{
  if(LF.sheet&&w.sheet!==+LF.sheet)return false;if(LF.wps){if(LF.wps==='__none'?w.wps:!wpsAll(w).includes(LF.wps))return false}
  if(LF.stat){if(LF.stat==='UNPLACED'?!!w.bubble:weldStatus(w)!==LF.stat)return false}
  if(ft&&!norm([w.id,w.items,w.location,w.remarks,w.drawingRef,w.wps].join(' ')).includes(ft))return false;return true}))}
function renderList(host){
  const list=listFiltered();
  host.innerHTML=`<div class="bar" style="padding:8px 8px 0"><select id="lfS">${opt(Array.from({length:nPages()},(_,i)=>[i+1,'Tờ '+(i+1)]),LF.sheet,'Tất cả tờ')}</select>
   <select id="lfW">${opt([['__none','WPS TO BE CONFIRMED']].concat(S.wpsDb.map(d=>[d.no,wpsShort(d.no)])),LF.wps,'Tất cả WPS')}</select>
   <select id="lfT">${opt([['COMPLETE','COMPLETE'],['WARNING','WARNING'],['UNPLACED','Chưa đặt vị trí']],LF.stat,'Tất cả trạng thái')}</select>
   <input id="lfX" placeholder="Tìm…" value="${esc(LF.text)}" style="width:110px"></div>
  <div class="bar" style="padding:0 8px"><span class="small muted">${list.length} / ${S.welds.length} mối hàn</span><span class="grow"></span><button class="sm" id="lMerge" title="Tìm các ô W cùng tờ, cùng loại hàn / WPS / kích thước / NDT có thể gộp thành 1 ô">Đề xuất gộp ô W</button><button class="sm" id="lRenum">Đánh số lại</button><button class="sm" id="lBulk">Nhập NDT hàng loạt</button><button class="sm" id="lItems" title="Gợi ý Item cho các ô W đang trống Item từ bóng số ITEM gần mũi tên">Gợi ý Item (W trống)</button><button class="sm" id="lLens" title="Gợi ý chiều dài hàn cho các ô W đang trống từ số DIM gần mũi tên">Gợi ý chiều dài (W trống)</button><button class="sm" id="lThk" title="Điền chiều dày / OD ống theo BOM của Item A, Item B">Chiều dày / OD theo BOM</button></div>
  <table class="clk mini" id="lTbl"><thead><tr><th>Weld No.</th><th>Tờ</th><th>Item</th><th>Type</th><th>WPS</th><th class="r">Point</th><th>Trạng thái</th></tr></thead><tbody>${list.map(w=>{const st=weldStatus(w);return `<tr data-uid="${w.uid}" class="${w.uid===selUid?'sel':''}"><td class="wid">${esc(w.id)}</td><td>${w.sheet}</td><td>${esc(w.items)}</td><td>${esc(weldTypeCode(w.jointType))}</td><td>${w.wps?esc(wpsLabel(w).replace(/^AL-5627-WPS-/,'')):'<span class="stc ENG">TBC</span>'}</td><td class="r">${esc(w.qty)}</td><td>${w.bubble?'':'<span class="chip s-PENDING">CHƯA ĐẶT</span> '}<span class="chip s-${st}">${stLabel(st)}</span></td></tr>`}).join('')}</tbody></table>`;
  $('lfS').onchange=e=>{LF.sheet=e.target.value;renderC()};$('lfW').onchange=e=>{LF.wps=e.target.value;renderC()};$('lfT').onchange=e=>{LF.stat=e.target.value;renderC()};
  $('lfX').oninput=e=>{LF.text=e.target.value;clearTimeout(renderList.t);renderList.t=setTimeout(()=>{renderC();const x=$('lfX');x.focus();x.setSelectionRange(x.value.length,x.value.length)},250)};
  $('lTbl').onclick=e=>{const tr=e.target.closest('tr[data-uid]');if(tr){selectWeld(tr.dataset.uid,true);cTab='list';renderC()}};
  $('lRenum').onclick=renumber;$('lMerge').onclick=mergeSuggest;$('lBulk').onclick=()=>bulkNdt(list);$('lItems').onclick=itemSuggestBulk;$('lLens').onclick=lenSuggestBulk;$('lThk').onclick=thkFillBulk;
}
async function bulkNdt(rows){
  if(!rows.length)return toast('Không có mối hàn nào trong bộ lọc','warn');
  const v=await ask('Nhập NDT hàng loạt',`<div class="small">Áp dụng cho <b>${rows.length}</b> mối hàn đang lọc. Ô để trống = giữ nguyên. Chỉ nhập theo ITP đã duyệt.</div><div class="ndt" style="padding:8px 0">${NDT.map(k=>`<div><label>${k.toUpperCase()}</label><select data-b="${k}"><option value="">(giữ nguyên)</option>${NDT_QUICK.map(v=>`<option>${v}</option>`).join('')}</select></div>`).join('')}</div>`,
    [{label:'Áp dụng',cls:'pri',value:b=>{const o={};b.querySelectorAll('[data-b]').forEach(el=>{if(el.value.trim())o[el.dataset.b]=el.value.trim()});return o}},{label:'Huỷ',value:null}]);
  if(v&&Object.keys(v).length){pushUndo();rows.forEach(w=>Object.assign(w,v));refreshAll();toast(`Đã cập nhật NDT cho ${rows.length} mối hàn`,'ok')}
}
async function renumber(){
  if(!S.welds.length)return;
  if(!await confirmBox('Đánh số lại',`Đánh lại số ${S.welds.length} mối hàn thành ${fmtId(1)}, ${fmtId(2)}… theo thứ tự tờ, rồi từ trên xuống, trái sang phải. Tham chiếu số cũ trong ghi chú không tự đổi. Có thể hoàn tác.`,'Đánh số lại'))return;
  pushUndo();S.welds.slice().sort((a,b)=>a.sheet-b.sheet||((b.bubble?b.bubble.y:0)-(a.bubble?a.bubble.y:0))||((a.bubble?a.bubble.x:0)-(b.bubble?b.bubble.x:0))).forEach((w,i)=>w.id=fmtId(i+1));refreshAll();toast('Đã đánh số lại','ok')}
function renderSettings(host){
  const s=S.settings;
  host.innerHTML=`<div class="subh">Ký hiệu mối hàn</div>
  <div class="frm"><label>Tiền tố số</label><input data-s2="prefix" value="${esc(s.prefix)}"><label>Số chữ số</label><input type="number" min="1" max="5" data-s2="pad" value="${esc(s.pad)}">
  <label>Cỡ ký hiệu</label><input type="number" min="0.5" max="3" step="0.1" data-s2="scale" value="${esc(s.scale)}"><label>Màu</label><input type="color" data-s2="color" value="${esc(s.color)}" style="width:60px">
  <label>Kích thước mặc định</label><input data-s2="defaultSize" value="${esc(s.defaultSize)}">
  <label></label><label class="chk"><input type="checkbox" data-s2="showPts" ${s.showPts?'checked':''}> In "(nPoint)" dưới ô</label>
  <label></label><label class="chk"><input type="checkbox" data-s2="showSymbols" ${s.showSymbols?'checked':''}> Hiện ký hiệu AWS cạnh ô (tùy chọn)</label></div>
  <div class="pad"><svg viewBox="0 0 150 60" width="240" style="background:#fff;border:1px solid var(--line)"><line x1="20" y1="48" x2="61" y2="27" stroke="#000" stroke-width=".8"/><polygon points="14,51 20.3,45.6 22,49" fill="#000"/><rect x="62" y="20" width="22" height="12" fill="#fff" stroke="#000" stroke-width=".9"/><text x="73" y="28.8" font-size="7.5" font-weight="700" text-anchor="middle" font-family="Helvetica,Arial">W1</text><text x="73" y="39" font-size="5.8" text-anchor="middle" font-family="Helvetica,Arial">(4Point)</text></svg><div class="small muted">Mẫu: ô vuông có số, dưới ghi số điểm, mũi tên tô đặc chỉ vào vị trí hàn.</div></div>
  <div class="subh">Khung tên và bảng trên bản vẽ</div>
  <div class="pad" style="display:flex;gap:4px;flex-wrap:wrap"><button class="sm" id="tbAll" hidden></button><button class="sm" id="tbNone" hidden></button><button class="sm" id="tbReset">Đưa bảng WM về vị trí mặc định</button></div>
  <div class="pad small muted">Bảng Weld Map trên tờ: chọn ở bước A (cột "Bảng WM trên tờ") hoặc ô tích "bảng WM trên tờ" trên thanh công cụ. Kéo bảng để đặt vào chỗ trống.</div>
  ${tblSizePanel()}`;
  host.querySelectorAll('[data-s2]').forEach(el=>el.onchange=()=>{pushUndo();let v=el.type==='checkbox'?el.checked:el.value;if(['pad','scale'].includes(el.dataset.s2))v=+v||1;S.settings[el.dataset.s2]=v;refreshAll()});
  $('tbAll').onclick=()=>{pushUndo();for(let i=1;i<=nPages();i++)S.titleBlocks[i]={...(S.titleBlocks[i]||DEFAULT_TB[i]||{x:60,y:200}),show:true};refreshAll()};
  $('tbNone').onclick=()=>{pushUndo();for(const k in S.titleBlocks)S.titleBlocks[k].show=false;refreshAll()};
  bindTblSize(host);
  $('tbReset').onclick=()=>{pushUndo();for(let i=1;i<=nPages();i++){if(S.titleBlocks[i])Object.assign(S.titleBlocks[i],DEFAULT_TB[i]||{});if(S.tables[i]&&DEFAULT_TBL[i]){S.tables[i].x=DEFAULT_TBL[i].x;S.tables[i].y=DEFAULT_TBL[i].y}}refreshAll()};
}

/* ---------------- on-sheet Weld Map table size ---------------- */
function tblInfoTxt(){const t=S.tables[curSheet];if(!t)return '';const z=tableSize(curSheet),G=tblG(t);return `Tờ ${curSheet}: bảng ${Math.round(z.w)} × ${Math.round(z.h)} pt (${(z.w*25.4/72).toFixed(0)} × ${(z.h*25.4/72).toFixed(0)} mm) · chữ ${G.fs.toFixed(1)} pt · dòng ${G.rh.toFixed(1)} pt`+(tableOutside(curSheet)?' · VƯỢT KHỔ GIẤY':'')}
function tblSizePanel(){
  const t=S.tables[curSheet];
  if(!t||!t.show)return `<div class="subh">Kích thước bảng Weld Map (tờ ${curSheet})</div><div class="pad small muted">Tờ ${curSheet} chưa in bảng Weld Map. Tích "bảng WM trên tờ" trên thanh công cụ để bật, rồi chỉnh kích thước ở đây.</div>`;
  const G=tblG(t),cols=tblCols(t);
  return `<div class="subh">Kích thước bảng Weld Map (tờ ${curSheet})</div>
  <div class="frm"><label>Tỷ lệ bảng (%)</label><div class="row2"><input type="range" min="30" max="400" step="5" data-ts="kr" value="${Math.round(G.k*100)}" style="flex:1"><input type="number" min="30" max="400" step="5" data-ts="k" value="${Math.round(G.k*100)}" style="width:64px"></div>
  <label>Cỡ chữ (pt)</label><input type="number" min="3" max="14" step="0.1" data-ts="fs" value="${G.fs0}" style="width:80px">
  <label>Chiều cao dòng (pt)</label><input type="number" min="4" max="40" step="0.1" data-ts="rh" value="${G.rh0}" style="width:80px"></div>
  <div class="pad small" style="margin-top:4px"><b>Độ rộng cột (pt, ở tỷ lệ 100%)</b></div>
  <div class="pad" style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px">${WM_COLS.map((c,i)=>`<label class="small" style="display:flex;flex-direction:column">${esc(c[0].replace('\n',' '))}<input type="number" min="6" max="400" step="1" data-tc="${i}" value="${cols[i]}"></label>`).join('')}</div>
  <div class="pad small muted" id="tblInfo">${esc(tblInfoTxt())}</div>
  <div class="pad" style="display:flex;gap:4px;flex-wrap:wrap"><button class="sm" id="tsAll">Áp dụng cỡ này cho mọi tờ</button><button class="sm" id="tsReset">Cỡ mặc định</button><button class="sm" id="tsCtr" title="Không thấy bảng trên tờ? Đưa bảng vào giữa tờ">📍 Đưa bảng vào giữa tờ</button><button class="sm pri" id="tsXl" title="Sửa ô, độ rộng cột, tự giãn cột (nhấp đúp vào bảng trên bản vẽ cũng mở)">📊 Sửa bảng như Excel</button></div>
  <div class="pad small muted">Có thể kéo ô vuông xanh ở góc dưới phải của bảng trên bản vẽ để phóng to / thu nhỏ. Kích thước này dùng cho màn hình và PDF xuất ra.</div>`;
}
function bindTblSize(host){
  const t=S.tables[curSheet];if(!t||!t.show)return;
  host.querySelectorAll('[data-ts]').forEach(el=>{const f=el.dataset.ts;
    if(f==='kr')el.oninput=()=>{const n=host.querySelector('[data-ts="k"]');n.value=el.value;t.k=+el.value/100;drawOverlay();$('tblInfo').textContent=tblInfoTxt()};
    el.onchange=()=>{pushUndo();let v=+el.value;
      if(f==='k'||f==='kr'){v=Math.min(400,Math.max(30,v||100));t.k=v/100}
      else if(f==='fs'){v=Math.min(14,Math.max(3,v||TBL_FS));t.fs=v;if((+t.rh||TBL_RH)<v*1.25){t.rh=+(v*1.65).toFixed(1);toast('Chiều cao dòng tăng lên '+t.rh+' pt cho vừa cỡ chữ','warn')}}
      else if(f==='rh'){const mn=(+t.fs||TBL_FS)*1.25;if(!(v>=mn)){v=+mn.toFixed(1);toast('Chiều cao dòng tối thiểu '+v+' pt với cỡ chữ hiện tại','warn')}t.rh=v}
      refreshAll();if(tableOutside(curSheet))toast('Bảng vượt ra ngoài khổ giấy tờ '+curSheet+'.','warn')}});
  host.querySelectorAll('[data-tc]').forEach(el=>el.onchange=()=>{pushUndo();const i=+el.dataset.tc,v=Math.min(400,Math.max(6,+el.value||WM_COLS[i][1]));t.cols=tblCols(t);t.cols[i]=v;refreshAll()});
  $('tsAll').onclick=()=>{pushUndo();for(const k in S.tables){if(+k===curSheet)continue;const o=S.tables[k];o.k=t.k;o.fs=t.fs;o.rh=t.rh;o.cols=t.cols?t.cols.slice():undefined}refreshAll();toast('Đã áp dụng cỡ bảng cho mọi tờ','ok')};
  $('tsReset').onclick=()=>{pushUndo();delete t.k;delete t.fs;delete t.rh;delete t.cols;refreshAll()};$('tsXl').onclick=()=>tblExcelEdit(curSheet);$('tsCtr').onclick=()=>tblCenter(curSheet);
}

/* ---------------- D. QC ---------------- */
let DF={stat:'',text:''};
function renderD(){
  const v=validate(),per={COMPLETE:0,WARNING:0,ENG:0};S.welds.forEach(w=>per[weldStatus(w)]++);
  $('dStats').innerHTML=`Tổng thể: <span class="chip s-${v.overall}" id="valOverall">${v.overall}</span> &nbsp;<span class="small muted">${per.COMPLETE} COMPLETE · ${per.WARNING} WARNING</span>`;
  $('dChecks').querySelector('tbody').innerHTML=v.res.map(r=>`<tr><td>${r.k}</td><td>${esc(r.t)}</td><td><span class="chip s-${r.lvl}">${stLabel(r.lvl)}</span></td><td class="msg mono">${r.hits.length?esc(r.hits.join(', ')):'-'}</td></tr>`).join('');
  const ft=norm(DF.text);
  const list=sortWelds(S.welds).filter(w=>(!DF.stat||weldStatus(w)===DF.stat)&&(!ft||norm(w.id+' '+w.items+' '+w.location).includes(ft)));
  renderBomCheck();
  $('dTbl').querySelector('tbody').innerHTML=list.map(w=>{const st=weldStatus(w);return `<tr data-uid="${w.uid}"><td class="wid">${esc(w.id)}</td><td>${w.sheet}</td><td>${esc(w.items)}</td><td><span class="chip s-${st}">${stLabel(st)}</span></td><td class="msg">${esc(weldIssues(w).map(i=>i.msg).join(' · ')||'-')}</td></tr>`}).join('');
}

function bomSummary(){
  return (S.bom||[]).map(b=>{const item=String(b.item).trim(),refs=bomRefs(item,null,b),own=bomOwnRefs(item,b);const ws=sortWelds([...new Set(refs.concat(own).map(r=>r.w))]);
    const groups={};refs.forEach(r=>{const per=bomSlotPer(r.w,r.s);(groups[per]=groups[per]||[]).push(r)});
    const lines=Object.keys(groups).map(per=>{const g=groups[per],gw=sortWelds(g.map(r=>r.w)),sum=g.reduce((a,r)=>a+(+r.w.qty||0),0),exp=(+b.qty||0)*per;return {per:+per,ws:gw,sum,exp,ok:!b.nonWelded&&g.every(r=>bomCheck(r.w,r.s).status==='OK')}});
    own.forEach(r=>{const c=bomCheck(r.w,r.s),pt=bomGroup(r.w,r.s),lk=`<a href="#" data-goto="${r.w.uid}" class="mono">${esc(r.w.id)}</a>`;
      if(pt){lines.push({own:true,html:`${lk}(${esc(r.w.qty)}) <span class="muted">${esc(r.w.items)}: ${pt.P.map(p=>(p.s===r.s?'<b>':'')+esc(bomPartTxt(p,true))+(p.s===r.s?'</b>':'')).join(' + ')} = ${pt.sum}</span>`,sum:pt.q,exp:pt.sum,ok:c.status==='OK'})}
      else lines.push({own:true,html:`${lk}(${esc(r.w.qty)}) <span class="muted">${c.tot?`${c.use!=null?'dùng '+c.use+'/'+c.bq:'QTY '+c.bq}: tổng ${c.per} point`:`dùng ${c.use}/${c.bq} × ${c.per}/ct`}</span>`,sum:c.q,exp:c.exp,ok:c.status==='OK'})});
    return {b,item,lines,status:b.nonWelded?(ws.length?'BAD':'NW'):!ws.length?'NONE':lines.every(l=>l.ok)?'OK':'BAD'}});
}
function renderBomCheck(){
  const tb=$('dBom').querySelector('tbody'),rows=bomSummary();
  const lbl={OK:'<span class="chip s-COMPLETE">KHỚP</span>',BAD:'<span class="chip s-WARNING">LỆCH</span>',NONE:'<span class="small muted">không có mối hàn đối chiếu</span>',NW:'<span class="small muted">không hàn (bulông)</span>'};
  tb.innerHTML=rows.map(r=>{const L=r.lines.length?r.lines:[null];return L.map((l,i)=>`<tr>${i?'<td></td><td></td><td></td>':`<td><b>${esc(r.item)}</b></td><td>${esc(r.b.desc)}</td><td class="r">${esc(r.b.qty)}</td>`}<td>${l?(l.own?l.html:l.ws.map(w=>`<a href="#" data-goto="${w.uid}" class="mono">${esc(w.id)}</a>(${esc(w.qty)})`).join(' + ')+' <span class="muted">× '+l.per+'/ct</span>'):'-'}</td><td class="r">${l?l.sum:''}</td><td class="r">${l?l.exp:''}</td><td>${l?(l.ok?lbl.OK:lbl.BAD):lbl[r.status]}</td></tr>`).join('')}).join('')
   +(()=>{const na=S.welds.filter(w=>bomCheck(w).status==='NA');return na.length?`<tr><td colspan="7" class="msg">Không đối chiếu được: ${na.map(w=>`<a href="#" data-goto="${w.uid}" class="mono">${esc(w.id)}</a>`).join(', ')} (Item không có trong BOM).</td></tr>`:''})();
  tb.querySelectorAll('[data-goto]').forEach(a=>a.onclick=e=>{e.preventDefault();selectWeld(a.dataset.goto,true)});
}

/* ---------------- E. Weld Map table ---------------- */
let eSheet='';
function renderE(){
  $('eSheet').innerHTML=opt(Array.from({length:nPages()},(_,i)=>[i+1,'Tờ '+(i+1)+' / '+nPages()]),eSheet,'Tất cả');
  const rows=wmRows(eSheet?'sheet':'all',eSheet);const ws=rows.map(r=>r.w);
  $('eStats').textContent=`${wCount(ws)} mối hàn · ${totPts(ws)} ${posOn()?'POS':'điểm'}`;
  $('eHost').innerHTML=`<table class="wm" id="eTbl"><thead><tr><th rowspan="2">Item</th><th rowspan="2">Weld<br>No.</th><th rowspan="2">Weld<br>Type</th><th rowspan="2">WPS</th><th colspan="5">NDT</th><th rowspan="2">Sheet No</th><th rowspan="2">Remark</th></tr><tr><th>VT</th><th>MT</th><th>PT</th><th>RT</th><th>UT</th></tr></thead>
  <tbody>${rows.map(r=>`<tr data-uid="${r.w.uid}" class="${r.w.uid===selUid?'sel':''}">${r.cells.map((c,i)=>`<td class="${i===0||i===3?'l':''} ${(i===3&&/TBC/.test(c))||(i===2&&c==='TBC')?'tbc':''}">${i===1?'<b>'+esc(c)+'</b>':esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  ${rows.length?'':'<div class="empty">Chưa có mối hàn. Đánh dấu ở bước C.</div>'}`;
  const card=(t,m)=>`<div class="card"><h4>${t}</h4><table class="mini">${m.map(r=>`<tr><td>${esc(r[0])}</td><td class="r">${r[1].n} W</td><td class="r">${r[1].p} pt</td></tr>`).join('')}</table></div>`;
  const cb=fn=>{const m=new Map();ws.forEach(w=>{const k=fn(w),o=m.get(k)||{n:0,p:0};o.n++;o.p+=(+w.qty||0);m.set(k,o)});return [...m.entries()].sort((a,b)=>String(a[0]).localeCompare(String(b[0]),undefined,{numeric:true}))};
  $('eCards').innerHTML=`<div class="card"><h4>Tổng</h4><div class="big">${wCount(ws)}</div><div class="small muted">weld No.</div><div class="big" style="font-size:18px">${totPts(ws)}</div><div class="small muted">${posOn()?'POS':'points'}</div></div>`+card('Theo Weld Type',cb(w=>weldTypeCode(w.jointType)))+card('Theo WPS',cb(w=>wpsLabel(w)?wpsShort(wpsLabel(w)):'WPS TBC'))+card('Theo tờ',cb(w=>'Sheet '+w.sheet+' OF '+nPages()));
}

/* ---------------- F. export page ---------------- */
let fPages=null;
function renderF(){
  {const n=Object.keys(S.cad||{}).length,ed=Object.values(S.cad||{}).filter(c=>c.edited).length;const el=$('fCadInfo');if(el)el.textContent=n?`${n} tờ đã có bản CAD, ${ed} tờ đã sửa`:'chưa tờ nào chuyển CAD';}
  const n=pageCount?nPages():0;if(!fPages||fPages.length!==n)fPages=Array.from({length:n},()=>true);
  $('fPages').innerHTML=n?fPages.map((c,i)=>`<label class="chk" style="color:var(--ink);margin-right:10px"><input type="checkbox" data-pg="${i+1}" ${c&&!isDelSheet(i+1)?'checked':''} ${isDelSheet(i+1)?'disabled':''}> Tờ ${i+1}${isDelSheet(i+1)?' (đã xóa khung)':''}</label>`).join(''):'<span class="small muted">Mở bản vẽ ở bước A để xuất PDF. Excel, CSV, JSON vẫn xuất được.</span>';
  const v=validate(),per={COMPLETE:0,WARNING:0,ENG:0};S.welds.forEach(w=>per[weldStatus(w)]++);
  $('fState').innerHTML=`<span class="chip s-${v.overall}">${v.overall==='ENG'?'ENGINEERING CONFIRMATION REQUIRED':v.overall}</span>`;
  $('fVal').innerHTML=`<div>${per.COMPLETE} COMPLETE · ${per.WARNING} WARNING</div>
   <table class="mini" style="margin-top:6px">${v.res.filter(r=>r.lvl!=='COMPLETE').map(r=>`<tr><td>${esc(r.t)}</td><td><span class="chip s-${r.lvl}">${stLabel(r.lvl)}</span></td><td class="msg mono">${esc(r.hits.join(', '))}</td></tr>`).join('')||'<tr><td>Không có lỗi.</td></tr>'}</table><p class="muted">Kiểm tra chỉ báo lỗi, không sửa dữ liệu. Vẫn xuất được khi còn lỗi.</p>`;
  $('fStat').innerHTML=`<div>${wCount(S.welds)} weld No. · ${totPts(S.welds)} ${posOn()?'POS':'points'}</div>`+Array.from({length:nPages()},(_,i)=>{const ws=S.welds.filter(w=>w.sheet===i+1);return `<div>Tờ ${i+1}: ${ws.length} W / ${totPts(ws)} điểm</div>`}).join('')+`<div class="muted" style="margin-top:6px">Bản vẽ: ${esc(S.drawing.no)} Rev.${esc(S.drawing.rev)} · WM: ${esc(S.weldMap.no)} Rev.${esc(S.weldMap.rev)}</div>`;
}
