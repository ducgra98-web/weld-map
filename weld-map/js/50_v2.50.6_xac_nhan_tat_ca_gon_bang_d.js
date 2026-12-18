/* v2.50.6: bước D
   (1) nút "✔ Xác nhận tất cả…": xác nhận một lần mọi giá trị máy tự điền (Item, WPS, vật liệu, chiều dày, kích thước, chiều dài) của mọi mối hàn;
       tùy chọn chấp nhận luôn WPS chưa khớp phạm vi (= tick "Dùng WPS này"). Ctrl+Z hoàn tác.
   (2) bảng Đối chiếu số Point gọn: mỗi Item 1 dòng (Item, Mô tả, QTY, Mối hàn, Kết quả), công thức để trong tooltip / bật "Hiện công thức";
       cột trái bước D không còn thanh kéo ngang. */
/* v2.50.7: hộp Xác nhận tách từng phần (Item, WPS, vật liệu, chiều dày, kích thước, chiều dài, WPS TBC, WPS NOT SUPPORTED), không tick sẵn; tick phần nào xác nhận phần đó */
function dcaParts(){const P=PROV_F.map(([f,l])=>({id:'f:'+f,f,l:l+' (máy tự điền)',ws:[],n:0}));const tbc={id:'w:tbc',l:'Chấp nhận WPS đang chọn: WPS TO BE CONFIRMED',ws:[]},ns={id:'w:ns',l:'Chấp nhận WPS đang chọn: WPS NOT SUPPORTED (ngoài phạm vi)',ws:[],warn:1};
  sortWelds(S.welds).forEach(w=>{P.forEach(p=>{if(provOf(w,p.f)==='auto'){p.ws.push(w);p.n++}});
    if(weldIssues(w).some(i=>i.k===5)){let st='';try{st=wpsCheck(w).status}catch(_){}(st==='NOT SUPPORTED'?ns:tbc).ws.push(w)}});
  return P.concat([tbc,ns]).filter(p=>p.ws.length)}
async function dcaConfirmAll(){const parts=dcaParts();
  if(!parts.length)return toast('Không còn giá trị nào chờ xác nhận','ok',2500);
  const ids=ws=>ws.map(w=>w.id).join(', ');
  const html=`<p>Tick phần muốn xác nhận. Phần không tick giữ nguyên. Ctrl+Z để hoàn tác.</p>
   <div style="display:flex;flex-direction:column;gap:4px">${parts.map((p,i)=>`<div style="border:1px solid var(--line,#999);border-radius:5px;padding:4px 6px"><label class="chk" style="display:flex;gap:6px;align-items:flex-start;color:var(--ink)"><input type="checkbox" data-dcp="${i}"><span style="flex:1"><b${p.warn?' style="color:var(--warn)"':''}>${esc(p.l)}</b> · ${p.ws.length} mối hàn${p.f?'':' (mục 5)'}${p.warn?' – xem lại trước khi tick':''}</span></label>
    <details style="margin-left:22px"><summary class="small muted" style="cursor:pointer">Xem mối hàn</summary><div class="small mono" style="overflow-wrap:anywhere;max-height:90px;overflow:auto">${esc(ids(p.ws))}</div></details></div>`).join('')}</div>
   <p class="small muted" style="margin-top:6px"><a href="#" id="dcaAllF">Tick tất cả phần máy tự điền</a> · <a href="#" id="dcaNone">Bỏ tick hết</a></p>`;
  setTimeout(()=>{const B=$('askB');if(!B)return;const set=fn=>B.querySelectorAll('[data-dcp]').forEach(c=>c.checked=fn(parts[+c.dataset.dcp]));
    const a=B.querySelector('#dcaAllF'),n=B.querySelector('#dcaNone');if(a)a.onclick=e=>{e.preventDefault();set(p=>!!p.f)};if(n)n.onclick=e=>{e.preventDefault();set(()=>false)}},0);
  const v=await ask('Xác nhận từng phần',html,[{label:'Xác nhận phần đã tick',cls:'pri',value:b=>{const sel=[...b.querySelectorAll('[data-dcp]:checked')].map(c=>parts[+c.dataset.dcp]);if(!sel.length){toast('Chưa tick phần nào','warn',2000);return false}return sel}},{label:'Huỷ',value:null}]);
  if(!v)return;let who='';if(v.some(p=>p.f)){who=await provAskWho();if(!who)return}
  pushUndo();const done=[];
  v.forEach(p=>{let n=0;if(p.f)p.ws.forEach(w=>{if(provOf(w,p.f)==='auto'){provSet(w,p.f,who);n++}});else p.ws.forEach(w=>{if(!w.wpsOverride){w.wpsOverride=true;n++}});if(n)done.push(`${p.f?PROV_F.find(x=>x[0]===p.f)[1]:p.id==='w:ns'?'WPS NOT SUPPORTED':'WPS TBC'} (${n})`)});
  if(!done.length){undoStack.pop();return}
  refreshAll();const m=done.join(', ');log(`Xác nhận: ${m}${who?' – '+who:''}`,'OK');toast(`Đã xác nhận ${m} (Ctrl+Z để hoàn tác)`,'ok',3500)}
function dcaUi(){const sh=document.querySelector('#sD .sh');if(!sh||$('dcaBtn'))return;const nx=$('dNext');
  const b=document.createElement('button');b.id='dcaBtn';b.textContent='✔ Xác nhận…';b.title='Xác nhận từng phần giá trị máy tự điền (Item, WPS, vật liệu…) cho mọi mối hàn';b.style.marginRight='6px';b.onclick=dcaConfirmAll;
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
