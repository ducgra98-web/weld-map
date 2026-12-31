/* ===== v2.61: KHUNG TÊN TỰ ĐỔI THEO JOB (yêu cầu của người dùng, 31/12/2026: "Tự cập nhập khung theo job") =====
   Trước đây ô "Lưu làm mặc định" giữ luôn tên dự án, số bản vẽ, Job No., ngày của Job cũ rồi đem điền cho mọi bản vẽ mới.
   - Mở bản vẽ mới hoặc đổi "Job đang làm": tiêu đề, tên dự án, số bản vẽ, Job No., rev và dòng revision đổi theo Job, JEN, bản vẽ đang mở.
   - Nguồn: Weld Map đã làm của chính bản vẽ này, rồi cùng JEN, rồi cùng Job (khung lưu trên máy này và trong Kho Job, chỉ đọc); số AL, JEN, tên bản vẽ lấy ở tên tệp.
   - Không có nguồn thì để TRỐNG, không giữ chữ của Job khác. Ngày phát hành luôn để trống. Người lập / kiểm / duyệt chỉ điền khi Job đã có Weld Map.
   - Khung đang ghi đúng Job thì không động tới. Không có dữ liệu Job nào nằm trong mã của trang. */
(function(){
const LK='wmFrameJob',JF=['title','project','drawingNo','jobNo','rev','revs'],CO=['scale','size','company','client','lock'];
const up=s=>String(s||'').toUpperCase(),dcode=s=>{const m=/(?:^|[^A-Z])(D[A-Z]{2})\s*-?\s*(\d{3,4})(?!\d)/i.exec(String(s||'').replace(/_/g,' '));return m?up(m[1])+'-'+m[2]:''};
const rd=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}},co=v=>v!=null&&v!=='';
/** tên bản vẽ trong tên tệp AFC: "JEN2263-DFB-0004_STRUCTURAL ARRANGEMENT FOR CRANE SUPPORT LAYOUT REV00.pdf" → "CRANE SUPPORT" */
function tenBv(fn){let s=up(fn).replace(/\.PDF$/,'').replace(/[_]+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/Đ/g,'D');
  s=s.replace(/\bAL\s*-?\s*\d{4}\b/g,' ').replace(/\bJEN\s*-?\s*\d{4}(?:\s*[-&,]\s*\d{4})*/g,' ').replace(/\bD[A-Z]{2}\s*-?\s*\d{3,4}(?:\s*[-,]\s*\d{1,4})*/g,' ').replace(/\bREV(?:ISION)?[\s.-]*\d{1,2}\b|\bR\d{1,2}\b|\b(?:AFC|IFC|IFR|SIGNED|FINAL|COPY)\b|\(\d+\)/g,' ').replace(/SUPPROT/g,'SUPPORT').replace(/^[\s\-–.]+|[\s\-–.]+$/g,'').replace(/\s+/g,' ');
  s=s.replace(/^(?:GENERAL|STRUCTURAL|STRUCTURE)?\s*ARRANGEMENT\s+(?:DRAWING\s+)?(?:FOR|OF)\s+/,'');let t;do{t=s;s=s.replace(/[\s\-]+(?:DRAWINGS?|LAYOUT|DETAILS?)$/,'').trim()}while(s!==t);
  return /[A-Z]{3}/.test(s)&&!/^WM\b/.test(s)?s:''}
const khoaBv=(al,jen,d)=>[al,jen,d].join('|');

/* ---- khung đã làm ---- */
function nho(){const o=rd(LK);return o&&typeof o==='object'?o:{}}
/** nhớ khung vừa lưu cho đúng bản vẽ, chỉ khi khung ghi đúng Job đang làm */
function ghiNho(){const c=S.wmFrame;if(!c||!alOf(c.jobNo)||alOf(c.jobNo)!==WS.al)return;const fn=S.drawing.fileName||'',al=alOf(c.jobNo),jen=(jensOf(fn)[0]||jensOf(c.drawingNo)[0]||'')+'',o=nho();o[khoaBv(al,jen,dcode(fn))]={at:Date.now(),f:Object.fromEntries(JF.concat(CO).map(k=>[k,c[k]]))};
  Object.keys(o).sort((a,b)=>o[b].at-o[a].at).slice(80).forEach(k=>delete o[k]);try{localStorage.setItem(LK,JSON.stringify(o))}catch(e){}}
function tuMay(al){const L=Object.entries(nho()).map(([k,v])=>{const [a,j,d]=k.split('|');return {al:a,jen:j,d,at:v.at||0,f:v.f,ten:'khung đã lưu trên máy này'}}),m=rd('wmFrameDef');
  if(m&&alOf(m.jobNo))L.push({al:alOf(m.jobNo),jen:(jensOf(m.drawingNo)[0]||jensOf(m.project)[0]||'')+'',d:dcode(m.drawingNo),at:1,md:1,f:m,ten:'khung bạn đã lưu làm mặc định'});return L.filter(x=>x.al===al&&x.f)}
/** cắt đối tượng JSON bắt đầu ở vị trí i */
function catObj(t,i){let d=0,s=false;for(let j=i;j<t.length;j++){const c=t[j];if(s){if(c==='\\')j++;else if(c==='"')s=false}else if(c==='"')s=true;else if(c==='{')d++;else if(c==='}'&&!--d)return t.slice(i,j+1)}return null}
const K0='"wmFrame":{';
function timKhung(t){const i=t.indexOf(K0);if(i<0)return undefined;const q=catObj(t,i+K0.length-1);if(!q)return undefined;try{return JSON.parse(q)}catch(e){return null}}
async function khungKho(k,f){ // null: Weld Map đó không có khung
  if(f.data&&f.data.text)return timKhung(await f.data.text())||null;if(!k.c)return undefined;const r=await wsGet(k.c,f.path);if(!r.ok)return undefined;if(!r.body||!r.body.getReader)return timKhung(await r.text())||null;
  const R=r.body.getReader(),D=new TextDecoder();let t='',a=0;for(;;){const {done,value}=await R.read();if(value)t+=D.decode(value,{stream:true});if(done||t.length-a>200000){a=Math.max(0,t.length-60);const q=timKhung(t);if(q!==undefined||done||t.includes('"pdfBase64"')){if(!done)R.cancel().catch(()=>{});return q||null}}}}
const diem=(x,g)=>(x.md?-5:0)+(g.jen&&x.jen===g.jen?10:0)+(g.d&&x.d===g.d&&(!g.jen||x.jen===g.jen)?100:0)+1;
async function tuKho(g,hon){const O=[];let k,M;try{k=await wsKjFiles();M=new Map((await wsAll('kj')).map(x=>[x.id,x]))}catch(e){return O}
  const L=k.files.map(f=>{const h=M.get(f.id)||{},s=[h.fn,h.dno,f.name].join(' ');return {f,h,al:alOf(f.job)||alOf(f.name),jen:(jensOf(h.fn||'')[0]||jensOf(s)[0]||'')+'',d:dcode(h.fn)||dcode(f.name),at:f.saved||0,ten:'Weld Map '+wsName(f.name)+' trong Kho Job'}}).filter(x=>x.al===g.al).map(x=>({...x,s:diem(x,g)})).filter(x=>x.s>hon).sort((a,b)=>b.s-a.s||b.at-a.at);
  for(const x of L.slice(0,4)){let fr=x.h.s===x.f.saved?x.h.fr:undefined;if(fr===undefined){try{fr=await khungKho(k,x.f)}catch(e){console.warn('Khung Kho Job',x.f.name,e)}if(fr!==undefined&&x.h.id&&x.h.s===x.f.saved)await wsPut('kj',{...x.h,fr})}if(fr&&alOf(fr.jobNo)===g.al){O.push({...x,f:fr});break}}return O}

/* ---- khung của Job đang làm ---- */
/** số bản vẽ theo kiểu đã đặt cho bản khác của Job; không có thì ALxxxx-JENyyyy-WM-DFB-0001 */
function soBv(g,m){const std=[g.al&&'AL'+g.al,g.jen&&'JEN'+g.jen,'WM',g.d].filter(Boolean).join('-'),n=m&&m.f.drawingNo||'';if(!g.d)return '';const d=dcode(n);if(!d||!/JEN\s*-?\d{4}/i.test(n)||!g.jen)return std;return up(n).replace(/JEN(\s*-?)\d{4}/,(q,a)=>'JEN'+a+g.jen).replace(/D[A-Z]{2}-?\d{3,4}/,g.d)}
/** tên dự án: chỉ lấy ở bản cùng JEN, vì một AL có nhiều JEN thì mỗi JEN một tên */
const duAn=(g,m)=>m&&m.jen===g.jen?m.f.project||'':'';
function dung(g,m){const own=!!(m&&g.d&&m.d===g.d&&m.jen===g.jen),f=m&&m.f||{},t=tenBv(S.drawing.fileName),D=rd('wmFrameDef')||{},r=(f.revs||[])[0]||{},c={};
  c.title=own&&f.title||(t||g.d?'WELD MAP DRAWING FOR '+(t||g.d):'');c.project=own?f.project||'':duAn(g,m);c.drawingNo=own&&f.drawingNo||soBv(g,m);c.jobNo=g.al?'AL-'+g.al:'';c.rev=own&&co(f.rev)?f.rev:'0';
  c.revs=own&&(f.revs||[]).length?clone(f.revs):[{rev:'0',date:'',desc:'ISSUE FOR CONSTRUCTION',by:r.by||'',chk:r.chk||'',appr:r.appr||'',cchk:''}];
  CO.forEach(k=>{c[k]=co(f[k])?f[k]:co(D[k])?D[k]:WMF_DEF[k]});return c}
const daCoKhung=()=>liveSheets().some(s=>wmfHas(S.cad&&S.cad[s]));
/** ghi khung mới vào dự án. Tờ đã chèn khung thì chữ đổi theo */
async function apDung(g,m,why){if(daCoKhung())pushUndoAll('khung');const old=S.wmFrame||{},c=dung(g,m);if(S.drawing.project===(old.project||'')||!S.drawing.project)S.drawing.project=c.project;
  S.wmFrame=Object.assign({},old,c,{job:{al:g.al,jen:g.jen,f:S.drawing.fileName||'',tu:m?m.ten:'',why:why||g.why||''}});if(daCoKhung())await wmfRefreshAll();markDirty();return S.wmFrame}
const biJob=()=>{const c=S.wmFrame;return c&&alOf(c.jobNo)};
async function jobKhung(){await wpsSets().catch(()=>{});const j=await wpsJobNow();return {al:j.al,jen:j.jen,d:dcode(S.drawing.fileName),why:j.why}}
async function mauKhung(g){if(!g.al)return null;const L=tuMay(g.al).map(x=>({...x,s:diem(x,g)})).sort((a,b)=>b.s-a.s||b.at-a.at),a=L[0]||null;const k=(await tuKho(g,a?a.s:0))[0]||null;return k||a}
/** đổi khung theo Job đang làm. ep: đổi cả khi khung đã ghi đúng Job. Trả {doi, al, tu} */
let dang=null;
async function khungTheoJob(ep){while(dang)await dang;let xong;dang=new Promise(r=>xong=r);try{const fn=S.drawing.fileName,g=await jobKhung();if(S.drawing.fileName!==fn||!g.al)return {doi:false,al:g.al};
    const c=S.wmFrame,cu=biJob();if(!ep&&c&&cu===g.al&&(!c.job||c.job.f===fn&&c.job.xong))return {doi:false,al:g.al};
    const m=await mauKhung(g);if(S.drawing.fileName!==fn)return {doi:false,al:g.al};await apDung(g,m);S.wmFrame.job.xong=true;return {doi:true,al:g.al,cu,tu:m?m.ten:''}}finally{dang=null;xong()}}
/* khung của dự án chưa có gì: không lấy chữ Job từ bản "mặc định" nữa, chỉ lấy đơn vị, khách hàng, tỷ lệ, khổ giấy */
wmfCfg=(o=>function(){if(!S.wmFrame){const fn=S.drawing.fileName||'',al=alOf(fn),g={al,jen:(jensOf(fn)[0]||'')+'',d:dcode(fn),why:''},L=al?tuMay(al).map(x=>({...x,s:diem(x,g)})).sort((a,b)=>b.s-a.s||b.at-a.at):[];S.wmFrame=Object.assign(dung(g,L[0]||null),{job:{al,jen:g.jen,f:fn,tu:L[0]?L[0].ten:'',why:''}})}return o.apply(this,arguments)})(wmfCfg);

/* ---- nối vào các chỗ đổi Job ---- */
const bao=r=>{if(r&&r.doi)toast(`Khung tên đã theo AL-${r.al}${r.cu&&r.cu!==r.al?` (trước ghi AL-${r.cu})`:''}${r.tu?', lấy từ '+r.tu:''}.${((S.wmFrame.revs||[])[0]||{}).date?'':' Ngày phát hành để trống, bạn điền trước khi in.'}`,'ok',7000)};
afcOpenNew=(o=>async function(bytes,name){const cu=S.drawing.fileName||'',moi=S.wmFrame,r=await o.apply(this,arguments);if(pdfDoc&&pdfBytes===bytes&&(!moi||S.wmFrame!==moi||cu!==name)){
    /* "Giữ dữ liệu" cho REV mới của cùng bản vẽ, cùng JEN thì khung giữ nguyên */
    const same=cu&&dcode(cu)&&dcode(cu)===dcode(name)&&(jensOf(cu)[0]||'')===(jensOf(name)[0]||'')&&S.welds.length;
    if(!same){S.wmFrame=null;khungTheoJob(true).then(bao).catch(e=>{console.error(e);log('Chưa đổi được khung theo Job: '+(e.message||e),'WARN')})}}return r})(afcOpenNew);window.afcOpenNew=afcOpenNew;
clearInputsApply=(o=>async function(sel){const r=await o.apply(this,arguments);if(!sel||sel.info!==false)S.wmFrame=null;return r})(clearInputsApply);window.clearInputsApply=clearInputsApply;
document.addEventListener('change',e=>{if(e.target&&e.target.id==='wjAl'&&e.target.value&&pdfDoc)setTimeout(()=>{if(S.wmFrame&&biJob()===e.target.value)return;khungTheoJob(true).then(bao).catch(console.error)},0)});

/* ---- hộp Khung mặc định ---- */
wmfFormHtml=(o=>function(cfg){const j=cfg.job||{},al=WS.al||'',cu=alOf(cfg.jobNo),lech=al&&cu&&al!==cu,trong=WMF_FIELDS.filter(([k])=>['project','drawingNo','jobNo'].includes(k)&&!co(cfg[k])).map(x=>x[1].replace(/ \(.*/,'')),r=(cfg.revs||[])[0]||{};
  const nhac=trong.concat(r.date?[]:['Ngày'],r.by&&r.chk&&r.appr?[]:['Người lập / kiểm / duyệt']),d=rd('wmFrameDef')||{},dr=(d.revs||[])[0]||{};
  const t=lech?`<b>Khung đang ghi AL-${esc(cu)}, bản vẽ này là AL-${esc(al)}${WS.jen?' / JEN'+esc(WS.jen):''}</b> (${esc(WS.why)}). `:al?`Khung theo <b>AL-${esc(al)}${WS.jen?' / JEN'+esc(WS.jen):''}</b> (${esc(WS.why)})${j.tu?`, lấy từ ${esc(j.tu)}`:''}. `:'Chưa biết bản vẽ này của Job nào. Chọn <b>Job đang làm</b> ở bước B thì khung tự đổi theo. ';
  return `<div class="box${lech?' erb':''}" id="wmfJob"><span>${t}${!lech&&nhac.length?`<b style="color:var(--warn)">Còn trống: ${esc(nhac.join(', '))}.</b> `:''}</span>${al?`<button class="sm${lech?' pri':''}" type="button" id="wmfDoi">${lech?'Đổi khung theo AL-'+esc(al):'Lấy lại theo Job'}</button> `:''}<button class="sm" type="button" id="wmfNgay" ${r.date?'hidden':''}>Ngày hôm nay</button> ${!(r.by&&r.chk&&r.appr)&&dr.by?`<button class="sm" type="button" id="wmfTen">Điền ${esc([dr.by,dr.chk,dr.appr].filter(Boolean).join(' / '))}</button>`:''}</div>`
    +o.apply(this,arguments).replace('Lưu thông tin này làm mặc định cho dự án mới (trên máy này)','Lưu đơn vị, khách hàng, người lập / kiểm / duyệt làm mặc định (trên máy này)')})(wmfFormHtml);
wmfDialog=(o=>async function(){if(pdfDoc)try{const g=await jobKhung();if(!S.wmFrame&&g.al)await khungTheoJob(true)}catch(e){console.error(e)}
  const truoc=()=>{const c=S.wmFrame||{};return JSON.stringify(JF.concat(CO).map(k=>c[k]))};wmfCfg();const c0=truoc(),du=(S.wmFrame||{}).project||'';let jb=null;
  const p=o.apply(this,arguments);if(pdfDoc){const b=$('askB'),q=s=>b.querySelector(s),tt=q('#wmfDoi');
    const doi=async()=>{const cu=biJob(),g=await jobKhung(),m=await mauKhung(g),c=dung(g,m);if($('mAsk').hidden||!tt.isConnected||!g.al)return;WMF_FIELDS.forEach(([k])=>{const i=q(`[data-wmf="${k}"]`);if(i)i.value=c[k]==null?'':c[k]});wmfRevRows(b,c.revs);jb={al:g.al,jen:g.jen,f:S.drawing.fileName||'',tu:m?m.ten:'',why:g.why,xong:true};
      const w=q('#wmfJob'),r=c.revs[0]||{},tr=WMF_FIELDS.filter(([k])=>['project','drawingNo'].includes(k)&&!co(c[k])).map(x=>x[1].replace(/ \(.*/,'')).concat(r.date?[]:['Ngày'],r.by&&r.chk&&r.appr?[]:['Người lập / kiểm / duyệt']);let s0=w.querySelector('span');if(!s0){s0=document.createElement('span');w.prepend(s0)}w.className='box';tt.remove();
      s0.innerHTML=`Đã điền theo <b>AL-${esc(g.al)}${g.jen?' / JEN'+esc(g.jen):''}</b>${m?`, lấy từ ${esc(m.ten)}`:''}.${cu&&cu!==g.al?` Khung cũ ghi AL-${esc(cu)}, bấm Huỷ thì giữ chữ cũ.`:''}${tr.length?` <b style="color:var(--warn)">Còn trống: ${esc(tr.join(', '))}.</b>`:''} `;q('#wmfNgay').hidden=!!r.date};
    if(tt){tt.onclick=doi;const j=(S.wmFrame||{}).job||{};if(biJob()&&WS.al&&biJob()!==WS.al&&!j.giu)await doi()}
    if(q('#wmfNgay'))q('#wmfNgay').onclick=()=>{const v=wmfReadRevs(b),d=new Date(),z=n=>String(n).padStart(2,'0');if(v[0])v[0].date=z(d.getDate())+'.'+z(d.getMonth()+1)+'.'+d.getFullYear();wmfRevRows(b,v)};
    if(q('#wmfTen'))q('#wmfTen').onclick=()=>{const d=((rd('wmFrameDef')||{}).revs||[])[0]||{},v=wmfReadRevs(b);if(v[0])['by','chk','appr'].forEach(k=>{if(!v[0][k])v[0][k]=d[k]||''});wmfRevRows(b,v)}}
  const r=await p;if(truoc()!==c0){const c=S.wmFrame,a=alOf(c.jobNo);if(jb&&a===jb.al)c.job=jb;c.job=Object.assign({},c.job,{giu:!!(a&&WS.al&&a!==WS.al)});if(c.project&&(!S.drawing.project||S.drawing.project===du))S.drawing.project=c.project;ghiNho()}return r})(wmfDialog);window.wmfDialog=wmfDialog;
Object.assign(window,{khungTheoJob,wmfTenBv:tenBv});
})();
