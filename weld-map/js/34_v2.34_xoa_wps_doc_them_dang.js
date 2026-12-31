/* ===== v2.34: xóa WPS + đọc thêm dạng "Welding Procedures for Structure" (ALPHA-ECC, song ngữ) =====
   Xóa: 🗑 ở từng dòng bảng WPS (bước B) và nút "🗑 Xóa WPS…" (tick nhiều). Xóa được cả WPS gốc S01–S07.
     Mối hàn đang dùng WPS bị xóa: ô WPS (và WPS thay thế) để trống = WPS TO BE CONFIRMED. Không tự gán WPS khác. Ctrl+Z hoàn tác.
     "↺ WPS gốc" thêm lại WPS gốc đã xóa.
   Đọc PDF (vd AL-5494-JEN1702-PR-003): bảng danh mục có cột "Weld type" (CJP weld / PJP & FW) và "Thickness"
     (không có cột "Groove"): Thickness dòng CJP = groove, dòng PJP & FW = fillet; Pipe O.D. dòng CJP = OD.
     Trang WPS chi tiết (form "WPS No./ WPS số …") của CHÍNH WPS đó trong cùng file: điền ô trống / ô gộp của bảng
     (Standard, Brand…), ô nào khác bảng thì chỉ báo, không ghi đè. Dòng không phải số WPS (trang PQR, chữ "WPS No./") bị bỏ.
   Không gán WPS cho mối hàn; nhóm base metal chỉ theo đúng chữ trong PDF. */
(function(){
  const C=Object.fromEntries(WPSPDF_COLS.map(x=>[x[0],x]));
  C.groove[1].push(/^Thickness/i);
  C.base[1].unshift(/Grade\s*(or|&|\/)\s*P/i);
  WPSPDF_COLS.push(['wtype',[/^Weld\s*type/i,/^Joint\s*type/i]]);
})();
/* tách ô "≥ 5 mm All sizes" của bảng có cột Weld type (CJP / PJP & FW) */
wpsPdfRow=(o=>function(r,page,sec){r={...r};const wt=String(r.wtype||'');
  if(/CJP/i.test(wt)&&/PJP|FW|fillet/i.test(wt)){const sp=s=>{const t=String(s||''),m=/(all\s*sizes?|unlimited)/i.exec(t);return m&&m.index>0?[t.slice(0,m.index).trim(),t.slice(m.index).trim()]:[t.trim(),'']};
    const g=sp(r.groove);r.groove=g[0];if(!r.fillet&&g[1])r.fillet=g[1];const od=sp(r.od);r.od=od[0];
    const rem=[`Weld type: ${wt}`+(od[1]?`; PJP & FW OD: ${od[1]}`:'')];if(r.rem)rem.unshift(r.rem);r.rem=rem.join('; ')}
  const d=o.call(this,r,page,sec);if(r.wtype)d._raw.wtype=r.wtype;return d})(wpsPdfRow);
/* ---- trang WPS chi tiết song ngữ ---- */
function wpsFormParse(items){const L=wpsPdfLines(items),byNo=new Map();
  L.forEach(l=>{const m=/WPS\s*No\.?\s*\/\s*WPS\s*s[ốo]\s*([A-Z0-9][\w.-]*-WPS-[\w.-]+)/i.exec(l.s);if(m){const no=wpsPdfNorm(m[1]);if(!byNo.has(no))byNo.set(no,new Set());byNo.get(no).add(l.p)}});
  const out=[];
  byNo.forEach((ps,no)=>{const PL=L.filter(l=>ps.has(l.p)),p0=Math.min(...ps);
    const get=re=>{for(const l of PL){const m=re.exec(l.s);if(m&&m[1]&&m[1].trim())return wpsPdfClean(m[1]).trim()}return ''};
    const iT=PL.findIndex(l=>/Thickness/i.test(l.s)&&/CJP/i.test(l.s)),iO=PL.findIndex(l=>/O\.\s*D\./i.test(l.s)&&/CJP/i.test(l.s));
    const after=(i)=>{if(i<0)return '';const s=PL[i].s,m=/(?:hoàn\s*toàn|Groove\s*Welds\/?)\s*(.*)$/i.exec(s);return wpsPdfClean(m?m[1]:s).replace(/\s*or\s*Plate.*$/i,'').trim()};
    const nxt=(i)=>{if(i<0||!PL[i+1]||!/PJP|Fillet/i.test(PL[i+1].s))return '';const m=/(?:góc|Fillet\s*Welds\/?)\s*(.*)$/i.exec(PL[i+1].s);return wpsPdfClean(m?m[1]:'').trim()};
    const proc=get(/Welding\s*process\s*\/\s*Quá\s*trình\s*hàn\s*(.+?)\s*PQR\s*No/i)||get(/Welding\s*process\s*[:\/]\s*(\S+)/i);
    const spec=get(/Spec\.?\s*&\s*grade\s*\/\s*Mác\s*thép\s*(.+)$/i),grp=get(/Group\s*No\.?\s*\/\s*Nhóm\s*số\s*(.+)$/i);
    const vp=get(/Vertical\s*Progression\s*\/\s*Hướng\s*hàn\s*khi\s*hàn\s*leo\s*(.+)$/i),pos=get(/Welding\s*positions?\s*\/\s*Tư\s*thế\s*được\s*hàn\s*(.+)$/i);
    const grpTxt=grp?('Gr.-No. '+grp.replace(/\s*[;,]\s*(?=[IVX]+\b)/g,'/')):'';
    out.push({no,page:p0,rev:get(/Revision\s*No\.?\s*\/\s*Phiên\s*bản\s*số\s*(\S+)/i),std:get(/Code\s*\/\s*standard\s*(.+)$/i),proc,
      pqr:get(/PQR\s*No\.?\s*\/\s*PQR\s*số\s*(.+)$/i),spec,grp:grpTxt,base:[grpTxt,spec].filter(Boolean).join('; '),
      groove:after(iT),fillet:nxt(iT),od:after(iO),odPjp:nxt(iO),aws:get(/Spec\.?\s*&\s*Class\.?\s*\/\s*Loại\s*(.+)$/i),brand:get(/Brand\s*name\s*\/\s*Tên\s*vật\s*liệu\s*hàn\s*(.+)$/i),
      pos:[pos,vp].filter(Boolean).join(' / ')})});
  return out}
const WPS_NO_OK=/-WPS-[A-Z]*\d|^WPS-?[A-Z]*\d/i;
wpsPdfParse=(o=>function(items){const res=o.call(this,items);const forms=wpsFormParse(items);
  const nf=s=>String(s==null?'':s).replace(/\s+/g,' ').replace(/\s*([&+\/,;])\s*/g,'$1').trim().toLowerCase();
  if(res.kind==='table'){
    const bad=res.rows.filter(d=>!WPS_NO_OK.test(d.no));let rows=res.rows.filter(d=>WPS_NO_OK.test(d.no));
    /* trùng số WPS (trang form bị đọc như bảng): giữ dòng có nhiều ô nhất */
    const filled=d=>['rev','process','pqr','std','base','pos','aws'].filter(k=>d[k]).length+(d.groove[0]!=null||d.groove[1]!=null?1:0);
    const best=new Map();rows.forEach(d=>{const b=best.get(d.no);if(!b||filled(d)>filled(b))best.set(d.no,d)});rows=rows.filter(d=>best.get(d.no)===d);
    const dropP=[...new Set(bad.map(d=>d._page))];
    res.warn=res.warn.filter(w=>!/không đọc được số WPS đầy đủ/.test(w));
    if(bad.length)res.warn.push(`Bỏ qua ${bad.length} chỗ có chữ "WPS" không phải số WPS (trang ${dropP.slice(0,12).join(', ')}${dropP.length>12?'…':''}: tiêu đề form, PQR…).`);
    res.rows=rows}
  if(forms.length){
    if(res.kind!=='table'||!res.rows.length){
      res.rows=forms.map(f=>{const d=wpsPdfRow({no:f.no,rev:f.rev,proc:f.proc,pqr:f.pqr,std:f.std,base:f.base,groove:f.groove,fillet:f.fillet,od:f.od,pos:f.pos,aws:f.aws,brand:f.brand,rem:f.odPjp?'PJP & FW OD: '+f.odPjp:''},f.page,'');d._form=f.page;return d});
      res.kind=res.rows.length>1?'table':'single';res.warn=(res.warn||[]).filter(w=>!/không đọc được số WPS đầy đủ/.test(w));
      res.warn.push(`Đọc ${forms.length} trang WPS chi tiết (form "WPS No./ WPS số").`)}
    else{let nFill=0;
      res.rows.forEach(d=>{const f=forms.find(x=>x.no===d.no);if(!f)return;d._form=f.page;const fill=[],conf=[];
        const put=(k,v,lbl)=>{if(!v)return;if(!d[k]){d[k]=v;fill.push(lbl)}else if(nf(d[k])!==nf(v))conf.push(`${lbl}: bảng "${d[k]}", trang ${f.page} "${v}"`)};
        /* Standard: ô gộp trong bảng chỉ còn "AWS D1.1" hoặc "2020" -> lấy đủ theo trang WPS của chính WPS này */
        if(f.std&&(!d.std||(nf(f.std).includes(nf(d.std))&&nf(f.std)!==nf(d.std)))){d.std=f.std;fill.push('Standard')}else put('std',f.std,'Standard');
        put('rev',f.rev,'Rev');put('pqr',f.pqr,'PQR');put('aws',f.aws,'AWS class');put('brand',f.brand,'Brand');put('pos',f.pos,'Position');
        if(!d.process&&f.proc){d.process=f.proc;fill.push('Process')}
        const g=wpsPdfRange(f.groove);if(g&&(g[0]!=null||g[1]!=null)){if(d.groove[0]==null&&d.groove[1]==null){d.groove=g;d._raw.groove=f.groove;fill.push('Groove')}else if(g[0]!==d.groove[0]||g[1]!==d.groove[1])conf.push(`Groove: bảng ${rng(d.groove)}, trang ${f.page} ${rng(g)}`)}
        if(!d.fillet&&f.fillet){d.fillet=f.fillet;fill.push('Fillet')}
        const od=wpsPdfRange(f.od);if(od&&!d._raw.od){d.odRange=od;d.od=wpsOdText(od);d._raw.od=f.od;fill.push('Pipe OD')}else if(od&&d._raw.od&&((od[0]??null)!==(d.odRange[0]??null)||(od[1]??null)!==(d.odRange[1]??null)))conf.push(`Pipe OD: bảng ${d.od}, trang ${f.page} ${wpsOdText(od)}`);
        if(!d.groups.length&&f.grp){d.groups=wpsPdfGroups(f.grp);if(d.groups.length)fill.push('Nhóm base metal')}
        if(f.spec&&!nf(d.base).includes(nf(f.spec)))d.base=d.base?d.base+'; '+f.spec:f.spec;
        if(!d.groups.length){const g2=wpsPdfGroups(d.base);if(g2.length){d.groups=g2;fill.push('Nhóm base metal (theo chữ "'+f.spec+'")')}}
        d._fill=fill;d._conf=conf;if(fill.length)nFill++;
        /* tính lại ô thiếu */
        const r2=wpsPdfRow({no:d.no,rev:d.rev,proc:d.process,pqr:d.pqr,std:d.std,base:d.base,groove:d._raw.groove,fillet:d.fillet,od:d._raw.od,pos:d.pos,aws:d.aws,brand:d.brand,rem:d.remarks},d._page,d._sec);
        d._miss=r2._miss.filter(x=>!(x.startsWith('Groove')&&(d.groove[0]!=null||d.groove[1]!=null))&&!(x.startsWith('Nhóm')&&d.groups.length));d._blank=r2._blank.filter(x=>!(x.startsWith('Pipe OD')&&d._raw.od))});
      if(nFill)res.warn.push(`Ô trống / ô gộp của bảng được điền theo trang WPS chi tiết của chính WPS đó (${nFill} WPS). Ô khác nhau giữa bảng và trang chi tiết chỉ được báo, không ghi đè.`)}}
  return res})(wpsPdfParse);
/* ghi chú nguồn: thêm phần điền từ trang chi tiết / chỗ khác nhau */
wpsPdfNote=(o=>function(d,res){let h=o.call(this,d,res);if(d._form)h+=`<div class="small" style="margin-bottom:6px">Trang WPS chi tiết: ${d._form}.${d._fill&&d._fill.length?' Điền từ trang chi tiết: '+esc(d._fill.join(', '))+'.':''}${d._conf&&d._conf.length?`<br><span style="color:var(--warn)">Khác nhau: ${d._conf.map(esc).join('; ')}</span>`:''}</div>`;return h})(wpsPdfNote);
wpsPdfStrip=(o=>function(d,f){const x=o.call(this,d,f);['_form','_fill','_conf'].forEach(k=>delete x[k]);if(d._form)x.src+=`; trang WPS chi tiết ${d._form}`;return x})(wpsPdfStrip);

/* ---- xóa WPS ---- */
async function wpsDeleteMany(nos){nos=[...new Set(nos)].filter(no=>S.wpsDb.some(x=>x.no===no));if(!nos.length)return;
  const used=S.welds.filter(w=>wpsAll(w).some(x=>nos.includes(x))),base=nos.filter(no=>!(S.wpsDb.find(x=>x.no===no)||{}).user);
  const html=`<p>Xóa <b>${nos.length} WPS</b>: ${nos.map(esc).join(', ')}</p>`+
    (used.length?`<div class="box wrb"><b>${used.length} mối hàn đang dùng</b>: ${sortWelds(used).map(w=>`${esc(w.id)} (${esc(wpsAll(w).filter(x=>nos.includes(x)).join(', '))})`).join(', ')}.<br>Sau khi xóa, ô WPS của các mối hàn này để trống = <b>WPS TO BE CONFIRMED</b>. Công cụ không tự gán WPS khác.</div>`:'')+
    (base.length?`<p class="small muted">${base.map(esc).join(', ')} là WPS gốc có sẵn trong công cụ; xóa rồi thêm lại được bằng nút ↺ WPS gốc.</p>`:'')+`<p class="small muted">Hoàn tác được (Ctrl+Z).</p>`;
  if(!await confirmBox('Xóa WPS',html,used.length?'Xóa và bỏ WPS khỏi mối hàn':'Xóa',true))return;
  pushUndo();let nw=0;S.welds.forEach(w=>{let ch=false;if(nos.includes(w.wps)){wpsSetList(w,[]);w.wpsOverride=false;w.wpsOverrideReason='';ch=true}else if(wpsAll(w).some(x=>nos.includes(x))){wpsSetList(w,wpsAll(w).filter(x=>!nos.includes(x)));ch=true}if(ch)nw++});
  S.wpsDb=S.wpsDb.filter(x=>!nos.includes(x.no));if(nos.includes(wpsSel))wpsSel=null;refreshAll();
  toast(`Đã xóa ${nos.length} WPS${nw?`, ${nw} mối hàn về WPS TO BE CONFIRMED`:''} (Ctrl+Z để hoàn tác)`,'ok',6000);log(`Xóa WPS: ${nos.join(', ')}${nw?` – ${nw} mối hàn bỏ WPS`:''}.`)}
wpsDelete=function(no){return wpsDeleteMany([no])};
async function wpsDeleteDialog(){if(!S.wpsDb.length)return toast('Danh mục WPS đang trống.','warn');
  const html=`<p class="small">Tick các WPS muốn xóa.</p><div class="tw" style="max-height:55vh"><table class="mini"><thead><tr><th><input type="checkbox" id="wdAll"></th><th>WPS No.</th><th>Process</th><th>Nguồn</th><th class="r">Mối hàn dùng</th></tr></thead><tbody>${S.wpsDb.map((d,i)=>{const n=S.welds.filter(w=>wpsAll(w).includes(d.no)).length;return `<tr><td><input type="checkbox" data-wd="${i}"></td><td><b>${esc(d.no)}</b></td><td>${esc(d.process)}</td><td class="small">${d.user?esc(d.src||'người dùng thêm'):'WPS gốc'}</td><td class="r">${n||''}</td></tr>`}).join('')}</tbody></table></div>`;
  setTimeout(()=>{const a=$('wdAll');if(a)a.onchange=()=>document.querySelectorAll('[data-wd]').forEach(x=>x.checked=a.checked)},30);
  const v=await ask('Xóa WPS',html,[{label:'Hủy',value:null},{label:'Xóa WPS đã tick…',cls:'dngf',value:B=>{const s=[...B.querySelectorAll('[data-wd]')].filter(x=>x.checked).map(x=>S.wpsDb[+x.dataset.wd].no);if(!s.length){toast('Chưa tick WPS nào.','warn');return false}return s}}],true);
  if(v)await wpsDeleteMany(v)}
function wpsRestoreBase(){const miss=WPS_DB_DEFAULT.filter(d=>!S.wpsDb.some(x=>x.no===d.no));if(!miss.length)return toast('Đủ WPS gốc.');pushUndo();S.wpsDb=S.wpsDb.concat(clone(miss));refreshAll();toast(`Đã thêm lại ${miss.length} WPS gốc: ${miss.map(d=>d.no).join(', ')}`,'ok',5000)}
renderB=(o=>function(){const r=o.apply(this,arguments);try{
  const t=$('bWps');if(t){const hr=t.querySelector('thead tr');if(hr&&!hr.querySelector('.wdelh')){const th=document.createElement('th');th.className='wdelh';hr.appendChild(th)}
    t.querySelectorAll('tbody tr[data-wps]').forEach(tr=>{if(tr.querySelector('[data-wdel]'))return;const td=document.createElement('td');td.className='c';td.innerHTML=`<button class="sm dng" data-wdel="${esc(tr.dataset.wps)}" title="Xóa WPS này">🗑</button>`;tr.appendChild(td)})}
  const add=$('bWpsAdd');if(add&&!$('bWpsDelM')){add.insertAdjacentHTML('afterend',' <button id="bWpsDelM" title="Tick nhiều WPS để xóa (kể cả WPS gốc)">🗑 Xóa WPS…</button> <button id="bWpsRest" title="Thêm lại các WPS gốc đã xóa">↺ WPS gốc</button>');
    $('bWpsDelM').onclick=()=>wpsDeleteDialog();$('bWpsRest').onclick=()=>wpsRestoreBase()}
  const rs=$('bWpsRest');if(rs)rs.hidden=!WPS_DB_DEFAULT.some(d=>!S.wpsDb.some(x=>x.no===d.no))}catch(e){console.error(e)}return r})(renderB);
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-wdel]');if(!b)return;e.preventDefault();e.stopPropagation();wpsDeleteMany([b.dataset.wdel])},true);
Object.assign(window,{wpsFormParse,wpsDeleteMany,wpsDeleteDialog,wpsRestoreBase,wpsPdfParse,wpsPdfRow});
