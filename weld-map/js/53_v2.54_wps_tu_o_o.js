/* ===== v2.54: LẤY WPS CỦA JOB TỪ Ổ O: (yêu cầu của người dùng, 12/2026) =====
   "vào ổ O: lấy WPS của Job đó, tự đọc xong tự động gán vào Weld Map".
   - Ổ O: chỉ ĐỌC (quyền thư mục xin ở chế độ 'read', không có lệnh ghi). Dùng chung thư mục đã chọn ở trang Đọc ổ O: (IndexedDB 'o-job').
   - Tìm PDF có chữ WPS trong tên (hoặc nằm trong thư mục tên WPS) của thư mục AL, chỉ lấy đúng JEN đang vẽ hoặc tài liệu chung, bản REV mới nhất.
   - Đọc được: danh mục WPS dạng bảng, WPS lẻ, và tập nhiều WPS theo mẫu ALPHA ECC (trang có "WPS No./ WPS số …", bỏ trang PQR).
   - Thêm vào danh mục rồi điền cho mối hàn chưa có WPS hoặc WPS do máy điền. WPS chọn tay giữ nguyên. Ô máy điền vẫn cam, chờ Xác nhận.
   - WPS piping không gán cho bản vẽ kết cấu và ngược lại. Bản scan không có chữ thì báo tên tệp, không đoán. */
const flatO=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').replace(/_/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
/* ---- 1) đọc tập WPS theo mẫu ALPHA ECC (tên riêng: wpsFormParse là hàm của v2.34, dùng cho nút Thêm WPS từ PDF) ---- */
function wpsFormAl(items){
  const L=wpsPdfLines(items),by=new Map(),warn=[],all=[...new Set(L.map(l=>l.p))];let cur=null;
  all.forEach(p=>{const T=L.filter(l=>l.p===p),s=T.map(l=>l.s).join('\n');if(/PROCEDURE\s+QUALIFICATION\s+RECORD/i.test(s)){cur=null;return}
    const m=/WPS\s*No\.?\s*(?:\/\s*WPS\s*s\S{1,2})?\s*[:.]?\s*([A-Z0-9][A-Z0-9.\/]*(?:\s?-\s?[A-Z0-9.\/]+)*)/i.exec(s);if(!m||!/Welding\s+Procedure\s+Specification/i.test(s)||!/\d/.test(m[1]))return;
    const no=wpsPdfNorm(m[1]);if(!by.has(no))by.set(no,{no,p,T:[]});by.get(no).T.push(...T)});
  const NM=/\b(GTAW|GMAW|FCAW(?:-[GS]{1,2})?|SMAW|SAW|PAW)\b/g,val=(T,re)=>{for(const l of T){const m=re.exec(l.s);if(m&&m[1]!=null){const v=m[1].replace(/^[\s:.\-–]+(?=\S)/,'').trim();if(v&&!/^[-–]+$/.test(v))return v}}return ''};
  const rows=[...by.values()].map(({no,p,T})=>{
    /* mục 1 (kim loại cơ bản) nằm trước mục 2: dải chiều dày lấy ở đây, không lấy chiều dày kim loại mối hàn ở mục 2 */
    const i2=T.findIndex(l=>/^\s*2\.\s*FILLER/i.test(l.s)),b=i2>0?T.slice(0,i2):T,rest=i2>0?T.slice(i2):T;
    const proc=val(T,/Welding\s*process(?:\(es\))?\s*(?:\/\s*Quá trình hàn)?\s*(.+)$/i),pn=[...new Set((proc.split(/WPQR|PQR/i)[0].match(NM)||[]))];
    const pq=val(T,/(?:WPQR|PQR)\s*No\.?\s*(?:\/\s*(?:WPQR|PQR)\s*s\S{1,2})?\s*[:.]?\s*(.+)$/i),pqrs=[...new Set((pq.match(/P?W?PQR-?[A-Z0-9][A-Z0-9-]*/gi)||[]))];
    const pg=val(b,/P\s*&\s*Gr\.?-?\s*No\.?\s*(?:\/[^0-9]*?được hàn)?\s*(.+)$/i),sp=val(b,/(?:Or\s*)?Spec\.?-?\s*grade\s*(?:\/[^/]*?được hàn)?\s*[:.]?\s*(.+)$/i);
    const gr=val(b,/\+?\s*Groove\s*(?:\/\s*khi hàn ngấu)?\s*[:.]?\s*(.+)$/i),fi=val(b,/\+?\s*Fillet\s*(?:\/\s*khi hàn góc)?\s*[:.]?\s*(.+)$/i),od=val(b,/(?:Pipe\s*O\.?\s*D\.?|Outside\s*diameter|O\.\s*D\.|Đường kính (?:ngoài|ống))[^\d≥≤<>UuAa]*(.+)$/i);
    const pgv=val(rest,/Groove\s*\/\s*Cho mối hàn ngấu\s*(.+)$/i),pfv=val(rest,/Fillet\s*\/\s*Cho mối hàn góc\s*(.+)$/i),aws=val(rest,/Spec\.?\s*&\s*Class\.?\s*(?:\/\s*Mác vật liệu hàn)?\s*[:.]?\s*(.+)$/i),br=val(rest,/Brand\s*name\s*(?:\/\s*Tên của vật liệu hàn)?\s*[:.]?\s*(.+)$/i);
    const rec=wpsPdfRow({no,rev:val(T,/Rev\.?\s*No\.?\s*(?:\/\s*L\.p\.h\s*s\S{1,2})?\s*[:.]?\s*([0-9A-Z]{1,3})\b/i),proc:pn.join(' + '),pqr:pqrs.join(' & '),std:val(T,/^\s*Code\s*(?:\/\s*Tiêu chuẩn)?\s*[:.]?\s*(.+)$/i),
      base:wpsPdfClean([pg,sp].filter(Boolean).join('; ')),groove:gr.replace(/\bmm\b.*$/,'').trim(),fillet:wpsPdfClean(fi),od:od.replace(/\bmm\b.*$/,'').trim(),pos:[pgv&&'Groove '+wpsPdfClean(pgv),pfv&&'Fillet '+wpsPdfClean(pfv)].filter(Boolean).join(' / '),aws:wpsPdfClean(aws),brand:wpsPdfClean(br),rem:''},p,'');
    return rec});
  return {kind:'form',rows,warn};
}
/* một tệp có thể vừa có danh mục vừa có WPS chi tiết: đọc cả hai, ghép theo số WPS */
async function wpsReadAny(bytes,fname){
  const items=await wpsPdfItems(bytes),n=new Set(items.map(t=>t.p)).size;if(items.length<20)return {scan:true,rows:[]};
  const f=wpsFormAl(items),fp=new Set();items.forEach(t=>{if(/Welding\s+Procedure\s+Specification|QUALIFICATION\s+RECORD/i.test(t.s))fp.add(t.p)}); // trang mẫu WPS, PQR không phải danh mục
  const t=wpsPdfTable(items.filter(x=>!fp.has(x.p))),out=[];t.rows=t.rows.filter(x=>/^[A-Z0-9][A-Z0-9.-]*$/.test(x.no)&&/\d/.test(x.no));
  const f34=wpsPdfParse(items).rows.filter(r=>r._form&&/^[A-Z0-9][A-Z0-9.-]*$/.test(r.no)&&WPS_NO_OK.test(r.no)); // trang WPS chi tiết song ngữ (v2.34)
  t.rows.concat(f34,f.rows).forEach(r=>{const o=out.find(x=>x.no===r.no);if(o)wpsMergeRow(o,r);else out.push(r)});
  if(!out.length){const s=wpsPdfSingle(items);if(s.rows.length&&s.rows[0].process)out.push(...s.rows)}
  out.forEach(r=>{r._f=fname});return {rows:out,scan:false,pages:n};
}
function wpsMergeRow(o,r){['rev','process','pqr','std','base','fillet','pos','aws','brand','remarks'].forEach(k=>{if(!o[k]&&r[k])o[k]=r[k]});if(o.groove[0]==null&&o.groove[1]==null&&(r.groove[0]!=null||r.groove[1]!=null)){o.groove=r.groove;o._raw.groove=r._raw.groove}if(!o._raw.od&&r._raw.od){o.odRange=r.odRange;o.od=r.od;o._raw.od=r._raw.od}if(!o.groups.length&&r.groups.length)o.groups=r.groups;
  o._miss=o._miss.filter(m=>!(/^Process/.test(m)&&o.process||/^Groove/.test(m)&&(o.groove[0]!=null||o.groove[1]!=null)||/^Nhóm/.test(m)&&o.groups.length));o._blank=o._blank.filter(m=>!({Rev:o.rev,PQR:o.pqr,Standard:o.std,Position:o.pos,'AWS class':o.aws}[m]))}
/* piping hay kết cấu: theo mục trong danh mục, rồi số WPS (P01 / S01), rồi tiêu chuẩn. Không rõ thì để trống (dùng được cho cả hai) */
function wpsKind(d){const s=flatO(d._sec);if(/pip|ong|tubing/.test(s))return 'pp';if(/struct|ket cau/.test(s))return 'st';const m=/WPS-?([PS])-?\d/i.exec(d.no);if(m)return m[1].toUpperCase()==='P'?'pp':'st';if(/B31|orbital/i.test(d.std+' '+d.base))return 'pp';if(/AWS\s*D1/i.test(d.std))return 'st';return ''}
function wpsDwgKind(){const t=String((S.drawing.fileName||'')+' '+(S.drawing.title||'')+' '+(S.drawing.no||'')).replace(/[_-]/g,' ');
  /* "PIPE AND SADDLE SUPPORT", "PIPE RACK FRAME"… là bản vẽ kết cấu dù có chữ PIPE */
  if(/\bD(ES|FS|FB)\b|SUPP?[OR]{2,3}T|SADDLE|STRUCT|FRAME|RACK|PLATFORM|HANDRAIL|LADDER|ENCLOSURE|TANK/i.test(t))return 'st';return /\bPP\b|\bDFP\b|PIP(E|ING)|\bISO\b|SPOOL|TUBING/i.test(t)?'pp':'st'}

/* ---- 2) tìm tệp WPS trong thư mục Job ---- */
const jensOf=s=>{const o=[],t=String(s||'').replace(/_/g,' ');let m;const re=/JEN[\s-]*(\d{4})((?:\s*[-,&+]\s*(?:JEN[\s-]*)?\d{4}(?!\d))*)/gi;while((m=re.exec(t))){const a=[+m[1]];(m[2].match(/([-,&+])\s*(?:JEN[\s-]*)?(\d{4})/gi)||[]).forEach(x=>{const n=+x.match(/\d{4}/)[0],pr=a[a.length-1];if(/^-/.test(x.trim())&&n>pr&&n-pr<=30)for(let i=pr+1;i<=n;i++)a.push(i);else a.push(n)});a.forEach(n=>{if(!o.includes(n))o.push(n)})}return o};
const alOf=s=>(/AL[\s_-]*(\d{4})(?!\d)/i.exec(String(s||''))||[])[1]||'';
const oDocKey=n=>flatO(n).replace(/\.pdf$/,'').replace(/\brev(ision)?\.?\s*[0-9a-z]{1,2}\b|\b0\d\b|\bcode\s*\d\b|\(\d+\)|\bsigned\b|\bapproved\b/g,' ').replace(/[^a-z0-9]+/g,' ').trim();
const oRev=n=>{const m=/rev(?:ision)?\.?\s*([0-9a-z]{1,2})\b/i.exec(String(n).replace(/_/g,' '))||/_(0\d)(?=_|\.)/.exec(n);return m?(/^\d+$/.test(m[1])?+m[1]+100:m[1].toUpperCase().charCodeAt(0)-64):0};
/** files: [{p: 'AL-…\\thư mục\\tên.pdf', m: ngày sửa}] → tệp WPS nên đọc, bản mới nhất của từng tài liệu */
function wpsPickFiles(files,al,jen){
  const C=[];files.forEach(f=>{const parts=f.p.split('\\'),name=parts[parts.length-1],top=parts[0];if(!/\.pdf$/i.test(name)||(al&&alOf(top)!==al))return;
    const n=flatO(name),dir=flatO(parts.slice(1,-1).join('\\')),last=flatO(parts.length>2?parts[parts.length-2]:'');if(/(^|\\)\s*(old|superseded|void|archive|bak|backup)/.test(dir))return;
    const own=/\bwps(s|es)?\b|wps-|welding procedure|quy trinh han/.test(n),bad=/weld ?map|\bwm\b|cutting|\bct\b|welder|tho han|\bwqt\b|\bdim\b|\bafc\b|\bndt\b|drawing|transmittal|submitdocument|\bmpp\b|request|yeu cau|ban ve/.test(n.replace(/\bwps\b/g,''));
    let sc=own?(/\bwqt\b|request|yeu cau|\btest\b|\brq\b|submitdocument/.test(n)?1:3):/\bwps\b/.test(last)&&!bad?1:0;if(!sc)return;
    const J=jensOf(name).length?jensOf(name):jensOf(parts.slice(1).join(' '));const okJ=!jen||!J.length||J.includes(+jen);C.push({p:f.p,name,m:f.m||0,sc,J,okJ,k:oDocKey(name)})});
  const best=new Map();C.filter(c=>c.okJ).forEach(c=>{const o=best.get(c.k);if(!o||c.sc>o.sc||(c.sc===o.sc&&(oRev(c.name)>oRev(o.name)||(oRev(c.name)===oRev(o.name)&&c.m>o.m))))best.set(c.k,c)});
  const L=[...best.values()].sort((a,b)=>b.sc-a.sc||(b.J.length>0)-(a.J.length>0)||b.m-a.m),top=L.length?L[0].sc:0;L.forEach(c=>{c.on=c.sc===top&&(top>1||/\bpr[ -]?\d|procedure|quy trinh/.test(flatO(c.name)))});return L;
}

/* ---- 3) ổ O: chỉ đọc ---- */
const OD={root:null};
function oDb(){return new Promise((ok,no)=>{const r=indexedDB.open('o-job',1);r.onupgradeneeded=()=>r.result.createObjectStore('h');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
const oGet=k=>oDb().then(d=>new Promise(ok=>{const q=d.transaction('h').objectStore('h').get(k);q.onsuccess=()=>{d.close();ok(q.result||null)};q.onerror=()=>{d.close();ok(null)}})).catch(()=>null);
const oPut=(k,v)=>oDb().then(d=>new Promise(ok=>{const t=d.transaction('h','readwrite');t.objectStore('h').put(v,k);t.oncomplete=()=>{d.close();ok()};t.onerror=()=>{d.close();ok()}})).catch(()=>{});
/** Thư mục gốc các Job. ask=true: được hỏi người dùng (phải gọi từ một lần bấm). */
async function oRoot(askUser){
  if(OD.root)return OD.root;const h=await oGet('root');
  if(h){let p=await h.queryPermission({mode:'read'});if(p!=='granted'&&askUser)p=await h.requestPermission({mode:'read'});if(p==='granted')return OD.root=h;if(!askUser)return null;throw new Error('chưa được phép xem thư mục trên ổ O:')}
  if(!askUser)return null;if(typeof window.showDirectoryPicker!=='function')throw new Error('trình duyệt này không mở được thư mục. Dùng Chrome hoặc Edge trên máy tính công ty.');
  const n=await window.showDirectoryPicker({id:'ongoing',mode:'read'});await oPut('root',n);return OD.root=n;
}
async function oTops(root){const L=[];for await(const e of root.values())if(e.kind==='directory'&&alOf(e.name))L.push(e.name);return L.sort((a,b)=>b.localeCompare(a,'en',{numeric:true}))}
/** Mọi PDF trong thư mục một AL. Thư mục có tên liên quan quy trình hàn được xem trước. */
async function oWalk(root,top,say){
  const out=[],st=[[await root.getDirectoryHandle(top),top,0]];let n=0;const pr=s=>/wps|welding|quy trinh|procedure|phat hanh|tai lieu|qc|transmittal/.test(flatO(s))?1:0;
  while(st.length&&n<40000){const [d,p,k]=st.pop(),sub=[];try{for await(const e of d.values()){n++;if(n%400===0&&say)say(n,out.length);if(e.kind==='directory'){if(k<7&&!/^(\.|\$|~|old|superseded|backup|bak|archive|void)/i.test(e.name))sub.push([e,p+'\\'+e.name,k+1])}else if(/\.pdf$/i.test(e.name)&&!/^~\$/.test(e.name))out.push({p:p+'\\'+e.name,m:0,h:e})}}catch(x){}
    sub.sort((a,b)=>pr(a[1])-pr(b[1]));st.push(...sub)}
  return {files:out,cut:st.length>0};
}
async function oFile(root,path){const a=path.split('\\');let d=root;for(let i=0;i<a.length-1;i++)d=await d.getDirectoryHandle(a[i]);return (await d.getFileHandle(a[a.length-1])).getFile()}
/* danh sách tệp của lần quét gần nhất ở trang Đọc ổ O: dùng lại cho nhanh */
async function oSnap(){const s=await oGet('aepa-snap');if(!s||!s.files||!OD.root||s.root!==OD.root.name||Date.now()-s.at>3*864e5)return null;return {at:s.at,files:Object.keys(s.files).map(p=>({p,m:s.files[p][1]||0}))}}
/* tên Job đang mở trong Kho Job */
function oCurJob(){const id=localStorage.getItem('fabtools-curjob');return new Promise(ok=>{if(!id)return ok('');let q;try{q=indexedDB.open('fabtools-jobs')}catch(e){return ok('')}q.onupgradeneeded=()=>{try{q.transaction.abort()}catch(e){}};q.onerror=()=>ok('');q.onsuccess=()=>{const d=q.result;try{const g=d.transaction('jobs').objectStore('jobs').get(id);g.onsuccess=()=>{d.close();ok((g.result||{}).name||'')};g.onerror=()=>{d.close();ok('')}}catch(e){d.close();ok('')}}})}
/** AL và JEN của bản vẽ đang mở: tên tệp, số bản vẽ, Job đang mở; chỉ có JEN thì tra trong tên thư mục */
async function oJobGuess(tops,files){
  const src=[S.drawing.fileName,S.drawing.no,S.weldMap&&S.weldMap.no].join(' '),jen=(jensOf(src)[0]||'')+'';let al=alOf(src);
  if(!al&&jen){const c={};tops.forEach(t=>{if(jensOf(t).includes(+jen))c[alOf(t)]=1e6});(files||[]).forEach(f=>{const t=f.p.split('\\');if(jensOf(t.slice(1).join(' ')).includes(+jen))c[alOf(t[0])]=(c[alOf(t[0])]||0)+1});
    if(!Object.keys(c).length&&OD.root)for(const t of tops){try{for await(const e of (await OD.root.getDirectoryHandle(t)).values())if(jensOf(e.name).includes(+jen))c[alOf(t)]=(c[alOf(t)]||0)+1}catch(x){}}
    al=Object.keys(c).sort((a,b)=>c[b]-c[a])[0]||''}
  if(!al)al=alOf(await oCurJob());return {al,jen};
}

/* ---- 4) thêm vào danh mục và gán ---- */
const WO_KEY='wm-wps-o';const woMem=()=>{try{return JSON.parse(localStorage.getItem(WO_KEY)||'{}')||{}}catch(e){return {}}};
/** Điền WPS trong danh sách `mine` cho mối hàn chưa có WPS hoặc WPS do máy điền; WPS chọn tay giữ nguyên */
function wpsFillBy(mine){
  /* chỉ WPS của Job này được dùng để điền; WPS khác vẫn nằm trong danh mục */
  const c=wpsAutoCfg(),old=(c.order||[]).filter(n=>mine.includes(n));c.order=old.concat(mine.filter(n=>!old.includes(n)));c.off=S.wpsDb.map(d=>d.no).filter(n=>!mine.includes(n));c.live=true;
  let done=0,keep=0;const none=[];S.welds.forEach(w=>{if(w.wps&&!w.wpsAuto){keep++;return}const r=wpsAutoEval(w,c);if(r.pick.length){wpsAutoSet(w,r.pick);done++}else{if(w.wpsAuto)wpsAutoSet(w,[]);none.push({w,why:wpsWhyTxt(r)})}});
  return {done,keep,none};
}
function wpsApplyJob(rows,kind,al){
  pushUndo();let add=0,upd=0;const mine=[];
  rows.forEach(d=>{const o=wpsPdfStrip(d,d._f),ex=S.wpsDb.find(x=>wpsPdfNorm(x.no)===d.no);const kd=wpsKind(d);if(!kd||kd===kind)mine.push(ex?ex.no:o.no);
    if(!ex){S.wpsDb.push(o);add++;return}
    /* cùng một tài liệu đã đọc trước đó: chỉ điền ô trống, giữ ô bạn đã sửa tay */
    const same=ex.user&&wpsDoc(ex)&&oDocKey(wpsDoc(ex))===oDocKey(d._f||'')&&oRev(wpsDoc(ex))===oRev(d._f||''),put=(k,has)=>has&&(!same||ex[k]==null||ex[k]===''||(Array.isArray(ex[k])&&!ex[k].some(x=>x!=null&&x!=='')));
    ['rev','process','pqr','std','base','fillet','pos','aws','brand','remarks'].forEach(k=>{if(put(k,o[k]))ex[k]=o[k]});if(put('groove',o.groove[0]!=null||o.groove[1]!=null)){ex.groove=o.groove;if(o.grooveTxt)ex.grooveTxt=o.grooveTxt}if(d._raw.od&&(!same||!ex.od)){ex.odRange=o.odRange;ex.od=o.od}if(put('groups',o.groups.length))ex.groups=o.groups;ex.src=o.src;ex.user=true;upd++});
  const {done,keep,none}=wpsFillBy(mine);
  refreshAll();log(`WPS từ ổ O: AL-${al}: thêm ${add}, cập nhật ${upd}; điền ${done} mối hàn, ${none.length} mối chưa có WPS hợp lệ, giữ ${keep} mối chọn tay.`,'OK');return {add,upd,done,keep,none,mine};
}
/* WPS ghi rõ không dùng cho mối góc thì không điền cho mối góc */
wpsAutoEval=(o=>function(w){const r=o.apply(this,arguments);if(/Fillet/.test(w.jointType||'')){r.rows.forEach(x=>{const d=S.wpsDb.find(y=>y.no===x.no);if(d&&/not\s*(qualified|applicable)|^n\/?a$/i.test(String(d.fillet||'').trim()))x.why.push('WPS không dùng cho mối fillet')});r.pick=r.rows.filter(x=>!x.why.length).map(x=>x.no).slice(0,wpsAutoN(arguments[1]||wpsAutoCfg()))}return r})(wpsAutoEval);
async function wpsReadList(root,L,say){const rows=[],scan=[],bad=[];
  for(let i=0;i<L.length;i++){say&&say(i+1,L.length,L[i].name);try{const f=L[i].h?await L[i].h.getFile():await oFile(root,L[i].p),r=await wpsReadAny(new Uint8Array(await f.arrayBuffer()),L[i].name);L[i].m=L[i].m||f.lastModified;if(r.scan)scan.push(L[i].name);else if(!r.rows.length)bad.push(L[i].name);r.rows.forEach(x=>{x._m=L[i].m;const o=rows.find(y=>y.no===x.no);if(!o)rows.push(x);else if((oRev(x.rev?'rev '+x.rev:'')||0)>(oRev(o.rev?'rev '+o.rev:'')||0)){wpsMergeRow(x,o);rows[rows.indexOf(o)]=x}else wpsMergeRow(o,x)})}catch(e){console.error(e);bad.push(L[i].name+' ('+(e.message||e)+')')}}
  return {rows,scan,bad}}
function wpsJobResult(R,A,al,kind){
  const e=s=>s?esc(s):'<span class="muted">–</span>',rows=R.rows.map(d=>{const k=wpsKind(d),use=A.mine.some(n=>wpsPdfNorm(n)===d.no);return `<tr${use?'':' style="opacity:.6"'}><td><b>${esc(d.no)}</b></td><td>${e(d.rev)}</td><td>${e(d.process)}</td><td>${e(d.base)}${d.groups.length?` → <b>${esc(d.groups.join(', '))}</b>`:''}</td><td>${esc(wpsGrooveHien({groove:d.groove,grooveTxt:d._raw.groove}))}</td><td>${e(d.fillet)}</td><td>${k==='pp'?'Piping':k==='st'?'Kết cấu':'Chung'}${use?'':', không dùng cho bản vẽ này'}</td><td class="small">${esc(d._f)}</td><td class="small" style="color:var(--warn)">${esc(d._miss.join(', '))}</td></tr>`}).join('');
  return ask('WPS của AL-'+al+' đã vào Weld Map',`<p><b>${R.rows.length} WPS</b> đọc được (thêm ${A.add}, cập nhật ${A.upd}). Đã điền <b>${A.done}</b> mối hàn${A.keep?`, giữ nguyên ${A.keep} mối bạn chọn tay`:''}${A.none.length?`, <b style="color:var(--warn)">${A.none.length} mối chưa có WPS hợp lệ</b>`:''}.${S.welds.length?' Ô máy điền có màu cam, bạn kiểm rồi bấm Xác nhận.':' Bản vẽ chưa có mối hàn: mối nào thêm sau sẽ tự có WPS.'}</p>
   <div class="tw" style="max-height:38vh"><table class="mini"><thead><tr><th>WPS No.</th><th>Rev</th><th>Process</th><th>Base metal → nhóm</th><th>Groove</th><th>Fillet</th><th>Dùng cho</th><th>Tệp</th><th>Chưa đọc được</th></tr></thead><tbody>${rows}</tbody></table></div>
   ${A.none.length?`<p class="small" style="margin-top:8px"><b>Mối chưa có WPS:</b> ${A.none.slice(0,12).map(x=>esc(x.w.id+': '+(x.why||'không có WPS hợp lệ'))).join('<br>')}${A.none.length>12?'<br>và '+(A.none.length-12)+' mối nữa':''}</p>`:''}
   ${R.scan.length?`<p class="small" style="color:var(--warn)">Bản scan, không có chữ để đọc: ${esc(R.scan.join('; '))}. Nhập các WPS này bằng + Thêm WPS.</p>`:''}${R.bad.length?`<p class="small" style="color:var(--warn)">Không thấy WPS trong: ${esc(R.bad.join('; '))}</p>`:''}`,[{label:'Đóng',cls:'pri',value:null}],true)}
async function wpsFromO(){
  let root;try{root=await oRoot(true)}catch(e){if(e&&e.name==='AbortError')return;return toast('Không mở được ổ O: '+(e.message||e),'err',8000)}
  try{
    prog(.1,'Đang xem các Job trên ổ O:…');const tops=await oTops(root),snap=await oSnap();prog(0);if(!tops.length)return toast('Thư mục '+root.name+' không có thư mục AL nào. Chọn đúng thư mục 1. ON-GOING PROJECTS ở trang Đọc ổ O:.','warn',9000);
    const g=await oJobGuess(tops,snap&&snap.files),st={al:g.al,jen:g.jen,kind:wpsDwgKind(),L:[],busy:false,from:''};
    const scan=async(top,force)=>{const box=$('woL');if(!box)return;st.busy=true;box.innerHTML='<span class="muted">Đang tìm tệp WPS…</span>';let F=null;
      if(!force&&snap&&snap.files.some(f=>f.p.startsWith(top+'\\'))){F=snap.files.filter(f=>f.p.startsWith(top+'\\'));st.from='theo lần quét '+new Date(snap.at).toLocaleString('vi-VN')}
      let L=F?wpsPickFiles(F,alOf(top),st.jen):[];if(!L.length){const r=await oWalk(root,top,(n,k)=>{if($('woL'))$('woL').innerHTML=`<span class="muted">Đang tìm tệp WPS… đã xem ${n} mục</span>`});L=wpsPickFiles(r.files,alOf(top),st.jen);for(const c of L){const f=r.files.find(x=>x.p===c.p);c.h=f.h}st.from=r.cut?'thư mục quá lớn, chỉ xem 40.000 mục đầu':''}
      const mem=woMem()[alOf(top)];if(mem&&mem.keys){const on=L.some(c=>mem.keys.includes(c.k));if(on)L.forEach(c=>{c.on=mem.keys.includes(c.k)})}st.L=L;st.busy=false;draw()};
    const draw=()=>{const b=$('woL');if(!b)return;b.innerHTML=st.L.length?`<div class="small muted">${st.L.length} tài liệu WPS, mỗi tài liệu lấy REV mới nhất${st.from?', '+esc(st.from):''}.</div><div class="tw" style="max-height:34vh"><table class="mini"><tbody>${st.L.map((c,i)=>`<tr><td><input type="checkbox" data-wo="${i}" ${c.on?'checked':''}></td><td><b>${esc(c.name)}</b><div class="small muted">${esc(c.p.split('\\').slice(1,-1).join(' \\ '))}</div></td><td class="small">${c.m?new Date(c.m).toLocaleDateString('vi-VN'):''}</td></tr>`).join('')}</tbody></table></div>`:`<p style="color:var(--warn)">Không thấy tệp WPS nào${st.jen?' của JEN'+esc(st.jen)+' hay tài liệu chung':''} trong thư mục này. Chọn AL khác, hoặc dùng <b>Thêm WPS từ PDF</b>.</p>`;
      b.querySelectorAll('[data-wo]').forEach(x=>x.onchange=()=>{st.L[+x.dataset.wo].on=x.checked})};
    const cur=tops.find(t=>alOf(t)===st.al)||'';
    const p=ask('Lấy WPS của Job từ ổ O:',`<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:end"><label>Job<br><select id="woT"><option value="">Chọn AL</option>${tops.map(t=>`<option ${t===cur?'selected':''} value="${esc(t)}">${esc(t)}</option>`).join('')}</select></label><label>JEN<br><input id="woJ" value="${esc(st.jen)}" placeholder="mọi JEN" style="width:90px"></label><label>Bản vẽ này là<br><select id="woK"><option value="st" ${st.kind==='st'?'selected':''}>Kết cấu</option><option value="pp" ${st.kind==='pp'?'selected':''}>Piping</option></select></label><button class="sm" id="woR">Tìm lại trên ổ O:</button></div><div id="woL" style="margin-top:10px"></div><p class="small muted" style="margin-top:8px">Chỉ đọc, không ghi gì lên ổ O:. WPS bạn đã chọn tay cho mối hàn được giữ nguyên.</p>`,
      [{label:'Hủy',value:null},{label:'Đọc và gán vào mối hàn',cls:'pri',value:b=>{if(st.busy){toast('Đang tìm tệp, chờ một chút.','warn');return false}const L=st.L.filter(c=>c.on);if(!L.length){toast('Chưa có tệp WPS nào được chọn.','warn');return false}return {L,al:alOf($('woT').value),kind:$('woK').value}}}],true);
    const err=e=>{st.busy=false;if($('woL'))$('woL').innerHTML='<p style="color:var(--err)">Không đọc được thư mục: '+esc(e.message||e)+'</p>'};
    setTimeout(()=>{if(!$('woT'))return;const go=f=>{const t=$('woT').value;st.jen=($('woJ').value.match(/\d{4}/)||[''])[0];if(t)scan(t,f).catch(err);else{st.L=[];$('woL').innerHTML='<span class="muted">Chọn AL để tìm WPS.</span>'}};$('woT').onchange=()=>go();$('woJ').onchange=()=>go();$('woR').onclick=()=>go(true);go()},30);
    const v=await p;if(!v)return;
    const R=await wpsReadList(root,v.L,(i,n,nm)=>prog(i/(n+1),'Đang đọc WPS '+i+'/'+n+': '+nm));prog(0);
    if(!R.rows.length)return ask('Chưa đọc được WPS',`<p>Không đọc được WPS nào từ ${v.L.length} tệp.</p>${R.scan.length?`<p>Bản scan không có chữ: ${esc(R.scan.join('; '))}</p>`:''}${R.bad.length?`<p>Không thấy số WPS: ${esc(R.bad.join('; '))}</p>`:''}<p>Dùng <b>+ Thêm WPS</b> để nhập tay các WPS này.</p>`,[{label:'Đóng',value:null}]);
    const A=wpsApplyJob(R.rows,v.kind,v.al),M=woMem();M[v.al]={keys:v.L.map(c=>c.k),at:Date.now()};try{localStorage.setItem(WO_KEY,JSON.stringify(M))}catch(e){}
    return wpsJobResult(R,A,v.al,v.kind);
  }catch(e){prog(0);console.error(e);toast('Không lấy được WPS từ ổ O: '+(e&&e.name==='NotFoundError'?'máy đang mất kết nối ổ mạng hoặc thư mục đã đổi tên':e.message||e),'err',9000)}
}
/* Mở bản vẽ mới của Job đã lấy WPS một lần: tự đọc lại WPS (REV mới nhất) và gán, không phải bấm */
async function wpsAutoFromO(){
  const root=await oRoot(false).catch(()=>null);if(!root)return;const M=woMem();if(!Object.keys(M).length&&!alOf(S.drawing.fileName)&&!jensOf(S.drawing.fileName).length)return;
  const snap=await oSnap(),tops=await oTops(root),g=await oJobGuess(tops,snap&&snap.files);if(!g.al)return;const top=tops.find(t=>alOf(t)===g.al),mem=M[g.al];if(!top)return;
  if(!mem)return toast(`Bản vẽ của AL-${g.al}. Bấm 📂 WPS của Job từ ổ O: ở bước B để lấy WPS và gán vào mối hàn.`,'ok',8000);
  const name=S.drawing.fileName;let F=snap&&snap.files.some(f=>f.p.startsWith(top+'\\'))?snap.files.filter(f=>f.p.startsWith(top+'\\')):null,L=F?wpsPickFiles(F,g.al,g.jen):[];if(!L.some(c=>mem.keys.includes(c.k))){const r=await oWalk(root,top);L=wpsPickFiles(r.files,g.al,g.jen);L.forEach(c=>{c.h=r.files.find(x=>x.p===c.p).h})}
  L=L.filter(c=>mem.keys.includes(c.k));if(!L.length)return toast(`Không thấy lại tệp WPS của AL-${g.al} trên ổ O:. Bấm 📂 WPS của Job từ ổ O: ở bước B để chọn.`,'warn',8000);
  const R=await wpsReadList(root,L);if(!R.rows.length||S.drawing.fileName!==name)return;const A=wpsApplyJob(R.rows,wpsDwgKind(),g.al);toast(`Đã lấy ${R.rows.length} WPS của AL-${g.al} từ ổ O:${S.welds.length?`, điền ${A.done} mối hàn (ô cam, chờ bạn xác nhận)`:'. Mối hàn thêm sau sẽ tự có WPS'}.`,'ok',9000);
}
afcOpenNew=(o=>async function(){const r=await o.apply(this,arguments);if(pdfDoc)wpsAutoFromO().catch(e=>{console.error(e);log('Không tự lấy được WPS từ ổ O: '+(e.message||e),'WARN')});return r})(afcOpenNew);window.afcOpenNew=afcOpenNew;
renderB=(o=>function(){const r=o.apply(this,arguments);try{const p=$('bWpsPdf');if(p&&!$('bWpsO')){p.insertAdjacentHTML('beforebegin','<button class="pri" id="bWpsO" title="Tìm WPS của Job trên ổ O: (chỉ đọc), đọc rồi gán vào mối hàn">📂 WPS của Job từ ổ O:</button> ');$('bWpsO').onclick=()=>wpsFromO()}}catch(e){console.error(e)}return r})(renderB);
Object.assign(window,{wpsFormAl,wpsReadAny,wpsPickFiles,wpsFromO,wpsApplyJob,wpsAutoFromO,wpsKind});
