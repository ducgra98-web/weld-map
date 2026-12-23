/* ================= v2.23 / v2.25 =================
   1) "📄 Lấy BOM từ AFC": đọc bảng BOM (ITEM / DESCRIPTION / QTY / SIZE / SPECIFICATION / MATERIAL)
      từ lớp chữ của PDF bản vẽ AFC đang mở (hoặc PDF khác), xem trước, rồi thay / cập nhật BOM bước B.
      Chỉ lấy chữ có trong PDF; dòng tiêu đề nhóm (vd "LIFTING") không có số Item thì bỏ qua.
   2) Lưu dự án: lần đầu chọn nơi lưu (File System Access), các lần sau bấm Lưu là ghi đè file đó.
      Mở dự án bằng hộp chọn file cũng nhớ file để Lưu ghi đè. Trình duyệt không hỗ trợ -> tải file như cũ. */
/* v2.25: tiêu đề cột có thể 2–3 dòng (MEMBER / SPECIFICATION, QUANTITY / (No's), MATERIAL / DESCRIPTION),
   nhiều bảng cạnh nhau, mỗi bảng có phạm vi tờ ("MATERIAL TAKE OFF: (SHEET 2 TO 4)"). */
function bomPdfColKey(L){L=L.toUpperCase();
  if(/^(ITEM|MARK|NO\.?$|PART\s*NO)/.test(L))return 'item';if(/MATERIAL|GRADE|MAT'L/.test(L))return 'material';if(/QTY|Q'TY|QUANTITY|NO'S/.test(L))return 'qty';
  if(/LENGTH|LENGHT|AREA/.test(L))return 'len';if(/^UNIT/.test(L))return 'unit';if(/SIZE|DIMENSION|PROFILE/.test(L))return 'size';
  if(/MEMBER|DESCRIPTION|DESC|PART|NAME/.test(L))return 'desc';if(/SPEC/.test(L))return 'spec';if(/WEIGHT|\bWT\b/.test(L))return 'weight';if(/REMARK/.test(L))return 'remark';return null}
function bomSheetsTxt(t){const m=/\(\s*SHEETS?\s*([0-9][0-9 ,&;]*(?:(?:TO|-|~)\s*[0-9]+)?)\s*\)/i.exec(t||'');if(!m)return '';
  return m[1].replace(/\s*(TO|~)\s*/gi,'-').replace(/\s*[,&;]\s*/g,',').replace(/\s+/g,'')}
function bomSheetSet(str){const set=new Set();String(str||'').split(',').forEach(p=>{const m=/^(\d+)(?:-(\d+))?$/.exec(p.trim());if(m){const a=+m[1],b=m[2]?+m[2]:a;for(let i=Math.min(a,b);i<=Math.max(a,b);i++)set.add(i)}});return set}
function bomPdfParse(items){
  const tables=[],warn=[];
  [...new Set(items.map(t=>t.p))].forEach(p=>{
    /* v2.52: chữ bị in 2 lần cùng chỗ (Gr.Q355DGr.Q355D) chỉ lấy 1 */
    const dupK=new Set(),it=items.filter(t=>{if(t.p!==p||t.rot)return false;const k=t.s.trim()+'@'+Math.round(t.x)+','+Math.round(t.y);if(dupK.has(k))return false;dupK.add(k);return true});
    const heads=it.filter(t=>/^(ITEM(\s*No\.?)?|MARK)$/i.test(t.s.trim())).sort((a,b)=>a.y-b.y||a.x-b.x);
    heads.forEach(hi=>{
      const h=hi.h||8,nextH=heads.filter(o=>o!==hi&&Math.abs(o.y-hi.y)<h*2&&o.x>hi.x).sort((a,b)=>a.x-b.x)[0];
      const xMax=nextH?nextH.x-2:hi.x+700;
      const band=it.filter(t=>Math.abs(t.y-hi.y)<=h*1.6&&t.x>=hi.x-4&&t.x<xMax);
      // gom chữ tiêu đề xếp chồng thành một cột (cùng tâm x)
      const cl=[];band.slice().sort((a,b)=>(a.x+a.w/2)-(b.x+b.w/2)).forEach(t=>{const cx=t.x+t.w/2,c=cl.find(c=>Math.abs(c.cx-cx)<Math.max(12,t.w*0.35));if(c){c.a.push(t);c.cx=c.a.reduce((s,u)=>s+u.x+u.w/2,0)/c.a.length}else cl.push({cx,a:[t]})});
      const cols={};cl.forEach(c=>{const lbl=c.a.slice().sort((a,b)=>a.y-b.y).map(t=>t.s.trim()).join(' '),k=bomPdfColKey(lbl);if(k&&!cols[k])cols[k]={x:c.cx,lbl,yb:Math.max(...c.a.map(t=>t.y))}});
      if(!cols.item||!cols.desc||!cols.qty)return;
      const ks=Object.keys(cols).sort((a,b)=>cols[a].x-cols[b].x),xs=ks.map(k=>cols[k].x);
      const lo=xs[0]-(xs[1]-xs[0])/2,hiX=Math.min(xMax,xs[xs.length-1]+(xs[xs.length-1]-xs[xs.length-2])/2);
      /* v2.52: chữ không phải số Item (vd "HW150" canh trái cột MEMBER) gần cột ITEM hơn thì xếp sang cột kế bên */
      const colOf=t=>{const cx=t.x+t.w/2;if(cx<lo||t.x>hiX)return null;let b=null,d=1e9,b2=null,d2=1e9;ks.forEach(k=>{const e=Math.abs(cols[k].x-cx);if(e<d){b2=b;d2=d;d=e;b=k}else if(e<d2){d2=e;b2=k}});
        if(b==='item'&&b2&&!/^\d{1,4}[A-Z]?$/i.test(t.s.trim())&&cx>cols.item.x)return b2;return b};
      const hBot=Math.max(...ks.map(k=>cols[k].yb));
      const below=it.filter(t=>t.y>hBot+2&&colOf(t));
      let anchors=below.filter(t=>colOf(t)==='item'&&/^\d{1,4}[A-Z]?$/i.test(t.s.trim())).sort((a,b)=>a.y-b.y);
      if(!anchors.length)return;
      /* v2.52: số bóng chi tiết của hình vẽ (vd "06", "45") lọt vào vùng cột ITEM: bỏ số lệch tâm cột số Item */
      if(anchors.length>=3){const cxs=anchors.map(a=>a.x+a.w/2).sort((a,b)=>a-b),mc=cxs[cxs.length>>1];anchors=anchors.filter(a=>Math.abs(a.x+a.w/2-mc)<=Math.max(6,(a.h||h)*1.05))}
      if(!anchors.length)return;
      const gaps=anchors.slice(1).map((a,i)=>a.y-anchors[i].y).filter(g=>g>1).sort((a,b)=>a-b),step=gaps.length?gaps[gaps.length>>1]:h*1.7;
      const lim=Math.max(step,h*2)*3.2;if(anchors[0].y-hBot>lim)return;
      const keep=[anchors[0]];for(let i=1;i<anchors.length;i++){if(anchors[i].y-keep[keep.length-1].y>lim)break;keep.push(anchors[i])}anchors=keep;
      const tol=Math.min(step*0.45,h*1.25),yEnd=anchors[anchors.length-1].y+tol;
      // tiêu đề bảng ("MATERIAL TAKE OFF: (SHEET 2 TO 4)") + phạm vi tờ
      const title=it.filter(t=>t.y<hi.y-h*0.8&&t.y>hi.y-h*7&&t.x>=lo-40&&t.x<hiX&&/MATERIAL|TAKE\s*OFF|BILL\s*OF|\bBOM\b|PART\s*LIST|SHEET/i.test(t.s)).sort((a,b)=>b.y-a.y).map(t=>t.s).join(' ');
      const rows=[],used=new Set(anchors),own=new Map(),near=t=>anchors.some(a=>Math.abs(t.y-a.y)<=tol);
      // dòng phụ không có số Item (vd NUT / WASHER đi kèm bulông): có QTY nhưng không có số Item
      const subRows=below.filter(t=>colOf(t)==='qty'&&!near(t)&&t.y>anchors[0].y&&t.y<anchors[anchors.length-1].y+step);
      below.forEach(t=>{if(used.has(t)||t.y>anchors[anchors.length-1].y+step*0.9)return;let best=null,bd=1e9;anchors.forEach(a=>{const d=Math.abs(t.y-a.y);if(d<bd){bd=d;best=a}});
        if(bd<=tol){own.set(t,best);return}
        // dòng tiếp theo của ô nhiều dòng (vd "TRUNNION" / "150 DIA-SCH.XS"): trên dòng đó không có số Item, không có QTY
        if(colOf(t)==='qty'||t.y<anchors[0].y||t.y>anchors[anchors.length-1].y||bd>step*0.9)return;
        const sub=subRows.reduce((m,u)=>Math.min(m,Math.abs(u.y-t.y)),1e9);if(sub>=bd)own.set(t,best)});
      anchors.forEach(a=>{
        const cell={};below.forEach(t=>{if(t===a||own.get(t)!==a)return;const k=colOf(t);if(k&&k!=='item'){(cell[k]=cell[k]||[]).push(t);used.add(t)}});
        const g=k=>wpsPdfJoin(cell[k]||[]);
        /* v2.52: 1 số Item 2 dòng vật tư (M12 NUTS / M12 PLAIN WASHER, QTY "2 2") → lấy số đầu, không ghép thành 22 */
        const qs=g('qty'),qt=qs.trim().split(/\s+/).filter(Boolean),qn=qt.length&&qt.every(x=>/^\d+(\.\d+)?$/.test(x))?+qt[0]:(/^\d+(\.\d+)?$/.test(qs.replace(/\s/g,''))?+qs.replace(/\s/g,''):null);
        const len=g('len'),unit=g('unit'),size=g('size')||(len&&len!=='-'?len+(unit&&unit!=='-'?' '+unit:''):'');
        const r={item:a.s.trim(),desc:g('desc'),qty:qn,qtyRaw:qs,size,spec:g('spec'),material:g('material'),_p:p};
        r.nonWelded=/\b(U-?BOLTS?|BOLTS?|NUTS?|WASHERS?|ANCHORS?|GASKETS?)\b/i.test(r.desc+' '+r.size);r.nwAuto=r.nonWelded;if(!r.desc){warn.push(`Trang ${p}: bỏ số "${r.item}" trong cột ITEM vì không có mô tả (không phải dòng BOM).`);return}rows.push(r)});
      const orphan=below.filter(t=>!used.has(t)&&t.y<=yEnd&&colOf(t)==='desc'&&/[A-Z]/i.test(t.s)).map(t=>t.s.trim());
      tables.push({p,x:hi.x,title,sheetsTxt:bomSheetsTxt(title),rows,orphan});
    });
  });
  // phạm vi tờ: theo tiêu đề bảng; nếu không ghi mà số Item bị trùng giữa các bảng thì bảng dùng cho tờ chứa nó
  const cnt={};tables.forEach(t=>t.rows.forEach(r=>cnt[r.item]=(cnt[r.item]||0)+1));
  const clash=Object.values(cnt).some(n=>n>1);
  const out=[];tables.forEach(t=>{const sc=t.sheetsTxt||(clash?String(t.p):'');t.rows.forEach(r=>{r.sheets=sc;out.push(r)});
    if(t.orphan.length)warn.push(`Trang ${t.p}: ${t.orphan.length} dòng không có số Item (vd ${t.orphan.slice(0,3).join(', ')}) – bỏ qua.`)});
  const seen={};out.forEach(r=>{const k=r.item+'|'+r.sheets;if(seen[k]){r.dup=true;warn.push(`Item ${r.item}${r.sheets?' (tờ '+r.sheets+')':''} xuất hiện 2 lần (trang ${seen[k]} và ${r._p}).`)}else seen[k]=r._p});
  out.forEach(r=>{if(r.qty==null)warn.push(`Item ${r.item}: QTY "${r.qtyRaw||'trống'}" không phải số – để trống, nhập tay.`)});
  return {rows:out,warn,tables:tables.map(t=>({p:t.p,title:t.title,sheets:t.sheetsTxt,n:t.rows.length}))};
}
function bomKey(b){return String(b.item).trim()+'|'+String(b.sheets||'').trim()}
function bomPdfCmp(r){const b=(S.bom||[]).find(x=>bomKey(x)===bomKey(r));if(!b)return {st:'new',diff:[]};
  const n=v=>String(v==null?'':v).replace(/\s+/g,' ').trim().toUpperCase(),diff=[];
  const fill=[];[['desc','Mô tả'],['qty','QTY'],['size','Size'],['spec','Spec'],['material','Material']].forEach(([k,l])=>{if(r[k]===''||r[k]==null||n(r[k])===n(b[k]))return;if(b[k]==null||b[k]==='')fill.push(`${l}: ${r[k]}`);else diff.push(`${l}: ${b[k]} → ${r[k]}`)});
  return {st:diff.length?'diff':fill.length?'fill':'same',diff:diff.concat(fill.map(x=>'bổ sung '+x)),b}}
async function bomAfcImport(){
  let bytes=pdfBytes,fname=(S.drawing&&S.drawing.fileName)||'bản vẽ đang mở';
  if(!bytes){const f=await bomPickPdf();if(!f)return;bytes=f.bytes;fname=f.name}
  for(;;){
    prog(.3,'Đang đọc BOM trong PDF…');let res;try{res=bomPdfParse(await wpsPdfItems(bytes))}catch(e){prog(0);return toast('Không đọc được PDF: '+e.message,'err',6000)}prog(0);
    if(!res.rows.length){const v=await ask('Lấy BOM từ AFC',`<p>Không tìm thấy bảng BOM trong <b>${esc(fname)}</b>.</p><p class="small muted">Công cụ tìm dòng tiêu đề có <b>ITEM</b>, <b>DESCRIPTION</b> và <b>QTY</b> trong lớp chữ của PDF. PDF scan (ảnh) hoặc chữ SHX đã nổ thành nét không đọc được: nhập BOM tay bằng "+ Thêm dòng".</p>`,[{label:'Chọn PDF khác…',value:'pick'},{label:'Đóng',value:null}]);
      if(v!=='pick')return;const f=await bomPickPdf();if(!f)return;bytes=f.bytes;fname=f.name;continue}
    const rows=res.rows.map((r,i)=>({r,i,...bomPdfCmp(r)}));
    const lab={new:['Mới','ok'],same:['Giống BOM hiện tại','muted'],fill:['Giống, bổ sung ô trống','muted'],diff:['Khác BOM hiện tại','warn']};
    const cur=(S.bom||[]).length,gone=(S.bom||[]).filter(b=>!res.rows.some(r=>r.item===String(b.item).trim()));const multi=res.rows.some(r=>r.sheets);
    const used=new Set();S.welds.forEach(w=>itemNums(w).forEach(x=>used.add(x)));const lost=gone.filter(b=>used.has(String(b.item).trim()));
    const html=`<div class="hint small">Đọc từ <b>${esc(fname)}</b>: ${rows.length} dòng BOM (trang ${[...new Set(res.rows.map(r=>r._p))].join(', ')}). Chỉ lấy chữ có trong PDF, kiểm tra lại với bản vẽ. "Không hàn" được tick gợi ý cho bulông / U-bolt (có thể bỏ tick).</div>
     <div class="tw" style="max-height:52vh"><table class="mini" id="bpPrev"><thead><tr><th><input type="checkbox" id="bpAll" checked></th><th>Tr.</th>${multi?'<th>Dùng cho tờ</th>':''}<th>Item</th><th>Mô tả</th><th class="r">QTY</th><th>Size</th><th>Spec</th><th>Material</th><th class="c">Không hàn</th><th>So với BOM hiện tại</th></tr></thead><tbody>${rows.map(x=>{const r=x.r;
      return `<tr><td><input type="checkbox" data-bpi="${x.i}" ${r.dup?'':'checked'}></td><td>${r._p}</td>${multi?`<td>${esc(r.sheets||'tất cả')}</td>`:''}<td><b>${esc(r.item)}</b></td><td>${esc(r.desc)}</td><td class="r">${r.qty==null?`<span style="color:var(--err)">${esc(r.qtyRaw||'–')}</span>`:r.qty}</td><td>${esc(r.size)}</td><td>${esc(r.spec)}</td><td>${esc(r.material)}</td><td class="c"><input type="checkbox" data-bpn="${x.i}" ${r.nonWelded?'checked':''}></td><td><span class="chip ${lab[x.st][1]}">${lab[x.st][0]}</span>${r.dup?' <span class="chip err">trùng Item</span>':''}${x.diff.length?`<div class="small">${x.diff.map(esc).join('<br>')}</div>`:''}</td></tr>`}).join('')}</tbody></table></div>
     ${res.warn.length?`<div class="small" style="color:var(--warn);margin-top:6px">${res.warn.map(esc).join('<br>')}</div>`:''}
     <div style="margin-top:8px"><label class="chk" style="color:var(--ink)"><input type="radio" name="bpMode" value="replace" checked> <b>Thay toàn bộ BOM</b> (${cur} dòng hiện tại) bằng các dòng đã tick</label><br>
     <label class="chk" style="color:var(--ink)"><input type="radio" name="bpMode" value="merge"> Chỉ cập nhật / thêm các dòng đã tick, giữ các dòng BOM khác</label></div>
     ${lost.length?`<div class="box wrb small" style="margin-top:6px">Khi thay toàn bộ, Item ${esc(lost.map(b=>b.item).join(', '))} đang có trong ô Item của mối hàn nhưng không có trong BOM mới: đối chiếu BOM của các mối hàn này sẽ báo "không có trong BOM".</div>`:''}`;
    const p=ask('Lấy BOM từ AFC',html,[{label:'Nạp vào BOM',cls:'pri',value:b=>{const sel=[...b.querySelectorAll('[data-bpi]')].filter(x=>x.checked).map(x=>+x.dataset.bpi);if(!sel.length){toast('Chưa tick dòng nào.','warn');return false}
        return {sel,nw:Object.fromEntries([...b.querySelectorAll('[data-bpn]')].map(x=>[+x.dataset.bpn,x.checked])),mode:b.querySelector('[name="bpMode"]:checked').value}}},{label:'Chọn PDF khác…',value:'pick'},{label:'Huỷ',value:null}],true);
    const all=$('bpAll');if(all)all.onchange=()=>$('askB').querySelectorAll('[data-bpi]').forEach(x=>x.checked=all.checked);
    const v=await p;
    if(v==='pick'){const f=await bomPickPdf();if(!f)return;bytes=f.bytes;fname=f.name;continue}
    if(!v)return;
    pushUndo();
    const pick=v.sel.map(i=>{const r=res.rows[i];return {item:r.item,desc:r.desc,qty:r.qty==null?0:r.qty,size:r.size,spec:r.spec,material:r.material,sheets:r.sheets||'',nonWelded:!!v.nw[i],src:`AFC PDF trang ${r._p}`}});
    if(v.mode==='replace')S.bom=pick;
    else{S.bom=S.bom||[];pick.forEach(n=>{const b=S.bom.find(x=>bomKey(x)===bomKey(n));if(b)Object.assign(b,n);else S.bom.push(n)});
      S.bom.sort((a,b)=>String(a.sheets||'').localeCompare(String(b.sheets||''),undefined,{numeric:true})||(parseFloat(a.item)||1e9)-(parseFloat(b.item)||1e9)||String(a.item).localeCompare(String(b.item)))}
    refreshAll();toast(`Đã nạp ${pick.length} dòng BOM từ ${fname}${v.mode==='replace'?' (thay toàn bộ)':''}. Ctrl+Z để hoàn tác.`,'ok',6000);log(`BOM từ AFC ${fname}: ${pick.length} dòng, ${v.mode==='replace'?'thay toàn bộ':'cập nhật / thêm'}.`);return;
  }
}
function bomPickPdf(){return new Promise(res=>{const inp=document.createElement('input');inp.type='file';inp.accept='.pdf,application/pdf';
  inp.onchange=async()=>{const f=inp.files[0];if(!f)return res(null);res({bytes:new Uint8Array(await f.arrayBuffer()),name:f.name})};
  inp.addEventListener('cancel',()=>res(null));inp.click()})}

/* ---------- lưu dự án: ghi đè file đã chọn ---------- */
let projHandle=null,projIncPdf=true;
function projFsOk(){return !!window.showSaveFilePicker&&window.isSecureContext!==false}
function projText(inc){const o=clone(S);o.savedAt=new Date().toISOString();o.appVersion=APP_VERSION;o.view={sheet:curSheet};if(pdfBytes&&inc)o.pdfBase64=bytesToB64(pdfBytes);return JSON.stringify(o)}
async function projWrite(h,inc){const w=await h.createWritable();await w.write(new Blob([projText(inc)],{type:'application/json'}));await w.close()}
function projBadge(){const b=$('hSave');if(!b)return;if(projHandle){const n=projHandle.name;b.textContent='Lưu dự án → '+(n.length>26?n.slice(0,23)+'…':n);b.title='Bấm để ghi đè '+n+' (Ctrl+S). "Lưu thành…" để chọn file khác.'}else{b.textContent='Lưu dự án';b.title='Lần đầu chọn nơi lưu; các lần sau ghi đè file đó (Ctrl+S).'}}
async function saveProject(opt){opt=opt&&opt.saveAs?opt:{};
  const fs=projFsOk();
  if(fs&&projHandle&&!opt.saveAs){
    try{if(!await acadPerm(projHandle))throw new Error('trình duyệt không cho ghi');prog(.4,'Đang lưu…');await projWrite(projHandle,projIncPdf);prog(0);
      toast('Đã lưu đè '+projHandle.name,'ok');log('Đã lưu đè dự án: '+projHandle.name+(projIncPdf&&pdfBytes?' (kèm PDF)':''),'OK');return true}
    catch(e){prog(0);toast(`Không ghi đè được ${projHandle.name}: ${e.message}. Chọn lại nơi lưu.`,'warn',6000);projHandle=null;projBadge()}}
  let inc=projIncPdf;
  if(pdfBytes){const v=await ask(opt.saveAs?'Lưu dự án thành file khác':'Lưu dự án',`<label class="chk" style="color:var(--ink)"><input type="checkbox" id="incPdf" ${projIncPdf?'checked':''}> Lưu kèm file PDF bản vẽ (${(pdfBytes.length/1048576).toFixed(1)} MB) để mở lại là có đủ các tờ.</label>${fs?'<p class="small muted" style="margin:8px 0 0">Bấm Lưu rồi chọn nơi lưu. Các lần sau bấm <b>Lưu dự án</b> (hoặc Ctrl+S) sẽ ghi đè file này, không hỏi lại.</p>':''}`,[{label:'Lưu',cls:'pri',value:b=>({inc:b.querySelector('#incPdf').checked})},{label:'Huỷ',value:null}]);if(!v)return;inc=v.inc}
  projIncPdf=inc;const name=`${fileBase()}_PROJECT.json`;
  if(fs){try{const h=await window.showSaveFilePicker({suggestedName:projHandle?projHandle.name:name,types:[{description:'Weld Map project (.json)',accept:{'application/json':['.json']}}]});
      prog(.4,'Đang lưu…');await projWrite(h,inc);prog(0);projHandle=h;projBadge();toast(`Đã lưu: ${h.name}. Lần sau bấm Lưu dự án sẽ ghi đè file này.`,'ok',6000);log('Đã lưu dự án: '+h.name,'OK');return true}
    catch(e){prog(0);if(e&&e.name==='AbortError')return;toast('Không chọn được nơi lưu ('+(e&&e.message)+'). Tải file về thư mục Downloads.','warn',6000)}}
  download(new Blob([projText(inc)],{type:'application/json'}),name);toast('Đã lưu dự án: '+name,'ok');return true;
}
async function openProject(){
  if(!window.showOpenFilePicker||window.isSecureContext===false)return $('inProj').click();
  let h;try{[h]=await window.showOpenFilePicker({types:[{description:'Weld Map project (.json)',accept:{'application/json':['.json']}}]})}catch(e){if(e&&e.name==='AbortError')return;return $('inProj').click()}
  prog(.3,'Đang mở dự án…');
  try{const txt=await (await h.getFile()).text();let o=null;try{o=JSON.parse(txt)}catch(e){}
    await loadProjectText(txt,false,h.name);
    if(o&&o.format==='JEN-AEC-TP-WELDMAP'&&Array.isArray(o.welds)&&pjCanOverwrite()){projHandle=h;projIncPdf=!!o.pdfBase64;projBadge();log('Mở dự án '+h.name+': bấm Lưu dự án sẽ ghi đè file này.')}}
  finally{prog(0)}
}
Object.assign(window,{bomAfcImport,bomPdfParse,bomSheetSet,saveProject,openProject,projBadge});
