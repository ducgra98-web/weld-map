/* ================= v2.20: thêm WPS từ PDF (bước B) =================
   Đọc lớp chữ của PDF (pdf.js getTextContent, không OCR):
   1) Danh mục WPS dạng bảng (vd AL-5627-JEN 2062-2068-PR-01): tìm dòng tiêu đề cột
      (WPS Number / Rev / Process / PQR / Standard / P & Gr.-No. / Groove / Fillet / Pipe O.D. /
      Position / AWS Spec / Brand / Remarks), mỗi số WPS là một dòng, chữ được xếp vào cột gần nhất.
   2) Một WPS riêng lẻ (dạng form "nhãn: giá trị"): đọc theo nhãn.
   Chỉ lấy giá trị CÓ trong PDF; ô trống để trống và báo thiếu (không suy ra, không lấy từ dòng khác).
   Người dùng xem bảng xem trước rồi mới thêm. Công cụ vẫn KHÔNG gán WPS cho mối hàn nào. */
const WPSPDF_COLS=[
  ['tt',[/^(No\.?|TT)$/i]],
  ['no',[/WPS\s*(Number|No\.?)/i,/^WPS\s*s/i]],
  ['rev',[/^Rev\.?$/i,/^Rev(ision)?\.?(\s*No\.?)?$/i]],
  ['proc',[/^(Welding\s*)?Process/i]],
  ['pqr',[/^PQR/i]],
  ['std',[/^(Standard|Code)/i]],
  ['base',[/P\s*&\s*Gr/i,/^Nh[oó]m$/i,/^Base\s*metal$/i,/^Material/i]],
  ['groove',[/^Groove/i]],
  ['fillet',[/^Fillet/i]],
  ['od',[/O\.\s*D\.?|Diameter/i]],
  ['pos',[/^Position/i]],
  ['aws',[/AWS\s*Spec|SFA|Classification/i]],
  ['brand',[/^Brand/i]],
  ['rem',[/^Remark/i]]];
const WPSPDF_LBL={no:'WPS No.',rev:'Rev',proc:'Process',pqr:'PQR',std:'Standard',base:'Base metal',groove:'Groove',fillet:'Fillet',od:'Pipe OD',pos:'Position',aws:'AWS class',brand:'Brand',rem:'Remarks'};
/* chữ trong PDF -> [{p,x,y,w,h,s}] theo hệ toạ độ trang đã xoay (y từ trên xuống, y = đường chân chữ) */
async function wpsPdfItems(bytes){
  if(typeof setupPdfJs==='function')setupPdfJs();
  const doc=await pdfjsLib.getDocument({data:bytes.slice(0),isEvalSupported:false}).promise,out=[];
  for(let p=1;p<=doc.numPages;p++){const pg=await doc.getPage(p),vp=pg.getViewport({scale:1}),tc=await pg.getTextContent();
    tc.items.forEach(t=>{if(!t.str||!t.str.trim())return;const m=pdfjsLib.Util.transform(vp.transform,t.transform);
      const rot=Math.abs(m[1])>Math.abs(m[0]),h=Math.hypot(m[2],m[3])||t.height||7;
      out.push({p,x:m[4],y:m[5],w:rot?0:(t.width||0),h,s:t.str,rot})})}
  try{doc.destroy()}catch(e){}
  return out;
}
/* ghép các mẩu chữ thành chuỗi: cùng dòng (|dy|<h/2) nối liền nếu sát nhau, khác dòng cách bằng dấu cách */
function wpsPdfJoin(arr){
  if(!arr.length)return '';
  const a=arr.slice().sort((p,q)=>Math.abs(p.y-q.y)<Math.max(p.h,q.h)*0.5?p.x-q.x:p.y-q.y);
  let s='',prev=null;
  a.forEach(t=>{const txt=t.s;
    if(!prev)s=txt;
    else if(Math.abs(t.y-prev.y)<Math.max(t.h,prev.h)*0.5){const gap=t.x-(prev.x+prev.w);s+=((gap>t.h*0.25||(Math.abs(t.h-prev.h)>1&&gap>-1))&&!/\s$/.test(s)&&!/^\s/.test(txt)?' ':'')+txt}
    else s+=(/[-\/&+]$/.test(s.trim())&&/-$/.test(s.trim())?'':' ')+txt;
    prev=t});
  return s.replace(/\s+/g,' ').trim();
}
/* bỏ phần chú thích tiếng Việt trong ngoặc: "All size (mọi kích cỡ)" -> "All size" */
function wpsPdfClean(s){return String(s||'').replace(/\(([^()]*)\)/g,(m,x)=>/[^\x00-\x7F≥≤±]/.test(x)?'':m).replace(/\s+/g,' ').replace(/\s+([,;)])/g,'$1').trim()}
/* "1.5~12" -> [1.5,12]; "≥ 600" -> [600,null]; "All size"/"Unlimited" -> [null,null]; không rõ -> null */
function wpsPdfRange(s){
  const t=String(s||'').replace(/,(?=\d)/g,'.').replace(/\s+/g,' ').trim();if(!t||/^[-–—]$/.test(t))return null;
  const N='(\\d+(?:\\.\\d+)?)';let m;
  if((m=new RegExp('^(?:≥|>=|min\\.?|min\\s*:?)\\s*'+N,'i').exec(t)))return [+m[1],null];
  if((m=new RegExp(N+'\\s*(?:mm)?\\s*(?:min|and\\s*(?:over|above)|\\+)','i').exec(t))&&!/~|to|–/.test(t))return [+m[1],null];
  if((m=new RegExp('^(?:≤|<=|max\\.?)\\s*'+N,'i').exec(t)))return [null,+m[1]];
  if((m=new RegExp(N+'\\s*(?:mm)?\\s*(?:~|–|-|to|÷)\\s*'+N,'i').exec(t)))return [+m[1],+m[2]];
  if(/all\s*size|unlimited|any|mọi/i.test(t))return [null,null];
  return null;
}
/* nhóm vật liệu theo đúng chữ ghi trong WPS (không suy ra tương đương) */
function wpsPdfGroups(base){
  const b=String(base||''),g=[];let m;
  if(/Q235B?\s*(to|\+|-)\s*(stainless|SS)/i.test(b))return ['Q235B+SS'];
  const gr=/Gr(?:oup)?[\s.-]*No\.?\s*((?:[IVX]+)(?:\s*\/\s*[IVX]+)*)\b/i.exec(b);
  if(gr&&!/P-?\s*No/i.test(b))gr[1].split('/').forEach(r=>g.push('GR '+r.trim().toUpperCase()));
  if(/P-?\s*No\.?\s*\d+\s*to\s*P-?\s*No\.?\s*\d+/i.test(b)){const x=/P-?\s*No\.?\s*(\d+)\s*to\s*P-?\s*No\.?\s*(\d+)/i.exec(b);g.push(`P-No. ${x[1]} to P-No. ${x[2]}`)}
  else{const re=/P-?\s*No\.?\s*(\d+)/gi;while((m=re.exec(b)))g.push('P-No. '+m[1])}
  ['S235JR','S275JR','S355JR','S355J2','Q235B','Q355B','Q355D'].forEach(k=>{if(new RegExp('\\b'+k+'\\b','i').test(b)&&!g.includes(k))g.push(k)});
  return [...new Set(g)];
}
function wpsPdfNorm(no){return String(no||'').replace(/\s+/g,'').toUpperCase()}
const WPSPDF_ANCHOR=/[A-Z0-9]*-?WPS-?[A-Z0-9-]*/i;
/* ---- 1) danh mục dạng bảng ---- */
function wpsPdfTable(items){
  const rows=[],warn=[];let lastCols=null,lastSec='';
  const pages=[...new Set(items.map(t=>t.p))];
  pages.forEach(p=>{
    const it=items.filter(t=>t.p===p&&!t.rot);
    const hNo=it.find(t=>/WPS\s*(Number|No\.?)\b/i.test(t.s)&&it.some(u=>/^(Welding\s*)?Process/i.test(u.s)&&Math.abs(u.y-t.y)<25));
    let cols=lastCols,hBot;
    if(hNo){
      cols={};const near=it.filter(t=>Math.abs(t.y-hNo.y)<=22);
      WPSPDF_COLS.forEach(([k,res])=>{for(const re of res){const c=near.filter(t=>re.test(t.s.trim())).sort((a,b)=>a.x-b.x);if(c.length){cols[k]={x:c[0].x+c[0].w/2,y:c[0].y};break}}});
      hBot=Math.max(...Object.values(cols).map(c=>c.y));lastCols=cols;
    }else if(cols)hBot=Math.min(...it.filter(t=>WPSPDF_ANCHOR.test(t.s)&&/WPS/i.test(t.s)).map(t=>t.y))-15;
    if(!cols||!cols.no)return;
    const keys=Object.keys(cols),colOf=t=>{const cx=t.x+t.w/2;let best=null,bd=1e9;keys.forEach(k=>{const d=Math.abs(cols[k].x-cx);if(d<bd){bd=d;best=k}});return best};
    const body=it.filter(t=>t.y>hBot+2);
    const foot=Math.min(1e9,...body.filter(t=>/^(Legend|Prepared|Page\s*\d+\s*of|Note\s*:|Ghi chú\s*:)/i.test(t.s.trim())).map(t=>t.y));
    const secs=body.filter(t=>t.y<foot&&/^[A-Z]\.\s+\S/.test(t.s.trim())&&t.x<cols.no.x).map(t=>({y:t.y,s:t.s.trim()}));
    // neo = chữ chứa "WPS" trong cột WPS No.; ghép phần đuôi xuống dòng ("AL-5627-WPS-" + "P01")
    const used=new Set(),anchors=[];
    body.filter(t=>t.y<foot&&colOf(t)==='no'&&/WPS/i.test(t.s)).sort((a,b)=>a.y-b.y).forEach(t=>{
      let s=t.s.trim(),y=t.y,parts=[t];used.add(t);
      while(/-$/.test(s)){const last=parts[parts.length-1],nx=body.filter(u=>!used.has(u)&&u.y>last.y&&u.y-last.y<last.h*1.8&&u.x>=last.x-3&&u.x+u.w<=last.x+Math.max(last.w,10)+3&&/^[A-Z0-9][A-Z0-9.-]*$/i.test(u.s.trim())).sort((u,v)=>(u.y-last.y+Math.abs(u.x-last.x))-(v.y-last.y+Math.abs(v.x-last.x)))[0];if(!nx)break;used.add(nx);parts.push(nx);s+=nx.s.trim()}
      if(!/WPS-?[A-Z]*\d/i.test(s)){warn.push(`Trang ${p}: "${s}" không đọc được số WPS đầy đủ.`);}
      anchors.push({no:s.replace(/\s+/g,''),y:parts.reduce((a,u)=>a+u.y,0)/parts.length,parts})});
    if(!anchors.length)return;
    const gaps=anchors.slice(1).map((a,i)=>a.y-anchors[i].y).sort((a,b)=>a-b),step=gaps.length?gaps[gaps.length>>1]:34;
    anchors.forEach((a,i)=>{
      const prevA=anchors[i-1],nextA=anchors[i+1];
      let top=prevA?(prevA.y+a.y)/2:Math.max(hBot+2,a.y-step/2-4),bot=nextA?(a.y+nextA.y)/2:Math.min(foot-1,a.y+step/2+4);
      secs.forEach(s=>{if(s.y<a.y&&s.y>top)top=s.y+1;if(s.y>a.y&&s.y<bot)bot=s.y-1});
      bot=Math.min(bot,foot-1);
      const sec0=secs.filter(s=>s.y<a.y).pop(),sec=sec0?sec0:{s:lastSec};
      const cell={};body.forEach(t=>{if(used.has(t)||t.y<=top||t.y>bot)return;const k=colOf(t);(cell[k]=cell[k]||[]).push(t)});
      const txt=k=>wpsPdfClean(wpsPdfJoin(cell[k]||[]));
      // cột 1 giá trị (Rev): lấy mẩu gần tâm dòng nhất
      const one=k=>{const c=(cell[k]||[]).slice().sort((u,v)=>Math.abs(u.y-a.y)-Math.abs(v.y-a.y));return c.length?c[0].s.trim():''};
      rows.push(wpsPdfRow({no:a.no,rev:one('rev'),proc:txt('proc'),pqr:txt('pqr'),std:txt('std'),base:txt('base'),groove:txt('groove'),fillet:txt('fillet'),od:txt('od'),pos:txt('pos'),aws:txt('aws'),brand:txt('brand'),rem:txt('rem'),wtype:txt('wtype')},p,sec?sec.s:''))});
    if(secs.length)lastSec=secs[secs.length-1].s;
  });
  return {rows,warn};
}
/* ---- 2) một WPS dạng form "nhãn: giá trị" ---- */
function wpsPdfLines(items){
  const out=[];[...new Set(items.map(t=>t.p))].forEach(p=>{
    const it=items.filter(t=>t.p===p&&!t.rot).sort((a,b)=>a.y-b.y||a.x-b.x),ls=[];
    it.forEach(t=>{const L=ls.find(l=>Math.abs(l.y-t.y)<t.h*0.5);if(L)L.a.push(t);else ls.push({y:t.y,a:[t]})});
    ls.forEach(l=>out.push({p,y:l.y,s:wpsPdfJoin(l.a)}))});
  return out;
}
function wpsPdfSingle(items){
  const L=wpsPdfLines(items),all=L.map(l=>l.s).join('\n'),warn=[];
  const after=(re)=>{for(const l of L){const m=re.exec(l.s);if(m){const v=(m[1]||'').replace(/^[\s:.\-–]+/,'').trim();if(v)return {v,p:l.p}}}return null};
  const noM=/\b([A-Z0-9]+(?:-[A-Z0-9]+)*-WPS-[A-Z0-9]+(?:-[A-Z0-9]+)*)\b/i.exec(all)||/WPS\s*(?:No\.?|Number|số)\s*[:.]?\s*([A-Z0-9][\w\-\/.]*)/i.exec(all);
  const g=k=>{const r=after(k);return r?r.v:''};
  const cut=s=>s.split(/\s{2,}|\s(?=(?:Rev(?:ision)?|Date|PQR|Process|Standard|Code|Position|Thickness|Diameter)\b)/i)[0].trim();
  const procs=[...new Set((all.match(/\b(GTAW|GMAW|FCAW(?:-[GS])?|SMAW|SAW|PAW|ESW|EGW)\b/g)||[]))];
  const pqrs=[...new Set((all.match(/\bPQR-[A-Z0-9][A-Z0-9-]*[A-Z0-9]/gi)||[]))];
  const std=(/\b(AWS\s*D1\.\d(?:\/D1\.\dM)?(?::|\s)*(?:\d{4})?|ASME\s*(?:Sec(?:tion)?\.?\s*)?IX(?:\s*\d{4})?(?:\s*&\s*B31\.\d(?:\s*\d{4})?)?|ISO\s*15614-\d(?::\d{4})?|EN\s*ISO\s*15614-\d)/i.exec(all)||[])[1]||'';
  const thkL=L.find(l=>/thickness/i.test(l.s)&&/groove|range|qualified/i.test(l.s))||L.find(l=>/thickness/i.test(l.s));
  const filL=L.find(l=>/fillet/i.test(l.s)&&/(unlimited|all|\d)/i.test(l.s.replace(/fillet/i,'')));
  const odL=L.find(l=>/(diameter|pipe\s*O\.?\s*D)/i.test(l.s));
  const pick=(l,re)=>{if(!l)return '';const m=re.exec(l.s);return m?m[0]:''};
  const RNG=/(?:≥|>=|≤|<=)\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:mm)?\s*(?:~|–|-|to)\s*\d+(?:\.\d+)?|unlimited|all\s*sizes?/i;
  const aws=[...new Set((all.match(/\b(?:AWS\s*)?(?:SFA|A)\s*5\.\d+M?\s*[:\-]?\s*E[R]?\d{2,3}[A-Z0-9-]*/gi)||[]).map(s=>s.replace(/\s+/g,' ').trim()))];
  const baseV=g(/(?:Base\s*Metals?|Base\s*Material|Material\s*Spec(?:ification)?|P[\s-]*No\.?)\s*[:.]\s*(.+)$/i);
  const rec=wpsPdfRow({no:noM?noM[1]:'',rev:cut(g(/\bRev(?:ision)?\.?\s*(?:No\.?)?\s*[:.]?\s*([0-9A-Z]{1,3})\b/i)),proc:procs.join(' + '),pqr:pqrs.join(' & '),std,
    base:wpsPdfClean(cut(baseV)),groove:pick(thkL,RNG),fillet:pick(filL,/unlimited|all\s*sizes?|(?:≥|>=)\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:~|–|-|to)\s*\d+(?:\.\d+)?/i),
    od:pick(odL,RNG),pos:wpsPdfClean(cut(g(/Positions?(?:\s*of\s*\w+)?(?:\s*qualified)?\s*[:.]\s*(.+)$/i))),aws:aws.join(' & '),brand:wpsPdfClean(cut(g(/(?:Brand|Trade\s*name|Manufacturer)\s*(?:name)?\s*[:.]\s*(.+)$/i))),rem:''},noM?1:1,'');
  if(!thkL)warn.push('Không thấy dòng "Thickness" (dải chiều dày).');
  return {rows:rec.no?[rec]:[],warn,lines:L};
}
/* chuẩn hoá một dòng đọc được -> bản ghi WPS + danh sách ô thiếu */
function wpsPdfRow(r,page,sec){
  const gr=wpsPdfRange(r.groove),od=wpsPdfRange(r.od),groups=wpsPdfGroups(r.base);
  const d={no:wpsPdfNorm(r.no),rev:r.rev||'',process:(r.proc||'').replace(/\s*\+\s*/g,' + '),pqr:r.pqr||'',std:r.std||'',base:r.base||'',groups,
    groove:gr?gr:[null,null],fillet:r.fillet||'',odRange:od?od:[null,null],od:'',pos:r.pos||'',aws:r.aws||'',brand:r.brand||'',remarks:r.rem||'',user:true,
    _page:page,_sec:sec,_raw:{groove:r.groove||'',od:r.od||''}};
  d.od=od?wpsOdText(d.odRange):(r.od||'');
  const miss=[];
  if(!d.no||!/WPS-?[A-Z]*\d|^[A-Z]*\d/i.test(d.no.replace(/^.*?(?=WPS)/i,'')))miss.push('WPS No.');
  if(!d.process)miss.push('Process');
  if(!gr||gr[0]==null&&gr[1]==null&&!wpsGrooveCo({grooveTxt:r.groove}))miss.push('Groove'+(r.groove?` ("${r.groove}" không rõ)`:''));
  if(!groups.length)miss.push('Nhóm base metal');
  const opt=[];if(!d.rev)opt.push('Rev');if(!d.pqr)opt.push('PQR');if(!d.std)opt.push('Standard');if(!r.od)opt.push('Pipe OD');else if(!od)opt.push(`Pipe OD ("${r.od}" không rõ)`);if(!d.pos)opt.push('Position');if(!d.aws)opt.push('AWS class');
  d._miss=miss;d._blank=opt;
  return d;
}
function wpsPdfParse(items){
  const t=wpsPdfTable(items);
  if(t.rows.length)return {kind:'table',...t};
  const s=wpsPdfSingle(items);return {kind:'single',...s};
}
/* so với danh mục hiện có: chỉ so các ô PDF có giá trị */
function wpsPdfCompare(d){
  const ex=S.wpsDb.find(x=>wpsPdfNorm(x.no)===d.no);if(!ex)return {ex:null,diff:[]};
  const diff=[],n=s=>String(s==null?'':s).replace(/\s+/g,' ').replace(/\s*([&+\/])\s*/g,'$1').trim().toLowerCase();
  const cmp=(lbl,a,b)=>{if(a!==''&&a!=null&&n(a)!==n(b))diff.push(`${lbl}: ${b||'(trống)'} → ${a}`)};
  cmp('Rev',d.rev,ex.rev);cmp('Process',d.process,ex.process);cmp('PQR',d.pqr,ex.pqr);cmp('Standard',d.std,ex.std);
  if((d.groove[0]!=null||d.groove[1]!=null)&&(d.groove[0]!==(ex.groove||[])[0]||d.groove[1]!==(ex.groove||[])[1]))diff.push(`Groove: ${rng(ex.groove)} → ${rng(d.groove)}`);
  if(d._raw.od&&((d.odRange[0]??null)!==(ex.odRange?ex.odRange[0]:null)||(d.odRange[1]??null)!==(ex.odRange?ex.odRange[1]:null)))diff.push(`Pipe OD: ${ex.od} → ${d.od}`);
  if(d.groups.length&&n(d.groups.join(','))!==n((ex.groups||[]).join(',')))diff.push(`Nhóm: ${(ex.groups||[]).join(', ')} → ${d.groups.join(', ')}`);
  return {ex,diff};
}
function wpsPdfStrip(d,fname){const o=clone(d);if(d._raw&&d._raw.groove)o.grooveTxt=wpsPdfClean(d._raw.groove).slice(0,60);['_page','_sec','_raw','_miss','_blank'].forEach(k=>delete o[k]);o.src=`PDF: ${fname}, trang ${d._page}`+(d._sec?` (${d._sec})`:'');o.user=true;return o}
let wpsPdfLast=null;
function wpsPdfPick(){const inp=document.createElement('input');inp.type='file';inp.accept='.pdf,application/pdf';
  inp.onchange=async()=>{const f=inp.files[0];if(!f)return;try{await wpsPdfLoad(new Uint8Array(await f.arrayBuffer()),f.name)}catch(e){console.error(e);toast('Không đọc được PDF: '+e.message,'err',6000)}};inp.click()}
async function wpsPdfLoad(bytes,fname){
  if(typeof pdfjsLib==='undefined')return toast('Thiếu thư viện pdf.js.','err');
  const items=await wpsPdfItems(bytes);
  if(!items.length)return ask('Thêm WPS từ PDF',`<p><b>${esc(fname)}</b> không có lớp chữ (PDF scan / ảnh).</p><p>Công cụ không nhận dạng chữ từ ảnh (OCR), nên không đọc được. Dùng <b>+ Thêm WPS</b> để nhập tay theo WPS, hoặc dùng bản PDF xuất từ Word / Excel.</p>`);
  const res=wpsPdfParse(items);res.fname=fname;wpsPdfLast=res;
  log(`WPS PDF ${fname}: ${res.kind==='table'?'danh mục dạng bảng':'WPS riêng lẻ'}, đọc được ${res.rows.length} WPS.`);
  if(!res.rows.length)return ask('Thêm WPS từ PDF',`<p>Không tìm thấy số WPS nào trong <b>${esc(fname)}</b>.</p><p class="small muted">Công cụ tìm: (1) bảng có cột "WPS Number" và "Process", hoặc (2) số dạng xxx-WPS-xxx / "WPS No.: …". Dùng <b>+ Thêm WPS</b> để nhập tay.</p>`+wpsPdfRawHtml(items));
  if(res.kind==='single'){const d=res.rows[0];return wpsDialog('add',null,{...wpsPdfStrip(d,fname),_note:wpsPdfNote(d,res)})}
  return wpsPdfPreview(res);
}
function wpsPdfRawHtml(items){const L=wpsPdfLines(items).slice(0,80);return `<details><summary class="small">Chữ đọc được (${L.length} dòng đầu)</summary><pre class="small" style="max-height:200px;overflow:auto;white-space:pre-wrap">${esc(L.map(l=>l.s).join('\n'))}</pre></details>`}
function wpsPdfNote(d,res){
  const parts=[];
  parts.push(`<div class="box ${d._miss.length?'erb':''}" style="margin-bottom:8px"><b>Đọc từ PDF</b> ${esc(res.fname)}, trang ${d._page}${d._sec?` (${esc(d._sec)})`:''}. Kiểm tra từng ô với WPS gốc rồi mới lưu.`+
    (d._miss.length?`<br><b>Chưa đọc được (bắt buộc):</b> ${esc(d._miss.join(', '))}`:'')+(d._blank.length?`<br><span class="small">Ô trống trong PDF / không đọc được: ${esc(d._blank.join(', '))}${res.kind==='table'?'. Ô trống có thể do ô gộp trong bảng: công cụ không tự lấy giá trị dòng khác':''}.</span>`:'')+
    (d.groups.length?`<br><span class="small">Nhóm base metal lấy theo đúng chữ "${esc(d.base)}" → ${esc(d.groups.join(', '))}.</span>`:'')+`</div>`);
  if(res.warn&&res.warn.length)parts.push(`<div class="small muted">${res.warn.map(esc).join('<br>')}</div>`);
  return parts.join('');
}
async function wpsPdfPreview(res){
  for(;;){
    const rows=res.rows.map((d,i)=>{const c=wpsPdfCompare(d);return {d,i,...c}});
    const st=r=>r.ex?(r.ex.user?(r.diff.length?'upd':'same'):(r.diff.length?'lockdiff':'locksame')):(r.d._miss.length?'miss':'new');
    const lab={new:['Mới','ok'],miss:['Mới – thiếu ô bắt buộc (vẫn thêm, tô đỏ)','err'],same:['Đã có (WPS thêm), giống','muted'],upd:['Đã có (WPS thêm), khác','warn'],locksame:['Đã có (WPS gốc), giống','muted'],lockdiff:['Đã có (WPS gốc), khác','warn']};
    const cnt={};rows.forEach(r=>{const k=st(r);cnt[k]=(cnt[k]||0)+1});
    const html=`<div class="hint small">Đọc từ <b>${esc(res.fname)}</b>: ${rows.length} WPS. Chỉ lấy giá trị có trong PDF, ô trống để trống (ô gộp trong bảng không được tự điền). Tick dòng muốn thêm / cập nhật. Dòng thiếu ô bắt buộc vẫn thêm được (ô thiếu tô đỏ trong bảng WPS); bấm <b>Sửa</b> để điền ngay. WPS gốc S01–S07 không bị ghi đè. Công cụ không gán WPS cho mối hàn.</div>
     <div class="tw" style="max-height:56vh"><table class="mini" id="wpPrev"><thead><tr><th><input type="checkbox" id="wpAll"></th><th>WPS No.</th><th>Tr.</th><th>Rev</th><th>Process</th><th>PQR</th><th>Standard</th><th>Base metal → nhóm</th><th>Groove</th><th>Fillet</th><th>Pipe OD</th><th>Position</th><th>AWS class</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows.map(r=>{const k=st(r),d=r.d,dis=k.startsWith('lock')||k==='same';const chk=!dis&&(k==='new'||k==='miss'||k==='upd'&&!r.ex.edited&&wpsThem(r.ex,d).length>0);const ms=x=>d._miss.some(m=>m.startsWith(x))?' style="background:rgba(232,56,79,.28)"':'';
      const e=s=>s?esc(s):'<span class="muted">–</span>';
      return `<tr data-i="${r.i}"><td><input type="checkbox" data-wpi="${r.i}" ${chk?'checked':''} ${dis?'disabled':''}></td><td><b>${esc(d.no)}</b></td><td>${d._page}</td><td>${e(d.rev)}</td><td${ms('Process')}>${e(d.process)}</td><td>${e(d.pqr)}</td><td>${e(d.std)}</td><td${ms('Nhóm')}>${e(d.base)}${d.groups.length?` → <b>${esc(d.groups.join(', '))}</b>`:' → <b style="color:var(--err)">thiếu nhóm</b>'}</td><td${ms('Groove')}>${d._raw.groove?esc(d._raw.groove):'<span class="muted">–</span>'}</td><td>${e(d.fillet)}</td><td>${d._raw.od?esc(d._raw.od):'<span class="muted">–</span>'}</td><td>${e(d.pos)}</td><td>${e(d.aws)}</td>
       <td><span class="chip ${lab[k][1]}">${lab[k][0]}</span>${d._miss.length?`<div class="small" style="color:var(--err)">Thiếu: ${esc(d._miss.join(', '))}</div>`:''}${r.diff.length?`<div class="small">${r.diff.map(esc).join('<br>')}</div>`:''}${d._blank.length?`<div class="small muted">Trống: ${esc(d._blank.join(', '))}</div>`:''}</td>
       <td>${k.startsWith('lock')||k==='same'?'':`<button class="sm" data-wpe="${r.i}">Sửa…</button>`}</td></tr>`}).join('')}</tbody></table></div>
     <div class="small muted" style="margin-top:6px">${Object.entries(cnt).map(([k,v])=>`${lab[k][0]}: ${v}`).join(' · ')}</div>${res.warn.length?`<div class="small" style="color:var(--warn)">${res.warn.map(esc).join('<br>')}</div>`:''}`;
    const p=ask('Thêm WPS từ PDF',html,[{label:'Thêm / cập nhật WPS đã tick',cls:'pri',value:b=>{const sel=[...b.querySelectorAll('[data-wpi]')].filter(x=>x.checked&&!x.disabled).map(x=>+x.dataset.wpi);if(!sel.length){toast('Chưa tick WPS nào.','warn');return false}return {act:'bulk',sel}}},
      {label:'__edit',value:b=>({act:'edit',i:+b.dataset.edit})},{label:'Đóng',value:null}],true);
    const eb=[...$('askF').querySelectorAll('button')].find(x=>x.textContent==='__edit');if(eb)eb.hidden=true;
    const B=$('askB');B.onclick=e=>{const t=e.target.closest('[data-wpe]');if(t){B.dataset.edit=t.dataset.wpe;eb.click()}};
    const all=$('wpAll');if(all)all.onchange=()=>B.querySelectorAll('[data-wpi]').forEach(x=>{if(!x.disabled)x.checked=all.checked});
    const r=await p;B.onclick=null;delete B.dataset.edit;
    if(!r)return;
    if(r.act==='edit'){const d=res.rows[r.i],c=wpsPdfCompare(d);
      if(c.ex&&c.ex.user){await wpsPdfEditExisting(c.ex,d,res)}else await wpsDialog('add',null,{...wpsPdfStrip(d,res.fname),_note:wpsPdfNote(d,res)});
      continue}
    if(r.act==='bulk'){pushUndo();let a=0,u=0;
      r.sel.forEach(i=>{const d=res.rows[i],c=wpsPdfCompare(d),o=wpsPdfStrip(d,res.fname);
        if(c.ex){if(!c.ex.user)return;// cập nhật WPS người dùng: chỉ ghi các ô PDF có giá trị
          ['rev','process','pqr','std','base','fillet','pos','aws','brand','remarks'].forEach(k=>{if(o[k])c.ex[k]=o[k]});
          if(o.groove[0]!=null||o.groove[1]!=null)c.ex.groove=o.groove;if(o.grooveTxt)c.ex.grooveTxt=o.grooveTxt;if(d._raw.od){c.ex.odRange=o.odRange;c.ex.od=o.od}if(o.groups.length)c.ex.groups=o.groups;c.ex.src=o.src;u++}
        else{S.wpsDb.push(o);a++}});
      refreshAll();toast(`Đã thêm ${a} WPS`+(u?`, cập nhật ${u}`:'')+' từ PDF. Kiểm tra lại ở bảng WPS.','ok',6000);log(`WPS từ PDF ${res.fname}: thêm ${a}, cập nhật ${u}.`);return}
  }
}
async function wpsPdfEditExisting(ex,d,res){
  const o=wpsPdfStrip(d,res.fname),m={};
  ['rev','process','pqr','std','base','fillet','pos','aws','brand','remarks'].forEach(k=>{if(o[k])m[k]=o[k]});if(o.groove[0]!=null||o.groove[1]!=null)m.groove=o.groove;if(o.grooveTxt)m.grooveTxt=o.grooveTxt;if(d._raw.od)m.odRange=o.odRange;if(o.groups.length)m.groups=o.groups;m.src=o.src;
  m._note=wpsPdfNote(d,res);return wpsDialog('edit',ex.no,m);
}
Object.assign(window,{wpsPdfPick,wpsPdfLoad,wpsPdfParse,wpsPdfItems,wpsPdfRange,wpsPdfGroups});
