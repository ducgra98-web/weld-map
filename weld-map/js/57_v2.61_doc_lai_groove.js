/* ===== v2.61: GROOVE TRONG WPS (yêu cầu của người dùng, 31/12/2026: "không đọc được độ dày groove trong WPS") =====
   Nguyên nhân: bộ WPS lưu trong Weld Map cũ được đọc bằng bản trước 2.57. Bản đó dừng ở chữ "Mối hàn ngấu hoàn toàn" đứng trước dấu ≥
   nên ô dạng "≥ N mm" thành trống (hiện ">= null"), ô dạng "3 ~ 24" vẫn đọc được. Bước B lấy lại bộ cũ đó nên đọc đúng rồi vẫn thiếu.
   - Đọc thêm các cách ghi dải: ≧, ⩾, >, dấu ≥ ≤ của font Symbol, "3 ≤ T ≤ 24", "12 mm and over", "up to 24", "Max. 24".
   - Bộ WPS thiếu ô: tự điền từ bộ khác đọc cùng tài liệu; còn thiếu thì có nút đọc lại đúng tài liệu đó (ổ O: hoặc chọn file).
   - Đọc lại chỉ điền ô TRỐNG, không đè ô đã có. Không suy ra số: WPS không ghi giới hạn dưới thì hiện đúng "<= N". */
(function(){
const SYM=s=>String(s==null?'':s).replace(/[\uf0b3\u2267\u2a7e\u2a88]/g,'≥').replace(/[\uf0a3\u2266\u2a7d\u2a87]/g,'≤').replace(/\uf07e|\u223c|\uff5e|\u02dc/g,'~').replace(/\uf0b8/g,'÷').replace(/＞/g,'>').replace(/＜/g,'<');
wpsPdfItems=(o=>async function(){const r=await o.apply(this,arguments);r.forEach(t=>{t.s=SYM(t.s)});return r})(wpsPdfItems);
wpsPdfRange=(o=>function(s){const t=SYM(s).normalize('NFC').replace(/(\d),(?=\d)/g,'$1.').replace(/\s+/g,' ').trim();if(/\dT\b|\bT\s*\/\s*\d/i.test(t))return null; /* "T/2 to 2T": tính theo chiều dày mẫu thử, không phải mm */
  const r=o.call(this,t);if(r&&(r[0]!=null||r[1]!=null))return r;
  const N='(\\d+(?:\\.\\d+)?)\\s*(?:mm)?\\s*';let m;
  if((m=new RegExp(N+'(?:≤|<=|<)\\s*[A-Za-z]{1,3}\\s*(?:≤|<=|<)\\s*'+N,'i').exec(t)))return [+m[1],+m[2]];
  if((m=new RegExp('(?:up\\s*to|not\\s*(?:over|exceeding)|max(?:imum)?\\.?\\s*:?|≤|<=|<)\\s*'+N,'i').exec(t)))return [null,+m[1]];
  if((m=new RegExp('(?:over|above|from|>)\\s*'+N,'i').exec(t)))return [+m[1],null];
  return r})(wpsPdfRange);

/* ---- điền ô trống ---- */
const KEY=['rev','process','pqr','std','base','fillet','pos','aws','brand'],LBL={rev:'Rev',process:'Process',pqr:'PQR',std:'Standard',base:'Base metal',fillet:'Fillet',pos:'Position',aws:'AWS class',brand:'Brand'};
/** các ô của WPS `d` đang trống mà `x` có. d, x: bản ghi WPS */
wpsThem=function(d,x){const L=KEY.filter(k=>!d[k]&&x[k]).map(k=>LBL[k]),raw=x._raw&&x._raw.groove||x.grooveTxt||'';if(!wpsGrooveCo(d)&&wpsGrooveCo({groove:x.groove,grooveTxt:raw}))L.push('Groove');if(!(d.groups||[]).length&&(x.groups||[]).length)L.push('Nhóm base metal');if(!d.od&&x.od)L.push('Pipe OD');return L};
function dien(d,x){const L=wpsThem(d,x);if(!L.length)return L;KEY.forEach(k=>{if(!d[k]&&x[k])d[k]=x[k]});if(L.includes('Groove')){d.groove=x.groove.slice();const t=x._raw&&x._raw.groove||x.grooveTxt;if(t)d.grooveTxt=wpsPdfClean(t).slice(0,60)}if(L.includes('Nhóm base metal'))d.groups=x.groups.slice();if(L.includes('Pipe OD')){d.od=x.od;d.odRange=x.odRange}return L}
/* WPS đã lưu: nhóm vật liệu theo đúng chữ trong ô Base metal, như khi đọc mới */
normalizeProject=(o=>function(){const P=o.apply(this,arguments);try{(P.wpsDb||[]).forEach(d=>{if(d&&d.user&&!(d.groups||[]).length&&d.base)d.groups=wpsPdfGroups(d.base)})}catch(e){console.error(e)}return P})(normalizeProject);
/* hai lần đọc cùng một tài liệu: bộ thiếu lấy ô trống từ bộ đủ */
const khoa=d=>{const f=wpsDoc(d);return f?oDocKey(f)+'|'+oRev(f):''};
wpsSets=(o=>async function(){const L=await o.apply(this,arguments);if(!L||L._bu)return L;
  L.filter(x=>!x.base&&x.lack).forEach(x=>{let n=0;x.rows.forEach(d=>{const k=khoa(d);if(!k)return;L.forEach(y=>{if(y===x||y.base)return;const q=y.rows.find(r=>r.no===d.no&&khoa(r)===k);if(q)n+=dien(d,q).length})});if(n){x.sig=wpsSig(x.rows);x.lack=x.rows.filter(d=>wpsLack(d).length).length}});
  for(let i=0;i<L.length;i++)for(let j=L.length-1;j>i;j--)if(L[i].sig===L[j].sig&&!L[i].base&&!L[j].base){const a=L[i],b=L[j];['als','jens','files','docs'].forEach(k=>b[k].forEach(v=>{if(!a[k].includes(v))a[k].push(v)}));a.at=Math.max(a.at,b.at);a.here=a.here||b.here;L.splice(j,1)}
  L.sort((a,b)=>a.lack/a.rows.length-b.lack/b.rows.length||b.at-a.at);Object.defineProperty(L,'_bu',{value:true});return L})(wpsSets);

/* ---- đọc lại đúng tài liệu ---- */
/** WPS của danh mục đang mở còn thiếu ô và biết tài liệu nguồn: {rows, doc} */
function thieu(){const L=S.wpsDb.filter(d=>d.user&&wpsMissing(d).length),c={};L.forEach(d=>{const f=wpsDoc(d);if(f)c[f]=(c[f]||0)+1});return {rows:L,doc:Object.keys(c).sort((a,b)=>c[b]-c[a])[0]||''}}
/** chữ của các dòng nói về chiều dày trên trang WPS chi tiết, để thấy WPS ghi gì khi vẫn chưa đọc được */
function dongDay(items,no){const L=wpsPdfLines(items),p=(L.find(l=>new RegExp('WPS\\s*No.*'+no.replace(/[^A-Z0-9]+/gi,'[^A-Z0-9]*'),'i').test(l.s))||{}).p;return p?L.filter(l=>l.p===p&&/thickness|chiều dày|groove|CJP|ngấu/i.test(l.s)).slice(0,6).map(l=>l.s):[]}
/** điền ô trống từ một tệp PDF đã đọc. Trả {fill:[{no,L}], con:[bản ghi còn thiếu], co: số WPS khớp} */
async function docLai(bytes,name,quiet){
  const r=await wpsReadAny(bytes,name),R={fill:[],con:[],co:0,scan:r.scan,dong:{}};if(r.scan)return R;
  const M=S.wpsDb.filter(d=>d.user).map(d=>({d,x:r.rows.find(q=>q.no===wpsPdfNorm(d.no))})).filter(q=>q.x);R.co=M.length;if(!M.length)return R;
  if(M.some(q=>wpsThem(q.d,q.x).length)){pushUndo();M.forEach(q=>{const L=dien(q.d,q.x);if(L.length)R.fill.push({no:q.d.no,L,d:q.d})});
    const al=wpsMainAl(S.wpsDb),kd=wpsDwgKind();wpsFillBy(S.wpsDb.filter(d=>alOf(d.no)===al&&(k=>!k||k===kd)(wpsKind(d))).map(d=>d.no));refreshAll();await wpsRemember();wpsBarLoad(false)}
  R.con=M.map(q=>q.d).filter(d=>wpsMissing(d).length);R.con.forEach(d=>{d.daDocLai=true});if(R.con.length&&!quiet){const it=await wpsPdfItems(bytes);R.con.forEach(d=>{R.dong[d.no]=dongDay(it,d.no)})}
  log(`Đọc lại WPS ${name}: điền ${R.fill.length} WPS`+(R.con.length?`, còn thiếu ${R.con.map(d=>d.no).join(', ')}`:''),'OK');return R}
function ketQua(R,name){
  if(R.scan)return ask('Đọc lại WPS',`<p><b>${esc(name)}</b> là bản scan, không có chữ để đọc. Bấm ✎ ở từng WPS để nhập Groove theo bản giấy.</p>`);
  if(!R.co)return ask('Đọc lại WPS',`<p>Trong <b>${esc(name)}</b> không có WPS nào của danh mục đang mở. Chọn đúng file WPS của Job này.</p>`);
  if(!R.con.length)return toast(R.fill.length?`Đã điền từ ${name}: ${R.fill.map(x=>wpsShortTxt(x.no)+' Groove '+wpsGrooveHien(x.d)).join(', ')}.`:'Các WPS đã đủ ô, không có gì phải điền.','ok',9000);
  return ask('Đọc lại WPS',`${R.fill.length?`<p>Đã điền ${R.fill.map(x=>`<b>${esc(x.no)}</b> (${esc(x.L.join(', '))})`).join('; ')}.</p>`:''}<p><b>Còn ${R.con.length} WPS chưa đủ ô.</b> Chữ trong file ở phần chiều dày:</p>${R.con.map(d=>`<p style="margin:6px 0"><b>${esc(d.no)}</b>, thiếu ${esc(wpsMissing(d).join(', '))}<br><span class="small">${(R.dong[d.no]||[]).map(esc).join('<br>')||'không thấy dòng chiều dày nào'}</span></p>`).join('')}<p class="small muted">Bấm ✎ ở WPS đó để nhập theo bản gốc.</p>`,[{label:'Đóng',value:null}],true)}
/** tìm lại đúng tài liệu trên ổ O:; hoi=true khi do người dùng bấm */
async function tuOdia(doc,hoi){const root=await oRoot(hoi);if(!root)return null;const al=wpsMainAl(S.wpsDb),top=(await oTops(root)).find(t=>alOf(t)===al);if(!top)throw new Error('không thấy thư mục AL-'+al);
  const k=oDocKey(doc),tim=F=>F.filter(f=>oDocKey(f.p.split('\\').pop())===k).sort((a,b)=>(b.p.endsWith('\\'+doc)-a.p.endsWith('\\'+doc))||oRev(b.p.split('\\').pop())-oRev(a.p.split('\\').pop()))[0];
  const sn=await oSnap();let c=sn?tim(sn.files.filter(f=>f.p.startsWith(top+'\\')&&/\.pdf$/i.test(f.p))):null;if(!c){if(hoi)prog(.2,'Đang tìm '+doc+' trên ổ O:…');c=tim((await oWalk(root,top)).files)}if(!c)throw new Error('không thấy '+doc+' trong thư mục AL-'+al);
  const f=c.h?await c.h.getFile():await oFile(root,c.p);return {bytes:new Uint8Array(await f.arrayBuffer()),name:c.p.split('\\').pop()}}
async function docO(){const T=thieu();if(!T.doc)return;try{const f=await tuOdia(T.doc,true);if(!f)return;prog(.6,'Đang đọc '+f.name);const R=await docLai(f.bytes,f.name);prog(0);return ketQua(R,f.name)}catch(e){prog(0);if(e&&e.name==='AbortError')return;console.error(e);toast('Chưa đọc lại được từ ổ O: '+(e.message||e)+'. Bấm Chọn file WPS để chọn bằng tay.','warn',9000)}}
function docFile(){const i=document.createElement('input');i.type='file';i.accept='.pdf,application/pdf';i.onchange=async()=>{const f=i.files[0];if(!f)return;try{prog(.5,'Đang đọc '+f.name);const R=await docLai(new Uint8Array(await f.arrayBuffer()),f.name);prog(0);ketQua(R,f.name)}catch(e){prog(0);console.error(e);toast('Không đọc được PDF: '+(e.message||e),'err',7000)}};i.click()}
wpsBar=(o=>function(){const r=o.apply(this,arguments);try{const b=$('bWpsJob');if(!b)return r;const c=$('wpsThieu');if(c)c.remove();const T=thieu();if(!T.rows.length)return r;
  const g=T.rows.filter(d=>!wpsGrooveCo(d));
  b.insertAdjacentHTML('beforeend',`<div id="wpsThieu" class="box erb" style="margin:8px 0 0;display:flex;gap:10px;flex-wrap:wrap;align-items:center"><span style="flex:1 1 320px">${g.length?`<b>${g.length} WPS chưa có Groove:</b> ${esc(g.map(d=>wpsShortTxt(d.no)).join(', '))}.`:`<b>${T.rows.length} WPS thiếu ô:</b> ${esc(T.rows.map(d=>wpsShortTxt(d.no)+' ('+wpsMissing(d).join(', ')+')').join('; '))}.`}${T.rows.every(d=>d.daDocLai)?' Đã đọc lại file mà vẫn chưa thấy, bấm ✎ ở từng WPS để nhập theo bản gốc.':T.doc?` Bộ này lấy từ <b>${esc(T.doc)}</b>. Đọc lại file đó để điền ô trống.`:' Đọc lại file WPS để điền ô trống.'}</span>${T.doc?'<button class="pri sm" id="wtO">Đọc lại từ ổ O:</button>':''}<button class="sm" id="wtF">Chọn file WPS…</button></div>`);
  if($('wtO'))$('wtO').onclick=docO;$('wtF').onclick=docFile}catch(e){console.error(e)}return r})(wpsBar);
/* mở bản vẽ mới mà bộ WPS lấy được còn thiếu ô: máy đang có quyền xem ổ O: thì tự đọc lại, không hỏi */
wpsAutoSet56=(o=>async function(){const r=await o.apply(this,arguments);if(r){const T=thieu();if(T.doc)tuOdia(T.doc,false).then(f=>f&&docLai(f.bytes,f.name,true)).then(R=>{if(R&&R.fill.length)toast(`Đã đọc lại ${T.doc}, điền ${R.fill.length} WPS còn thiếu ô.`,'ok',7000)}).catch(e=>log('Chưa tự đọc lại được WPS: '+(e.message||e),'WARN'))}return r})(wpsAutoSet56);
Object.assign(window,{wpsPdfItems,wpsPdfRange,wpsThem,wpsDocLai:docLai,wpsSets,wpsBar});
})();
