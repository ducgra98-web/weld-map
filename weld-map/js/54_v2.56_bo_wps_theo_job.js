/* ===== v2.56: CHỌN / NHẬN DIỆN BỘ WPS CÓ SẴN CỦA JOB ĐANG LÀM (yêu cầu của người dùng, 12/2026) =====
   - Bộ WPS có sẵn lấy từ: Weld Map đã lưu trong Kho Job (máy này và Kho Job chung, chỉ đọc phần đầu tệp, không tải cả bản vẽ),
     và các bộ đã nạp trên máy này (từ PDF, từ ổ O:, nhập tay). Không có dữ liệu Job nào nằm trong mã của trang.
   - Nhận Job theo số AL, JEN trong tên bản vẽ; chỉ có JEN thì tra trong Kho Job; không có thì lấy Job đang mở. Người dùng đổi được.
   - Mở bản vẽ mới mà danh mục đang là WPS của Job khác: tự đổi sang bộ của Job này nếu có. Dự án đã có mối hàn thì không tự đổi, chỉ báo.
   - Đổi bộ: WPS chọn tay ở mối hàn giữ nguyên (và giữ lại trong danh mục); ô máy điền vẫn cam, chờ Xác nhận. Ctrl+Z hoàn tác. */
const WS={sets:null,jobs:[],err:'',busy:null,al:'',jen:'',why:'',pick:''};
const WPS_BASE_AL='5627',WPS_BASE_SRC='AL-5627-JEN 2062-2068-PR-01 Rev.02, Section B (For Structure)';
const wpsIsBase=d=>!d.user&&WPS_DB_DEFAULT.some(x=>x.no===d.no);
/** tên tài liệu nguồn của một WPS: "PDF: ABC.pdf, trang 4; …" → "ABC.pdf" */
function wpsDoc(d){const m=/^PDF:\s*(.+?\.pdf)\s*(?:,|$)/i.exec(String(d&&d.src||''));return m?m[1]:''}
/** AL có nhiều WPS nhất trong một danh mục */
function wpsMainAl(rows){const c={};(rows||[]).forEach(d=>{const a=alOf(d.no);if(a)c[a]=(c[a]||0)+1});return Object.keys(c).sort((a,b)=>c[b]-c[a])[0]||''}
const wpsLack=d=>[!d.process&&'Process',!d.std&&'Standard',!wpsGrooveCo(d)&&'Groove',!(d.groups||[]).length&&'nhóm vật liệu'].filter(Boolean);
const WPS_FLD=['no','rev','process','pqr','std','base','groups','groove','fillet','od','odRange','pos','aws','brand','remarks'];
/** bản đã đọc từ PDF trước đây còn dính chữ quanh giá trị ("FCAW W", "Mối hàn ngấu hoàn toàn ≥ 600 mm"): gỡ ra, không thêm giá trị nào */
function wpsClean(d){const x=clone(d),cut=s=>String(s||'').replace(/^.*?(?:hoàn\s*toàn|hàn\s*góc|một\s*phần)\s*(?=[≥≤<>\d]|all|un|n\/a|not)/i,'').trim();x.process=String(x.process||'').replace(/\s+W$/,'');
  if(/hoàn\s*toàn|hàn\s*góc/i.test(x.fillet||''))x.fillet=cut(x.fillet);if(/hoàn\s*toàn|hàn\s*góc/i.test(x.od||'')){const r=wpsOdParse(cut(x.od));if(r[0]!=null||r[1]!=null){x.odRange=r;x.od=wpsOdText(r)}}if(!(x.groups||[]).length&&x.base)x.groups=wpsPdfGroups(x.base);return x}
const wpsSig=rows=>JSON.stringify(rows.map(wpsClean).map(d=>WPS_FLD.map(k=>d[k]==null?'':d[k])).sort((a,b)=>String(a[0]).localeCompare(b[0])));

/* ---- 1) nơi nhớ trên máy: bộ đã nạp + phần đầu tệp Kho Job đã đọc ---- */
function wsDb(){return new Promise((ok,no)=>{let r;try{r=indexedDB.open('fabtools-wps',1)}catch(e){return no(e)}r.onupgradeneeded=()=>{r.result.createObjectStore('set',{keyPath:'al'});r.result.createObjectStore('kj',{keyPath:'id'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
const wsAll=st=>wsDb().then(d=>new Promise(ok=>{const q=d.transaction(st).objectStore(st).getAll();q.onsuccess=()=>{d.close();ok(q.result||[])};q.onerror=()=>{d.close();ok([])}})).catch(()=>[]);
const wsPut=(st,v)=>wsDb().then(d=>new Promise(ok=>{const t=d.transaction(st,'readwrite');t.objectStore(st).put(v);t.oncomplete=t.onerror=t.onabort=()=>{d.close();ok()}})).catch(()=>{});
/** Nhớ bộ WPS đang có trên máy này (chỉ WPS người dùng nạp, của AL chiếm đa số) */
async function wpsRemember(){const rows=S.wpsDb.filter(d=>d.user),al=wpsMainAl(rows),L=rows.filter(d=>alOf(d.no)===al);if(!al||!L.length)return;await wsPut('set',{al,rows:clone(L),at:Date.now()});WS.sets=null}

/* ---- 2) đọc phần đầu tệp Weld Map trong Kho Job ---- */
/** cắt giá trị JSON của khóa cấp ngoài cùng `key` khỏi đoạn đầu tệp; null = chưa đủ chữ hoặc không có */
function wsCut(t,key){let i=0,depth=0,n=t.length;const str=a=>{let b=a+1;for(;b<n;b++){if(t[b]==='\\')b++;else if(t[b]==='"')return b}return -1};
  while(i<n){const c=t[i];if(c==='"'){const e=str(i);if(e<0)return null;if(depth===1&&t.slice(i+1,e)===key){let j=e+1;while(/[\s:]/.test(t[j]||''))j++;const s=j;let d=0;
        for(;j<n;j++){const x=t[j];if(x==='"'){const q=str(j);if(q<0)return null;j=q;if(!d)return t.slice(s,j+1)}else if(x==='{'||x==='[')d++;else if(x==='}'||x===']'){d--;if(!d)return t.slice(s,j+1);if(d<0)return t.slice(s,j)}else if(x===','&&!d)return t.slice(s,j)}return null}
      i=e+1;continue}
    if(c==='{'||c==='[')depth++;else if(c==='}'||c===']')depth--;i++}
  return null}
function wsHead(t){const db=wsCut(t,'wpsDb');if(!db)return null;const j=k=>{try{return JSON.parse(wsCut(t,k)||'null')}catch(e){return null}};let rows;try{rows=JSON.parse(db)}catch(e){return null}if(!Array.isArray(rows))return null;
  const d=j('drawing')||{},m=j('weldMap')||{};return {fn:d.fileName||'',dno:d.no||'',wno:m.no||'',at:Date.parse(j('savedAt'))||0,rows}}
async function wsHeadBlob(b){for(let n=262144;;n*=4){const h=wsHead(await b.slice(0,n).text());if(h||n>=b.size)return h}}
async function wsHeadResp(r){if(!r.body||!r.body.getReader)return wsHead(await r.text());
  const rd=r.body.getReader(),dec=new TextDecoder();let t='',next=60000;for(;;){const {done,value}=await rd.read();if(value)t+=dec.decode(value,{stream:true});if(done||t.length>=next){const h=wsHead(t);if(h||done){if(!done)rd.cancel().catch(()=>{});return h}next=t.length*2}}}
const wsCfg=()=>{let c=null;try{c=JSON.parse(localStorage.getItem('fabtools-gh')||'null')}catch(e){}c=c||{};return c.off||!c.token?null:{repo:c.repo||window.__JOBS_REPO||'ducgra98-web/weld-map-jobs',token:c.token,api:c.api||'https://api.github.com'}};
const wsGet=(c,p)=>fetch(c.api+'/repos/'+c.repo+'/contents/'+p.split('/').map(encodeURIComponent).join('/'),{cache:'no-store',headers:{Authorization:'Bearer '+c.token,Accept:'application/vnd.github.raw+json'}});
/** Weld Map trong Kho Job: [{id,name,job,saved,path?,data?}] — chỉ đọc */
async function wsKjFiles(){
  const J=new Map(),F=new Map(),BV=[];let err='';
  const d=await new Promise(ok=>{let q;try{q=indexedDB.open('fabtools-jobs')}catch(e){return ok(null)}q.onupgradeneeded=()=>{try{q.transaction.abort()}catch(e){}};q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null)});
  if(d){const all=s=>new Promise(ok=>{try{const q=d.transaction(s).objectStore(s).getAll();q.onsuccess=()=>ok(q.result||[]);q.onerror=()=>ok([])}catch(e){ok([])}});(await all('jobs')).forEach(j=>J.set(j.id,j));(await all('files')).forEach(f=>{if(f.tool==='weld-map')F.set(f.id,f);else if(f.tool==='pdf'||f.tool==='stp')BV.push(f)});d.close()}
  const c=wsCfg();if(c)try{const r=await wsGet(c,'index.json');if(r.ok){const o=await r.json(),cf=o.files||{};[...F.values()].forEach(f=>{if(!cf[f.id]&&f.remote)F.delete(f.id)});Object.values(o.jobs||{}).forEach(j=>{if(!J.has(j.id))J.set(j.id,j)});Object.values(cf).forEach(f=>{if(f.tool==='pdf'||f.tool==='stp')BV.push(f);if(f.tool!=='weld-map')return;const l=F.get(f.id);if(!l||(f.saved||0)>(l.saved||0))F.set(f.id,{...f,remote:true});else l.path=l.path||f.path})}else err='Kho Job chung trả lỗi '+r.status}catch(e){err='Không nối được Kho Job chung'}
  return {c,err,bv:BV.map(f=>({name:f.name,job:(J.get(f.job)||{}).name||''})),jobs:[...J.values()].filter(j=>j.id!=='__mr'),files:[...F.values()].map(f=>({id:f.id,name:f.name,job:(J.get(f.job)||{}).name||'',saved:f.saved||0,path:f.path||'jobs/'+f.job+'/weld-map/'+f.id+'.json',data:f.remote?null:f.data}))}}
/** Mọi bộ WPS có sẵn. Mỗi bộ: {al, als:[AL dùng được], jens, rows, at, files:[tên Weld Map], docs, lack, here} */
async function wpsSets(force){
  if(WS.sets&&!force)return WS.sets;if(WS.busy)return WS.busy;
  return WS.busy=(async()=>{const k=await wsKjFiles(),mem=new Map((await wsAll('kj')).map(x=>[x.id,x])),H=[];WS.err=k.err;let bad=0;
    const one=async f=>{let h=mem.get(f.id);if(!h||h.s!==f.saved){try{let r=null;if(f.data)r=await wsHeadBlob(f.data);else if(k.c){const x=await wsGet(k.c,f.path);if(!x.ok)throw new Error(x.status);r=await wsHeadResp(x)}if(!r)throw new Error('không thấy danh mục WPS');h={id:f.id,s:f.saved,...r};await wsPut('kj',h)}catch(e){console.warn('WPS Kho Job',f.name,e);if(!h){bad++;return}}}H.push({...h,name:f.name,job:f.job,at:h.at||f.saved})};
    for(let i=0;i<k.files.length;i+=4)await Promise.all(k.files.slice(i,i+4).map(one));
    if(bad&&!WS.err)WS.err=`${bad} Weld Map trong Kho Job chưa đọc được`;
    const out=[],add=(rows,o)=>{const al=wpsMainAl(rows.filter(d=>d.user))||'';const L=rows.filter(d=>d.user&&alOf(d.no)===al).map(wpsClean);if(!al||!L.length)return;const sig=wpsSig(L);let x=out.find(y=>y.sig===sig);
      if(!x)out.push(x={sig,al,als:[],jens:[],rows:L,at:0,files:[],docs:[...new Set(L.map(wpsDoc).filter(Boolean))],lack:L.filter(d=>wpsLack(d).length).length,here:false});
      [al,o.job].filter(Boolean).forEach(a=>{if(!x.als.includes(a))x.als.push(a)});(o.jens||[]).forEach(n=>{if(!x.jens.includes(n))x.jens.push(n)});x.at=Math.max(x.at,o.at||0);if(o.name)x.files.push(o.name);if(o.here)x.here=true};
    H.forEach(h=>add(h.rows,{job:alOf(h.job)||alOf(h.name),jens:jensOf([h.fn,h.dno].join(' ')),at:h.at,name:h.name}));
    (await wsAll('set')).forEach(m=>add(m.rows,{at:m.at,here:true}));
    /* bộ gốc kèm tool là WPS thật của AL-5627 */
    out.push({sig:wpsSig(WPS_DB_DEFAULT),al:WPS_BASE_AL,als:[WPS_BASE_AL],jens:[],rows:WPS_DB_DEFAULT,at:0,files:[],docs:[WPS_BASE_SRC],lack:0,base:true});
    out.sort((a,b)=>a.lack/a.rows.length-b.lack/b.rows.length||b.at-a.at);
    /* JEN → AL: theo Weld Map đã làm */
    WS.jmap={};H.forEach(h=>{const a=alOf(h.job)||alOf(h.name);if(a)jensOf([h.fn,h.dno].join(' ')).forEach(n=>{(WS.jmap[n]=WS.jmap[n]||{})[a]=((WS.jmap[n]||{})[a]||0)+1})});
    /* JEN chưa có Weld Map: theo bản vẽ, file 3D đã lưu trong Job */
    WS.jbv={};(k.bv||[]).forEach(f=>{const a=alOf(f.job),n=jensOf(f.name);if(a&&n.length===1)(WS.jbv[n[0]]=WS.jbv[n[0]]||{})[a]=((WS.jbv[n[0]]||{})[a]||0)+1});
    WS.jobs=[...new Set(k.jobs.map(j=>alOf(j.name)).concat(out.flatMap(x=>x.als)).filter(Boolean))].sort((a,b)=>b-a);
    return WS.sets=out})().finally(()=>{WS.busy=null})}

/* ---- 3) nhận Job ---- */
async function wpsJobNow(){
  const src=[S.drawing.fileName,S.drawing.no,S.weldMap&&S.weldMap.no].join(' '),jen=(jensOf(src)[0]||'')+'';let al='',why='';
  const set=(S.settings||{}).wpsJob;if(set&&set.al&&set.f===(S.drawing.fileName||'')){al=set.al;why=set.vi||'bạn chọn'}
  if(!al&&(al=alOf(src)))why='theo tên bản vẽ';
  const cur=al?'':alOf(await oCurJob());
  if(!al&&jen){const c=(WS.jmap||{})[jen]||(WS.jbv||{})[jen]||{},k=Object.keys(c).sort((a,b)=>c[b]-c[a]);if(k.length){al=k.includes(cur)?cur:k[0];why=`theo JEN${jen} trong Kho Job`}}
  if(!al&&cur){al=cur;why='theo Job đang mở'}
  WS.al=al;WS.jen=jen;WS.why=why;return {al,jen,why}}
const wpsSetsOf=al=>(WS.sets||[]).filter(x=>x.als.includes(al)).sort((a,b)=>(b.al===al)-(a.al===al));
/** Bộ nên dùng: WPS mang đúng số AL của Job, đủ ô nhất, rồi mới nhất */
const wpsBestSet=al=>wpsSetsOf(al).find(x=>x.al===al)||null;

/* ---- 4) dùng một bộ ---- */
function wpsUseSet(x,quiet){
  pushUndo();const keepNo=new Set();S.welds.forEach(w=>{if(w.wps&&!w.wpsAuto)wpsAll(w).forEach(n=>keepNo.add(n))});
  const rows=clone(x.rows).map(d=>x.base?d:{...d,user:true}),nos=new Set(rows.map(d=>wpsPdfNorm(d.no))),left=S.wpsDb.filter(d=>keepNo.has(d.no)&&!nos.has(wpsPdfNorm(d.no)));
  S.wpsDb=rows.concat(left);if(!S.wpsDb.some(d=>d.no===wpsSel))wpsSel=null;const kd=wpsDwgKind();
  const mine=rows.filter(d=>{const k=wpsKind(d);return !k||k===kd}).map(d=>d.no),R=wpsFillBy(mine);S.settings.wpsJob={al:WS.al||x.al,f:S.drawing.fileName||'',vi:quiet&&WS.why||''};
  refreshAll();if(!wpsSel)$('bDet').innerHTML='<div class="muted" style="padding:14px">Bấm vào một WPS để xem chi tiết.</div>';
  const t=`${quiet?'Đã tự lấy':'Đang dùng'} ${rows.length} WPS của AL-${x.al}${S.welds.length?`: điền ${R.done} mối hàn (ô cam, chờ bạn xác nhận)${R.keep?`, giữ ${R.keep} mối chọn tay`:''}${R.none.length?`, ${R.none.length} mối chưa có WPS hợp lệ`:''}`:'. Mối hàn thêm sau sẽ tự có WPS'}.${left.length?` Giữ lại ${left.map(d=>d.no).join(', ')} vì mối hàn đang dùng.`:''}`;
  toast(t,R.none.length||left.length?'warn':'ok',9000);log('Bộ WPS: '+t,'OK');return {...R,left}}
/** Cho công cụ khác (vd Bóc 3D) gọi sau khi nạp dự án vào Weld Map: nhận Job, lấy bộ WPS có sẵn, điền mối hàn chưa có WPS.
 *  opt: {al:'1234' (không bắt buộc, bỏ trống thì tự nhận), force:true (đọc lại Kho Job)}.
 *  Trả về {ok, al, jen, set, done, keep, none:[{id,why}], why}. Ô điền là ô cam, chờ người dùng xác nhận. */
async function wpsJobFill(opt){
  opt=opt||{};await wpsSets(!!opt.force);const no=(String(opt.al||'').match(/\d{4}/)||[''])[0];if(no)S.settings.wpsJob={al:no,f:S.drawing.fileName||''};
  const g=await wpsJobNow();if(!g.al)return {ok:false,al:'',jen:g.jen,done:0,none:[],why:'chưa biết bản vẽ của Job nào'};
  let R,name;const own=S.wpsDb.filter(d=>d.user&&alOf(d.no)===g.al);
  if(own.length){const kd=wpsDwgKind();pushUndo();R=wpsFillBy(own.filter(d=>{const k=wpsKind(d);return !k||k===kd}).map(d=>d.no));refreshAll();name=`WPS AL-${g.al} đang có trong dự án`}
  else{const x=wpsBestSet(g.al);if(!x)return {ok:false,al:g.al,jen:g.jen,done:0,none:[],why:`chưa có bộ WPS nào của AL-${g.al}`};R=wpsUseSet(x,true);name=wsLabel(x)}
  wpsBar();return {ok:true,al:g.al,jen:g.jen,set:name,done:R.done,keep:R.keep,none:R.none.map(x=>({id:x.w.id,why:x.why})),why:''}}
/** Vừa mở bản vẽ mới, chưa có mối hàn: danh mục đang là của Job khác thì đổi sang bộ của Job này */
async function wpsAutoSet56(){
  await wpsSets(true);const g=await wpsJobNow(),x=g.al&&wpsBestSet(g.al);if(S.welds.length||!x||!pdfDoc){wpsBar();return false}
  if(wpsMainAl(S.wpsDb)===g.al&&!(x.base&&S.wpsDb.some(d=>d.user))){wpsBar();return true}
  await wpsRemember();wpsUseSet(x,true);await wpsSets();wpsBar();return true}

/* ---- 5) thanh chọn ở bước B ---- */
const wsDay=t=>{if(!t)return '';const d=new Date(t),p=n=>String(n).padStart(2,'0');return p(d.getDate())+'/'+p(d.getMonth()+1)};
const wsName=n=>String(n||'').replace(/\.json$/i,'');
function wsLabel(x){const src=x.base?'bộ gốc của tool':x.files.length?`Weld Map ${wsName(x.files[0])}${x.files.length>1?` và ${x.files.length-1} bản nữa`:''}`:'đã nạp trên máy này';return `AL-${x.al} · ${x.rows.length} WPS · ${src}${x.at?' · '+wsDay(x.at):''}${x.lack?` · ${x.lack} WPS thiếu ô`:''}`}
function wpsSrcText(){const by=new Map();S.wpsDb.forEach(d=>{const k=wpsDoc(d)||(wpsIsBase(d)?WPS_BASE_SRC:d.src&&!/^Nhân bản/.test(d.src)?d.src:'nhập tay');by.set(k,(by.get(k)||0)+1)});if(!by.size)return 'Danh mục WPS đang trống';const L=[...by].sort((a,b)=>b[1]-a[1]);return 'Nguồn: '+L.slice(0,2).map(([k,n])=>L.length>1?`${k} (${n})`:k).join('; ')+(L.length>2?` và ${L.length-2} nguồn khác`:'')}
function wpsBar(){
  const t=$('bWps');if(!t)return;const sp=$('bSrc');if(sp)sp.textContent=wpsSrcText();
  let b=$('bWpsJob');if(!b){b=document.createElement('div');b.id='bWpsJob';b.className='card';b.style.cssText='flex:none;margin-bottom:8px;padding:8px 12px';t.closest('.tw').before(b)}
  if(!WS.sets){b.innerHTML='<span class="muted small">Đang tìm bộ WPS có sẵn trong Kho Job…</span>';return}
  const al=WS.al,L=al?wpsSetsOf(al):[],cur=wpsSig(S.wpsDb.filter(d=>alOf(d.no)===wpsMainAl(S.wpsDb))),main=wpsMainAl(S.wpsDb),on=L.find(x=>x.sig===cur),sel=L.find(x=>x.sig===WS.pick)||on||L[0];
  const far=al&&main===al?S.welds.filter(w=>wpsAll(w).some(n=>alOf(n)&&alOf(n)!==al)):[];
  let msg='',warn=false;
  if(!al){msg='Chưa biết bản vẽ này của Job nào. Chọn Job để xem bộ WPS có sẵn.'}
  else if(main&&main!==al){warn=true;msg=`Danh mục bên dưới là WPS của AL-${main}, không phải AL-${al}.`+(L.some(x=>x.al===al)?' Bấm Dùng bộ này để đổi.':'')}
  else if(main===al)msg=`Danh mục bên dưới là WPS của AL-${al}.`+(on||!L.length?'':' Có ô khác với bộ đang chọn ở trên.');
  if(al&&!L.length){msg+=` Chưa có bộ WPS nào của AL-${al}. Lấy bằng nút WPS của Job từ ổ O: hoặc Thêm WPS từ PDF, lần sau tool nhớ.`}
  const blank=S.welds.filter(w=>!w.wps&&w.jointType&&w.jointType!=='TBC').length;
  const jobs=[...new Set([al].filter(Boolean).concat(WS.jobs))];
  b.innerHTML=`<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><label class="small" style="display:flex;gap:6px;align-items:center"><b>Job đang làm</b><select id="wjAl"><option value="">Chọn Job</option>${jobs.map(a=>`<option value="${a}" ${a===al?'selected':''}>AL-${a}</option>`).join('')}</select></label>${al?`<span class="small muted">${WS.jen&&!/JEN/.test(WS.why)?`JEN${esc(WS.jen)}, `:''}${esc(WS.why)}</span>`:''}
    <label class="small" style="display:flex;gap:6px;align-items:center;min-width:0"><b>Bộ WPS</b><select id="wjSet" style="max-width:520px" ${L.length?'':'disabled'}>${L.length?L.map((x,i)=>`<option value="${i}" ${x===sel?'selected':''}>${esc(wsLabel(x))}${x===on?' (đang dùng)':''}</option>`).join(''):'<option>Chưa có</option>'}</select></label>
    ${sel&&sel===on&&blank?`<button class="pri sm" id="wjFill">Điền WPS cho ${blank} mối hàn trống</button>`:`<button class="pri sm" id="wjUse" ${!sel||sel===on?'disabled':''}>Dùng bộ này</button>`}<button class="sm" id="wjRe" title="Đọc lại Kho Job">⟳</button></div>
    <div class="small" style="margin-top:4px;${warn?'color:var(--warn);font-weight:600':''}">${esc(msg)}</div>
    ${sel&&sel.lack&&sel!==on?`<div class="small" style="color:var(--warn)">Bộ đang chọn có ${sel.lack} WPS thiếu ô: ${esc(sel.rows.filter(d=>wpsLack(d).length).slice(0,4).map(d=>wpsShortTxt(d.no)+' ('+wpsLack(d).join(', ')+')').join('; '))}${sel.lack>4?'…':''}</div>`:''}
    ${far.length?`<div class="small" style="color:var(--warn);font-weight:600">${far.length} mối hàn đang dùng WPS của Job khác: ${esc(far.slice(0,6).map(w=>w.id+' ('+wpsAll(w).filter(n=>alOf(n)&&alOf(n)!==al).join(', ')+')').join('; '))}${far.length>6?'…':''}</div>`:''}
    ${WS.err?`<div class="small muted">${esc(WS.err)}.</div>`:''}`;
  $('wjAl').onchange=e=>{const v=e.target.value;S.settings.wpsJob=v?{al:v,f:S.drawing.fileName||''}:null;WS.pick='';wpsJobNow().then(()=>{if(!v){WS.al='';WS.why=''}wpsBar()})};
  $('wjSet').onchange=e=>{WS.pick=(L[+e.target.value]||{}).sig||'';wpsBar()};
  $('wjRe').onclick=()=>{WS.sets=null;wpsBar();wpsBarLoad(true)};
  if($('wjFill'))$('wjFill').onclick=async()=>{const r=await wpsJobFill({al});if(r.ok)toast(`Đã điền ${r.done} mối hàn (ô cam, chờ bạn xác nhận)${r.none.length?`. ${r.none.length} mối chưa có WPS hợp lệ: ${r.none.slice(0,4).map(x=>x.id+' ('+x.why+')').join('; ')}`:''}.`,r.none.length?'warn':'ok',9000)};
  if($('wjUse'))$('wjUse').onclick=async()=>{const x=sel;if(!x)return;const hand=S.wpsDb.filter(d=>d.user&&!(WS.sets||[]).some(y=>y.rows.some(r=>wpsSig([r])===wpsSig([d]))));
    if(hand.length&&!await confirmBox('Đổi bộ WPS',`Danh mục đang có ${hand.length} WPS chưa lưu ở bộ nào: <b>${esc(hand.slice(0,8).map(d=>d.no).join(', '))}</b>. Đổi bộ sẽ bỏ các WPS này khỏi danh mục, trừ WPS mối hàn đang dùng. Hoàn tác được bằng Ctrl+Z.`,'Đổi bộ'))return;
    WS.pick='';wpsUseSet(x);wpsBar()};
}
async function wpsBarLoad(force){try{await wpsSets(force);await wpsJobNow()}catch(e){console.error(e);WS.sets=WS.sets||[];WS.err='Không đọc được bộ WPS có sẵn'}wpsBar()}
let wsFor=null;
renderB=(o=>function(){const r=o.apply(this,arguments);try{const k=(S.drawing.fileName||'')+'|'+(S.drawing.no||'');wpsBar();if(curSec==='sB'&&(!WS.sets||wsFor!==k)){wsFor=k;wpsBarLoad(false)}}catch(e){console.error(e)}return r})(renderB);
showSec=(o=>function(id){const r=o.apply(this,arguments);if(id==='sB')wpsBarLoad(false);return r})(showSec);window.showSec=showSec;

/* ---- 6) nối vào các đường nạp WPS đã có ---- */
/* nạp từ PDF / ổ O: / nhập tay xong thì nhớ thành một bộ của AL đó trên máy này */
const wsWatch=f=>async function(){const a=wpsSig(S.wpsDb),r=await f.apply(this,arguments);if(wpsSig(S.wpsDb)!==a){await wpsRemember();wpsBarLoad(false)}return r};
wpsDialog=wsWatch(wpsDialog);wpsPdfLoad=wsWatch(wpsPdfLoad);wpsFromO=wsWatch(wpsFromO);Object.assign(window,{wpsDialog,wpsPdfLoad,wpsFromO});
/* mở bản vẽ mới: bộ có sẵn trước, rồi ổ O: (REV mới nhất) nếu Job này đã từng lấy ở đó */
wpsAutoFromO=(o=>async function(){let got=false;try{got=await wpsAutoSet56()}catch(e){console.error(e);log('Không tự nhận được bộ WPS: '+(e.message||e),'WARN')}
  if(got&&!woMem()[WS.al])return;return o.apply(this,arguments)})(wpsAutoFromO);window.wpsAutoFromO=wpsAutoFromO;
/* số WPS gợi ý khi thêm mới: theo Job trong danh mục, không còn mặc định AL-5627 */
wpsNextNo=function(){const al=wpsMainAl(S.wpsDb)||WS.al||WPS_BASE_AL;let mx=0,pad=2;S.wpsDb.forEach(d=>{const m=/^AL-?(\d{4})-WPS-S(\d+)$/i.exec(d.no);if(m&&m[1]===al){mx=Math.max(mx,+m[2]);pad=m[2].length<2?1:pad}});return `AL-${al}-WPS-S`+String(mx+1).padStart(pad,'0')};
/* bước D: danh mục đã có WPS của Job mà mối hàn dùng WPS của AL khác */
weldIssues=(o=>function(w){const iss=o.apply(this,arguments);const a=((S.settings||{}).wpsJob||{}).al||WS.al;if(a&&w.wps&&wpsMainAl(S.wpsDb)===a){const f=wpsAll(w).filter(n=>alOf(n)&&alOf(n)!==a);if(f.length)iss.push({lvl:'WARNING',k:11,msg:`WPS ${f.join(', ')} không phải của Job AL-${a}`})}return iss})(weldIssues);

/* tự điền: mác thép ghi rõ trong WPS phải hợp với vật liệu của mối hàn (vd WPS ống A333 Gr.6 không điền cho tôn S355 / Q355);
   mối groove thì WPS phải có phạm vi chiều dày. Không nhận ra mác thì không chặn. Chọn tay không bị ảnh hưởng. */
function wpsSteel(t){t=String(t||'').toUpperCase();const o=new Set();if(/A\s*-?333/.test(t))o.add('A333');
  if(/[SQ]\s*355|A\s*-?572|\bGR(?:OUP)?[\s.-]*(?:NO\.?)?\s*(?:I\s*\/\s*)?II\b/.test(t))o.add('355');
  if(/[SQ]\s*235|A\s*-?(?:106|36|53)\b|S\s*275|\bGR(?:OUP)?[\s.-]*(?:NO\.?)?\s*I\b/.test(t))o.add('235');if(wpsIsSSmat(t))o.add('SS');return o}
/* "S355 to Stainless steels", "S355 to Gr. 304/ 316" cũng là WPS thép carbon với inox */
wpsIsDissim=(o=>function(d){return o.apply(this,arguments)||!!d&&/\b[SQ]\s?\d{3}\w*\s+to\s+(?:stainless|SS|Gr\.?\s*3[01]|3[01]\d)/i.test(String(d.base||''))})(wpsIsDissim);
wpsAutoEval=(o=>function(w,c){const r=o.apply(this,arguments);if(!r.rows.length)return r;const G=wpsGJ(w),M0=[w.matA,w.matB].filter(Boolean),M=M0.map(m=>[m,wpsSteel(m)]).filter(x=>x[1].size&&!x[1].has('SS'));
  r.rows.forEach(x=>{const d=S.wpsDb.find(y=>y.no===x.no);if(!d)return;if(!wpsIsDissim(d)&&M0.length&&M0.every(m=>wpsIsSSmat(m))&&[...wpsSteel(d.base)].join()==='SS')x.why=x.why.filter(y=>y!=='vật liệu inox');
    if(!wpsIsDissim(d)){const B=wpsSteel([d.base].concat(d.groups||[]).join(' ; '));if(B.size)M.forEach(([m,f])=>{if(![...f].some(k=>B.has(k))&&!x.why.some(y=>y.includes(m)))x.why.push(`${m} ngoài base metal ${d.base}`)})}
    if(G&&d.user&&!wpsGrooveCo(d))x.why.push('WPS chưa có phạm vi Groove trong danh mục')});
  /* SAW (hàn máy) chỉ điền khi không còn quy trình nào khác hợp lệ */
  const ok=r.rows.filter(x=>!x.why.length).map(x=>x.no),saw=n=>/^SAW$/i.test(String((S.wpsDb.find(d=>d.no===n)||{}).process||'').trim()),L=ok.some(n=>!saw(n))?ok.filter(n=>!saw(n)):ok;r.pick=L.slice(0,wpsAutoN(c||wpsAutoCfg()));return r})(wpsAutoEval);

/* ---- 7) đọc trang WPS chi tiết song ngữ: chữ thừa quanh giá trị ---- */
wpsFormParse=(o=>function(items){const cut=s=>String(s||'').replace(/^.*?(?:hoàn\s*toàn|hàn\s*góc|một\s*phần)\s*(?=[≥≤<>\d]|all|un|n\/a|not)/i,'').trim();let AL=null;
  return o.apply(this,arguments).map(f=>{f.proc=String(f.proc||'').replace(/\s+W$/,'');f.groove=cut(f.groove).replace(/\s*(?:mm\b)?\s*(?:and|&|or)\s*Plate.*$/i,'');f.fillet=cut(f.fillet);f.od=cut(f.od).replace(/\s*(?:mm\b)?\s*(?:and|&|or)\s*Plate.*$/i,'');f.odPjp=cut(f.odPjp);
    if(!f.pqr||!f.std||!f.rev){const T=wpsPdfLines(items.filter(t=>t.p===f.page)).map(l=>l.s);const g=re=>{for(const s of T){const m=re.exec(s);if(m)return m[1].trim()}return ''};
      f.pqr=f.pqr||(T.join(' ').match(/\bPQR-[A-Z0-9]+(?:-[A-Z0-9]+)*/g)||[]).filter((x,i,a)=>a.indexOf(x)===i).slice(0,4).join(' & ');f.std=f.std||g(/\b(AWS\s*D1\.\d(?:M)?(?:\s*[:\-]?\s*20\d\d)?|ASME\s*(?:Sec(?:tion)?\.?\s*)?IX(?:\s*[:\-]?\s*20\d\d)?)/i);f.rev=f.rev||g(/\bRev(?:ision)?\.?\s*(?:No\.?)?\s*(?:\/[^:0-9]{0,24})?[:.]?\s*(\d{1,2})\b/i)}
    return f})})(wpsFormParse);window.wpsFormParse=wpsFormParse;
/* nút Thêm WPS từ PDF: bỏ dòng có số WPS hỏng; mẫu khác của ALPHA ECC mà lõi cũ chưa đọc được thì dùng wpsFormAl */
wpsPdfParse=(o=>function(items){const r=o.apply(this,arguments),ok=x=>/^[A-Z0-9][A-Z0-9.\/-]*$/.test(x.no);if(r.rows.some(ok)){if(r.kind==='table')r.rows=r.rows.filter(ok);return r}
  const f=wpsFormAl(items).rows.filter(x=>ok(x)&&x.process);return f.length?{...r,kind:f.length>1?'table':'single',rows:f,warn:[`Đọc ${f.length} WPS theo trang WPS chi tiết.`]}:r})(wpsPdfParse);window.wpsPdfParse=wpsPdfParse;
/* nhóm vật liệu: thêm các mác ghi thẳng trong WPS của ALPHA ECC mà trước đây phải tick tay */
wpsPdfGroups=(o=>function(b){const g=o.apply(this,arguments);if(g.length)return g;const t=String(b||''),ss=/30[48]|316|stainless/i;const m=/(.+?)\s+to\s+(.+)/i.exec(t);if(m&&ss.test(m[2]))return [ss.test(m[1])?'SS':'CS+SS'];
  if(/\bS355\b/i.test(t))g.push('S355');if(/\bQ355\b/i.test(t))g.push('Q355');if(/A333\s*Gr\.?\s*6/i.test(t))g.push('A333 Gr.6');if(/A106\s*Gr\.?\s*B/i.test(t))g.push('A106 Gr.B');return g})(wpsPdfGroups);window.wpsPdfGroups=wpsPdfGroups;
Object.assign(window,{wpsJobFill,wpsSets,wpsUseSet,wpsJobNow,wpsBar,wpsRemember,wsHead,wsCut});
