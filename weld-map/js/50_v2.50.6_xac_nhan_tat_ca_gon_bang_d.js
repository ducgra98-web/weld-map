/* v2.50.6: bước D
   (1) nút "✔ Xác nhận tất cả…": xác nhận một lần mọi giá trị máy tự điền (Item, WPS, vật liệu, chiều dày, kích thước, chiều dài) của mọi mối hàn;
       tùy chọn chấp nhận luôn WPS chưa khớp phạm vi (= tick "Dùng WPS này"). Ctrl+Z hoàn tác.
   (2) bảng Đối chiếu số Point gọn: mỗi Item 1 dòng (Item, Mô tả, QTY, Mối hàn, Kết quả), công thức để trong tooltip / bật "Hiện công thức";
       cột trái bước D không còn thanh kéo ngang. */
function dcaCounts(){let nf=0;const wf=new Set(),w5=[],ns=[];
  S.welds.forEach(w=>{PROV_F.forEach(([f])=>{if(provOf(w,f)==='auto'){nf++;wf.add(w)}});
    if(weldIssues(w).some(i=>i.k===5)){w5.push(w);try{if(wpsCheck(w).status==='NOT SUPPORTED')ns.push(w)}catch(_){}}});
  return {nf,wf:[...wf],w5,ns}}
async function dcaConfirmAll(){const c=dcaCounts();
  if(!c.nf&&!c.w5.length)return toast('Không còn giá trị nào chờ xác nhận','ok',2500);
  const html=`<p>Áp dụng cho <b>tất cả ${S.welds.length} mối hàn</b> (mọi tờ). Ctrl+Z để hoàn tác.</p>
   <label class="chk" style="display:flex;gap:6px;align-items:flex-start;margin:6px 0"><input type="checkbox" id="dcaF" ${c.nf?'checked':'disabled'}><span>Xác nhận <b>${c.nf}</b> giá trị máy tự điền ở <b>${c.wf.length}</b> mối hàn (Item, WPS, vật liệu, chiều dày / OD, kích thước hàn, chiều dài). Hết cảnh báo mục 11.</span></label>
   <label class="chk" style="display:flex;gap:6px;align-items:flex-start;margin:6px 0"><input type="checkbox" id="dcaW" ${c.w5.length?'':'disabled'}><span>Chấp nhận WPS đang chọn cho <b>${c.w5.length}</b> mối hàn chưa khớp phạm vi (như tick <b>Dùng WPS này</b>). Hết cảnh báo mục 5.${c.ns.length?` <b style="color:var(--warn)">${c.ns.length} mối hàn đang NOT SUPPORTED</b> (WPS ngoài phạm vi), xem lại trước khi tick.`:''}</span></label>`;
  const v=await ask('Xác nhận tất cả',html,[{label:'Xác nhận',cls:'pri',value:b=>({f:b.querySelector('#dcaF').checked,w:b.querySelector('#dcaW').checked})},{label:'Huỷ',value:null}]);
  if(!v||(!v.f&&!v.w))return;let who='';if(v.f){who=await provAskWho();if(!who)return}
  pushUndo();let nf=0,nw=0;
  if(v.f)S.welds.forEach(w=>PROV_F.forEach(([f])=>{if(provOf(w,f)==='auto'){provSet(w,f,who);nf++}}));
  if(v.w)c.w5.forEach(w=>{if(!w.wpsOverride){w.wpsOverride=true;nw++}});
  if(!nf&&!nw){undoStack.pop();return}
  refreshAll();const m=[nf?`${nf} giá trị máy điền`:'',nw?`WPS của ${nw} mối hàn`:''].filter(Boolean).join(' và ');
  log(`Xác nhận tất cả: ${m}${who?' ('+who+')':''}`,'OK');toast(`Đã xác nhận ${m} (Ctrl+Z để hoàn tác)`,'ok',3500)}
function dcaUi(){const sh=document.querySelector('#sD .sh');if(!sh||$('dcaBtn'))return;const nx=$('dNext');
  const b=document.createElement('button');b.id='dcaBtn';b.textContent='✔ Xác nhận tất cả…';b.title='Xác nhận mọi giá trị máy tự điền của tất cả mối hàn (và tùy chọn chấp nhận WPS)';b.style.marginRight='6px';b.onclick=dcaConfirmAll;
  sh.insertBefore(b,nx||null);
  if(!$('dcaCss')){const s=document.createElement('style');s.id='dcaCss';s.textContent=`#sD .split>.tw:first-child{overflow-x:hidden}#sD .split>.tw:first-child table{width:100%;table-layout:auto}#sD .split>.tw:first-child td.msg{min-width:0;max-width:none;word-break:break-word;overflow-wrap:anywhere}#sD .split>.tw:first-child td{white-space:normal}#dBom td.dbW a{margin-right:6px;white-space:nowrap}#dBom td.dbW a.bad{color:var(--warn,#e8a13a);font-weight:bold}#dBom .dbF{display:block;font-size:11px;color:var(--muted);overflow-wrap:anywhere}`;document.head.appendChild(s)}}
function dbShowF(){try{return localStorage.getItem('wm_dbom_f')==='1'}catch(_){return false}}
renderBomCheck=function(){const t=$('dBom');if(!t)return;const tb=t.querySelector('tbody'),rows=bomSummary(),showF=dbShowF();
  const hd=t.querySelector('thead tr');if(hd&&!hd.dataset.gon){hd.dataset.gon=1;hd.innerHTML='<th>Item</th><th>Mô tả</th><th class="r">QTY</th><th>Mối hàn</th><th>Kết quả</th>'}
  const sub=t.previousElementSibling;if(sub&&sub.classList.contains('pad')&&!sub.dataset.gon){sub.dataset.gon=1;sub.innerHTML='Point kỳ vọng = QTY BOM × point/1 chi tiết. Chỉ báo lệch, không tự sửa. Bấm số W để mở mối hàn, rê chuột lên số W để xem công thức. <label class="chk" style="margin-left:6px"><input type="checkbox" id="dbShowF"> Hiện công thức</label>';
    sub.querySelector('#dbShowF').onchange=e=>{try{localStorage.setItem('wm_dbom_f',e.target.checked?'1':'0')}catch(_){}renderBomCheck()}}
  const cb=$('dbShowF');if(cb)cb.checked=showF;
  const lbl={OK:'<span class="chip s-COMPLETE">KHỚP</span>',BAD:'<span class="chip s-WARNING">LỆCH</span>',NONE:'<span class="small muted">chưa có mối hàn</span>',NW:'<span class="small muted">không hàn (bulông)</span>'};
  const tmp=document.createElement('div');
  tb.innerHTML=rows.map(r=>{const links=[],fs=[];let sum=0,exp=0;
    r.lines.forEach(l=>{let txt,ws;
      if(l.own){tmp.innerHTML=l.html;txt=tmp.textContent.replace(/\s+/g,' ').trim();ws=[...tmp.querySelectorAll('[data-goto]')].map(a=>getW(a.dataset.goto)).filter(Boolean)}
      else{ws=l.ws;txt=l.ws.map(w=>w.id+'('+w.qty+')').join(' + ')+' × '+l.per+'/ct'}
      const f=`${txt} → ${l.sum}/${l.exp}`;fs.push(f);sum+=+l.sum||0;exp+=+l.exp||0;
      ws.forEach(w=>{if(!links.some(x=>x.w===w))links.push({w,ok:l.ok,f});else if(!l.ok)links.find(x=>x.w===w).ok=false})});
    const st=r.status==='OK'||r.status==='BAD'?r.status:r.status;
    const res=lbl[st]+(st==='OK'||st==='BAD'?` <span class="small muted">${sum}/${exp} pt</span>`:'');
    return `<tr><td><b>${esc(r.item)}</b></td><td>${esc(r.b.desc)}</td><td class="r">${esc(r.b.qty)}</td><td class="dbW">${links.length?links.map(x=>`<a href="#" data-goto="${x.w.uid}" class="mono${x.ok?'':' bad'}" title="${esc(x.f)}">${esc(x.w.id)}</a>`).join(''):'-'}${showF&&fs.length?fs.map(f=>`<span class="dbF">${esc(f)}</span>`).join(''):''}</td><td style="white-space:nowrap">${res}</td></tr>`}).join('')
   +(()=>{const na=S.welds.filter(w=>bomCheck(w).status==='NA');return na.length?`<tr><td colspan="5" class="msg">Không đối chiếu được: ${na.map(w=>`<a href="#" data-goto="${w.uid}" class="mono">${esc(w.id)}</a>`).join(', ')} (Item không có trong BOM).</td></tr>`:''})();
  tb.querySelectorAll('[data-goto]').forEach(a=>a.onclick=e=>{e.preventDefault();selectWeld(a.dataset.goto,true)})};
renderD=(o=>function(){const r=o.apply(this,arguments);try{dcaUi()}catch(e){console.error(e)}return r})(renderD);
