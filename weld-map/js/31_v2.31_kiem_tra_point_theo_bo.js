/* ===== v2.31: kiểm tra point theo BOM nhanh hơn =====
   1. Đếm 1 phía: mối hàn có >=2 phía (Item "A-B", "(..)-(..)") chỉ đếm point ở 1 phía = phía chi tiết gắn vào.
      Tự động: phía có nhiều item cần hàn hơn; bằng nhau thì phía có tổng QTY BOM lớn hơn; bằng nữa thì phía đầu.
      w.cntSide: '' = tự động, '0','1',... = phía A, B, ...; 'all' = đếm mọi phía (cách cũ trước v2.31).
      Phía còn lại = phía nhận: chỉ kiểm tra item có trong BOM, không đếm point.
   2. Mặc định 1 point / chi tiết × QTY BOM (như trước). Khung mối hàn hiện 1 dòng tổng; bảng từng item thu gọn, tự mở khi LỆCH.
   3. Ngoại lệ ghi ngay trong ô Item: "30*2" (hoặc 30×2) = Item 30 mỗi chi tiết 2 point; "18 to 25*2" áp cho cả dải.
      Ghi trong ô Item thắng ô Point / 1 chi tiết. Bảng Weld Map / PDF / Excel không in phần "*n".
   4. Bước D: bảng "Phủ BOM": mỗi Item cần hàn phải có trong ít nhất 1 mối hàn (phía đếm hoặc phía nhận);
      tổng QTY dùng (chỉ các ô QTY dùng đã nhập) vượt QTY BOM -> ghi chú. Hạng mục kiểm tra 13. */
const SIDE_L='ABCDEFGHIJ';
/* bộ nhớ tạm trong 1 lượt vẽ đồng bộ (xóa ở microtask kế tiếp) – tránh tính lại hàng nghìn lần */
let _tk=null;function tick(){if(!_tk){_tk={sides:new Map(),recv:new WeakMap(),bom:null};Promise.resolve().then(()=>{_tk=null})}return _tk}
function bomSigT(){const t=tick();if(t.bom==null||t.bomA!==S.bom||t.bomN!==(S.bom||[]).length){t.bomA=S.bom;t.bomN=(S.bom||[]).length;t.bomIx=null;t.bom=(S.bom||[]).length+'|'+(S.bom||[]).map(b=>b.item+':'+b.qty+(b.nonWelded?'n':'')).join(',')}return t.bom}
/* v2.55: dự án lớn (vài trăm mối hàn, như bản vẽ dựng từ STEP): tra dòng BOM theo số item, không quét cả bảng mỗi lần */
function bomIx(){bomSigT();const t=tick();if(!t.bomIx){t.bomIx=new Map();(S.bom||[]).forEach(b=>{const k=String(b.item).trim(),a=t.bomIx.get(k);a?a.push(b):t.bomIx.set(k,[b])})}return t.bomIx}
bomRow=(o=>function(item,sheet){const k=String(item==null?'':item).trim();if(!/^[\w]+$/.test(k))return o(item,sheet);const c=bomIx().get(k)||[];if(sheet==null)return c[0];return c.find(b=>b.sheets&&bomInScope(b,sheet))||c.find(b=>!b.sheets)})(bomRow);
/* mối hàn nào nhắc tới item nào: lập một lần mỗi lượt vẽ, để bomRefs / bomOwnRefs chỉ duyệt đúng các mối đó */
const refKey=x=>String(x==null?'':x).trim().split(/[@.]/)[0];
function refIx(){const t=tick();if(!t.ref||t.refA!==S.welds||t.refN!==S.welds.length){t.refA=S.welds;t.refN=S.welds.length;const m=new Map();S.welds.forEach((o,i)=>{const seen=new Set();bomSlots(o).forEach(s=>{const x=bomSlotItem(o,s);if(!x||x==='-')return;const k=refKey(x);if(seen.has(k))return;seen.add(k);const a=m.get(k);a?a.push(o):m.set(k,[o])})});t.ref=m}return t.ref}
function withRefs(o,args,item,row){const all=S.welds,L=refIx().get(refKey(row?row.item:item))||[];if(L.length===all.length)return o.apply(null,args);S.welds=L;try{return o.apply(null,args)}finally{S.welds=all}}
bomRefs=(o=>function(item,per,row){return withRefs(o,arguments,item,row)})(bomRefs);
bomOwnRefs=(o=>function(item,row){return withRefs(o,arguments,item,row)})(bomOwnRefs);
window.addEventListener('load',()=>{refreshAll=(o=>function(){_tk=null;return o.apply(this,arguments)})(refreshAll)});
itemSides=(o=>function(w){const k=String(w&&w.items||''),t=tick();let v=t.sides.get(k);if(!v){v=o(w);t.sides.set(k,v)}return v})(itemSides);
function itemStrip(t){return String(t==null?'':t).replace(/\s*[*×]\s*\d+/g,'')}
itemsX=(o=>function(t){return o(itemStrip(t))})(itemsX);
itemDisp=(o=>function(t){return o(itemStrip(t))})(itemDisp);
itemPair=(o=>function(t){return o(itemStrip(t))})(itemPair);
const _ipmMemo=new Map();
/* "18 to 25*2; 30*3" -> Map{18:2,...,25:2,30:3} */
function itemPerMap(w){const t=String(w&&w.items||'');if(!/[*×]/.test(t))return new Map();if(_ipmMemo.has(t))return _ipmMemo.get(t);
  const m=new Map(),RE=/([\w.@\/]+(?:\s*(?:\bTO\b|~|÷|\.\.)\s*[\w.@\/]+)?)\s*[*×]\s*(\d+)/gi;let x;
  while((x=RE.exec(t))){const n=+x[2];if(!(n>0))continue;itemsX(x[1]).split(/\s*[-;,()]+\s*/).map(s=>s.trim()).filter(Boolean).forEach(i=>m.set(i,n))}
  if(_ipmMemo.size>500)_ipmMemo.clear();_ipmMemo.set(t,m);return m}
function slotInlinePer(w,s){const m=itemPerMap(w);if(!m.size)return null;const it=bomSlotItemRaw(w,s);return it&&m.has(it)?m.get(it):null}
bomSlotPer=(o=>function(w,s){const n=slotInlinePer(w,s);return n!=null?n:o(w,s)})(bomSlotPer);
bomSlotTot=(o=>function(w,s){if(slotInlinePer(w,s)!=null)return false;return o(w,s)})(bomSlotTot);

/* ---- phía đếm ---- */
function cntSideInfo(w){const sd=itemSides(w);return sd.map(x=>{let n=0,q=0;x.items.forEach(it=>{const b=bomRow(it,w.sheet);if(b&&!b.nonWelded){n++;q+=+b.qty||0}});return {items:x.items,n,q}})}
function cntAuto(w){const I=cntSideInfo(w);if(I.length<2)return -1;let best=-1;I.forEach((x,i)=>{if(!x.n)return;if(best<0||x.n>I[best].n||(x.n===I[best].n&&x.q>I[best].q))best=i});return best}
const _cntMemo=new WeakMap();
function cntIdx(w){const sig=String(w.items||'')+'|'+w.cntSide+'|'+w.sheet+'|'+bomSigT();const m=_cntMemo.get(w);if(m&&m.sig===sig)return m.v;const v=cntIdx0(w);_cntMemo.set(w,{sig,v});return v}
function cntIdx0(w){if(w.cntSide==='all')return -1;const n=itemSides(w).length;if(n<2)return -1;const v=w.cntSide;if(v!==''&&v!=null&&/^\d+$/.test(String(v))&&+v<n)return +v;return cntAuto(w)}
function slotSide(w,s){const it=bomSlotItemRaw(w,s);if(!it||it==='-')return -1;return itemSides(w).findIndex(x=>x.items.includes(it))}
function bomRecv(w,s){const t=tick();let m=t.recv.get(w);if(!m){m=new Map();t.recv.set(w,m)}const key=s+'|'+w.items+'|'+w.cntSide+'|'+w.sheet+'|'+(s===1?w.bomItem:w['bomItem'+s]);if(m.has(key))return m.get(key);const v=bomRecv0(w,s);m.set(key,v);return v}
function bomRecv0(w,s){const c=cntIdx(w);if(c<0)return false;const k=slotSide(w,s);return k>=0&&k!==c}
bomSlotItem=(o=>function(w,s){if(bomRecv(w,s))return '';return o(w,s)})(bomSlotItem);
bomCheck=(o=>function(w,slot){slot=slot||1;if(bomRecv(w,slot)){const it=bomSlotItemRaw(w,slot);
  return {status:'SKIP',item:it,slot,recv:true,msg:`Item ${it}: phía nhận (phía ${SIDE_L[slotSide(w,slot)]}), không đếm point. ${w.id} đếm point ở phía ${SIDE_L[cntIdx(w)]}.`}}return o(w,slot)})(bomCheck);

/* tóm tắt kết quả đối chiếu của 1 mối hàn: {st:'OK'|'BAD'|'NA'|'SKIP', msg} */
function bomWeldSum(w){const R=bomSlots(w).map(s=>({s,c:bomCheck(w,s)})).filter(x=>!x.c.recv&&x.c.status!=='SKIP');
  if(!R.length)return {st:'SKIP',msg:'Không có item nào để đếm point.'};
  const shown=R.filter(x=>!(x.c.partner&&!x.c.lead));const bad=shown.filter(x=>x.c.status==='BAD'||x.c.status==='NA');
  const st=bad.length?(bad.some(x=>x.c.status==='BAD')?'BAD':'NA'):'OK',msg=(bad.length?bad:shown).map(x=>x.c.msg).join(' ');
  let short=msg;if(st==='OK'){const c=cntIdx(w),g=shown.map(x=>x.c.partner?bomGroup(w,x.s):null);
    short=shown.map((x,i)=>g[i]?`${g[i].P.length} item${c>=0?' phía '+SIDE_L[c]:''}: Σ QTY × point = ${g[i].sum} = ${w.id} ${g[i].q} point. Khớp.`:x.c.msg).join(' ')}
  return {st,msg,short}}
window._bomOpen=window._bomOpen||{};
function bomSlotHtml(w,s,bo){const k=b=>bomK(b,s),on=bomSlotOn(w,s);let h='';
  const au=s===1?autoBomItem(w):bomSlotItemRaw({...w,[k('bomItem')]:''},s);
  const sel=`<select data-k="${k('bomItem')}">${opt([['','Tự động'+(au?' (Item '+au+')':s===1?'':' (không có)')]].concat(bo).concat([['-','Không đối chiếu']]),w[k('bomItem')]||'')}</select>`;
  h+=`<label>Item ${s}</label>`+(s===1?sel:`<div class="row2"><label class="chk" title="Bật / tắt đối chiếu item này"><input type="checkbox" data-k="bomOn${s}" ${on?'checked':''}> Bật</label>${on?sel:'<span class="small muted">đang tắt</span>'}</div>`);
  if(!on)return h;
  const ip=slotInlinePer(w,s),tt=bomSlotTot(w,s),r=bomRow(bomSlotItem(w,s),w.sheet);
  if(ip!=null)h+=`<label>Point / 1 chi tiết</label><div class="row2"><input type="number" value="${ip}" disabled style="width:60px"><span class="small muted">theo ô Item (*${ip})</span><input type="number" min="1" step="1" data-k="${k('qtyUse')}" value="${esc(w[k('qtyUse')]||'')}" placeholder="${r?r.qty:''}" style="width:56px" title="Số chi tiết dùng. Trống = toàn bộ QTY BOM."><span class="small muted">QTY dùng</span></div>`;
  else h+=`<label>${tt?'Tổng point':'Point / 1 chi tiết'}</label><div class="row2"><input type="number" min="1" step="1" data-k="${k('ptsPer')}" value="${esc(w[k('ptsPer')]||1)}" style="width:60px"><select data-k="${k('ptsTot')}" title="Point nhập cho 1 chi tiết (nhân với QTY), hoặc là TỔNG point của cả số chi tiết dùng" style="width:auto"><option value="" ${tt?'':'selected'}>/ 1 chi tiết</option><option value="1" ${tt?'selected':''}>tổng cho QTY</option></select><input type="number" min="1" step="1" data-k="${k('qtyUse')}" value="${esc(w[k('qtyUse')]||'')}" placeholder="${r?r.qty:''}" style="width:56px" title="Số chi tiết của Item này mà mối hàn này dùng. Trống = toàn bộ QTY BOM. Không được lớn hơn QTY BOM."><span class="small muted">QTY dùng</span></div>`;
  const bc=bomCheck(w,s);if(!(bc.partner&&!bc.lead)||bc.status!=='OK')h+=`<label></label><div class="box ${bc.status==='OK'?'okb':bc.status==='SKIP'?'':'wrb'}" style="margin:0">${esc(bc.msg)}</div>`;
  return h}
bomBlocksHtml=(o=>function(w){if(!(S.settings&&S.settings.cntSideOn))return o(w)+(typeof bomInlineNote==='function'?bomInlineNote(w):'');const sd=itemSides(w);if(sd.length<2&&bomNSlots(w)<=1&&!itemPerMap(w).size)return o(w);
  const bo=bomOptList(w),c=cntIdx(w),ca=cntAuto(w),I=cntSideInfo(w),slots=bomSlots(w);
  const lab=(x,i)=>`Phía ${SIDE_L[i]}: ${x.items.length>4?x.items.slice(0,3).join(';')+'… ('+x.items.length+' item)':x.items.join(';')}`;
  let h='';
  if(sd.length>=2){const ops=[['',`Tự động (${ca>=0?'phía '+SIDE_L[ca]:'không xác định'})`]].concat(I.map((x,i)=>[String(i),lab(x,i)])).concat([['all','Đếm mọi phía (cách cũ)']]);
    h+=`<label>Phía đếm point</label><select data-k="cntSide" title="Phía chi tiết gắn vào: point = Σ QTY × point/chi tiết của các item phía này. Phía còn lại chỉ kiểm tra có trong BOM.">${opt(ops,w.cntSide==null?'':String(w.cntSide))}</select>`}
  const sm=bomWeldSum(w);
  h+=`<label>Đối chiếu BOM</label><div title="${esc(sm.msg)}" class="box ${sm.st==='OK'?'okb':sm.st==='SKIP'?'':'wrb'}" style="margin:0">${sm.st==='OK'?'✓ ':''}${esc(sm.short||sm.msg)}</div>`;
  const cs=slots.filter(s=>!bomRecv(w,s)),rs=slots.filter(s=>bomRecv(w,s));
  const op=sm.st==='BAD'||sm.st==='NA'||!!window._bomOpen[w.uid];
  h+=`<div style="grid-column:1/-1"><details data-bomdet="${esc(w.uid)}" ${op?'open':''} ontoggle="window._bomOpen[this.dataset.bomdet]=this.open"><summary class="small" style="cursor:pointer">Chi tiết ${cs.length} item ${c>=0?'phía đếm ('+SIDE_L[c]+')':''} – mặc định 1 point / chi tiết × QTY BOM, chỉ sửa item khác</summary><div class="frm" style="padding:4px 0 0 0">${cs.map(s=>bomSlotHtml(w,s,bo)).join('')}</div></details></div>`;
  if(rs.length){const chips=rs.map(s=>{const it=bomSlotItemRaw(w,s),b=bomRowX(it,w.sheet);return `<span class="chip ${b?'':'err'}" title="${b?esc(b.desc+' – QTY '+b.qty):'Không có trong BOM'}">${esc(it)}${b?'':' ?'}</span>`}).join(' ');
    h+=`<label>Phía nhận</label><div class="small" style="line-height:1.9">${chips} <span class="muted">(không đếm point${rs.some(s=>!bomRowX(bomSlotItemRaw(w,s),w.sheet))?'; ? = không có trong BOM':''})</span></div>`}
  h+=`<label></label><div class="small muted">Ngoại lệ: ghi <b>30*2</b> trong ô Item = Item 30 mỗi chi tiết 2 point (vd thanh hàn 2 đầu); <b>18 to 25*2</b> cho cả dải.</div>`;
  return h})(bomBlocksHtml);

/* ---- phủ BOM (bước D) ---- */
function bomCoverage(){const B=(S.bom||[]).filter(b=>!b.nonWelded);
  return B.map(b=>{const cnt=[],rcv=[];let useSum=0,useN=0;
    S.welds.forEach(w=>{const c=cntIdx(w),sd=itemSides(w);
      itemNums(w).forEach(it=>{if(bomRowX(it,w.sheet)!==b)return;const k=sd.findIndex(x=>x.items.includes(it));(c>=0&&k>=0&&k!==c?rcv:cnt).push(w)});
      bomSlots(w).forEach(s=>{if(bomRecv(w,s))return;const it=bomSlotItem(w,s);if(!it||it==='-'||bomSlotDup(w,s)||bomRow(it,w.sheet)!==b)return;const u=bomSlotUse(w,s);if(u!=null){useSum+=u;useN++}})});
    const C=sortWelds([...new Set(cnt)]),Rv=sortWelds([...new Set(rcv)].filter(w=>!C.includes(w)));const bq=+b.qty||0;
    return {b,cnt:C,rcv:Rv,useSum,useN,over:useN>0&&useSum>bq,st:!C.length&&!Rv.length?'NONE':useN>0&&useSum>bq?'OVER':!C.length?'RECV':'OK'}})}
function renderBomCov(){let host=$('dCov');const t=$('dBom');if(!t)return;
  if(!host){host=document.createElement('div');host.id='dCov';t.insertAdjacentElement('afterend',host)}
  if(!(S.bom||[]).length){host.innerHTML='';return}
  const R=bomCoverage(),nN=R.filter(r=>r.st==='NONE').length,nO=R.filter(r=>r.st==='OVER').length;
  const lk=ws=>ws.map(w=>`<a href="#" data-goto="${w.uid}" class="mono">${esc(w.id)}</a>`).join(', ');
  const lb={OK:'<span class="chip s-COMPLETE">CÓ</span>',RECV:'<span class="chip">chỉ phía nhận</span>',NONE:'<span class="chip s-WARNING">CHƯA CÓ MỐI HÀN</span>',OVER:'<span class="chip s-WARNING">QTY DÙNG > BOM</span>'};
  host.innerHTML=`<div class="subh" style="margin-top:8px">Phủ BOM: Item cần hàn đã có mối hàn chưa</div><div class="pad small muted">Mỗi Item cần hàn (không tính bulông / đai ốc) phải có trong ít nhất 1 mối hàn. ${nN?`<b style="color:var(--warn)">${nN} item chưa có mối hàn.</b> `:''}${nO?`<b style="color:var(--warn)">${nO} item có tổng QTY dùng lớn hơn QTY BOM.</b>`:''}</div>
  <table class="mini" id="dCovT"><thead><tr><th>Item</th><th>Tờ</th><th>Mô tả</th><th class="r">QTY BOM</th><th>Mối hàn</th><th class="r">Σ QTY dùng</th><th>Kết quả</th></tr></thead><tbody>${R.map(r=>`<tr><td><b>${esc(r.b.item)}</b></td><td>${esc(r.b.sheets||'')}</td><td>${esc(r.b.desc)}</td><td class="r">${esc(r.b.qty)}</td><td>${lk(r.cnt.concat(r.rcv))||'-'}</td><td class="r">${r.useN?r.useSum:''}</td><td>${lb[r.st]}</td></tr>`).join('')}</tbody></table>`;
  host.querySelectorAll('[data-goto]').forEach(a=>a.onclick=e=>{e.preventDefault();selectWeld(a.dataset.goto,true)})}
CHECKS.push([13,'Item cần hàn trong BOM chưa có trong mối hàn nào']);
validate=(o=>function(){const v=o.apply(this,arguments);const r=v.res.find(x=>x.k===13);if(r&&S.welds.length){const miss=bomCoverage().filter(x=>x.st==='NONE');if(miss.length){r.lvl='WARNING';r.hits=miss.map(x=>'Item '+x.b.item+(x.b.sheets?'@'+x.b.sheets:''));if(v.overall==='COMPLETE')v.overall='WARNING'}}return v})(validate);
renderD=(o=>function(){const r=o.apply(this,arguments);try{renderBomCov()}catch(e){console.error(e)}return r})(renderD);
