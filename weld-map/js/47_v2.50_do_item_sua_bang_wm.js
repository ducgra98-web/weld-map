/* ---------------- v2.50: ô dò tên item (bước C) + sửa trực tiếp bảng Weld Map (bước E) ----------------
   1) Ô "Dò item" trên thanh công cụ bước C: gõ số item (vd 8, hoặc 8,9) -> các bóng số đó trên tờ được tô sáng,
      đếm số bóng tờ này và các tờ khác; Enter / ▶ nhảy tới bóng kế tiếp (sang tờ khác nếu cần), Shift+Enter / ◀ lùi lại,
      Esc / × xóa.
   2) Bảng Weld Map bước E sửa được tại chỗ: Item, Weld Type (sổ xuống), WPS (sổ xuống), NDT VT/MT/PT/RT/UT (sổ xuống),
      Remark (số point). Sửa xong ghi thẳng vào mối hàn (có Hoàn tác) nên bước C, D, F và bản vẽ cập nhật theo.
      Bấm số Weld No. hoặc Sheet để mở mối hàn ở bước C như trước. */
let iskQ='',iskHits=[],iskIdx=-1,iskTok=0,iskOther=null;
function iskKeys(q){return String(q||'').split(/[,;\s]+/).map(imkKey).filter(Boolean)}
function iskOnSheet(s){const c=awEntsCache[s];if(!c)return null;let B;try{B=awBalloonsOf(s,c.v)}catch(e){return []}const ks=iskKeys(iskQ);
  return B.filter(b=>ks.includes(imkKey(b.item))).sort((a,b)=>a.y-b.y||a.x-b.x)}
function iskStyle(){if($('iskCss'))return;const st=document.createElement('style');st.id='iskCss';
  st.textContent=`#iskBox{display:inline-flex;align-items:center;gap:2px;border:1px solid #f08c00;border-radius:6px;padding:0 3px;background:var(--bg2,#fff)}
#iskBox input{width:78px;border:0;outline:0;background:transparent;padding:2px 3px;min-height:0;font-size:12px}
#iskBox button{padding:0 5px;min-height:0;line-height:18px}#iskCnt{font-size:11px;white-space:nowrap;color:#c25e00;font-weight:600}
table.wm td.ed{padding:0 2px}table.wm td.ed input,table.wm td.ed select{border:1px solid transparent;background:transparent;color:inherit;font:inherit;font-size:12.5px;padding:2px 3px;min-height:0;height:22px;border-radius:3px;width:100%;box-sizing:border-box;text-align:inherit}
table.wm td.ed:hover input,table.wm td.ed:hover select,table.wm td.ed input:focus,table.wm td.ed select:focus{border-color:#7aa7e6;background:#fff}
table.wm td.ed select{-webkit-appearance:menulist;appearance:menulist;cursor:pointer}table.wm td.ed input{cursor:text}
table.wm td.ed.tbc select,table.wm td.ed.tbc input{color:var(--err);font-weight:600}table.wm td.go{text-decoration:underline dotted;cursor:pointer}
.wmEdHint{margin:2px 8px;font-size:11.5px}`;document.head.appendChild(st)}
function iskInit(){if($('iskBox'))return;const vt=document.querySelector('#sC .vtools');if(!vt)return;iskStyle();
  const box=document.createElement('span');box.id='iskBox';box.title='Dò tên item: gõ số item (vd 8 hoặc 8,9). Enter = bóng kế tiếp, Shift+Enter = lùi, Esc = xóa';
  box.innerHTML='<span class="small" style="color:#c25e00">🔍</span><input id="iskIn" placeholder="Dò item" autocomplete="off"><span id="iskCnt"></span><button class="sm" id="iskPrev" title="Bóng trước">◀</button><button class="sm" id="iskNext" title="Bóng kế tiếp">▶</button><button class="sm" id="iskClr" title="Xóa (Esc)">×</button>';
  const dd=[...vt.children].find(x=>x.classList&&x.classList.contains('dd')),cad=$('cadBtn'),ref=dd||cad;
  vt.insertBefore(box,ref?ref.nextSibling:null);
  const inp=$('iskIn');let t=null;
  inp.oninput=()=>{clearTimeout(t);t=setTimeout(()=>iskSet(inp.value),180)};
  inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(t);if(iskKeys(inp.value).join()!==iskKeys(iskQ).join())iskSet(inp.value).then(()=>iskGo(e.shiftKey?-1:1));else iskGo(e.shiftKey?-1:1)}
    else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();iskSet('')}};
  $('iskNext').onclick=()=>iskGo(1);$('iskPrev').onclick=()=>iskGo(-1);$('iskClr').onclick=()=>iskSet('')}
async function iskSet(q){iskQ=String(q||'').trim();iskIdx=-1;iskOther=null;const tok=++iskTok;const inp=$('iskIn');if(inp&&inp.value!==q)inp.value=q;
  if(!iskKeys(iskQ).length){iskHits=[];iskDraw();iskCountUi();return}
  if(typeof pdfDoc!=='undefined'&&pdfDoc&&!awEntsCache[curSheet]){try{await awEnts(curSheet)}catch(e){}}
  if(tok!==iskTok)return;iskHits=iskOnSheet(curSheet)||[];iskDraw();iskCountUi();
  /* tờ khác: đếm nền, không chặn */
  const L=typeof liveSheets==='function'?liveSheets():[];const oth=[];
  for(const s of L){if(s===curSheet)continue;try{if(!awEntsCache[s])await awEnts(s)}catch(e){continue}if(tok!==iskTok)return;const h=iskOnSheet(s)||[];if(h.length)oth.push({s,n:h.length})}
  if(tok!==iskTok)return;iskOther=oth;iskCountUi()}
function iskCountUi(){const el=$('iskCnt');if(!el)return;if(!iskKeys(iskQ).length){el.textContent='';el.title='';return}
  const n=iskHits.length,o=iskOther,on=o?o.reduce((a,x)=>a+x.n,0):0;
  el.textContent=(n?(iskIdx>=0?(iskIdx+1)+'/'+n:n)+' bóng':'0 bóng')+(o==null?' …':on?' · tờ khác '+on:'');
  el.title=o&&o.length?'Tờ khác: '+o.map(x=>'tờ '+x.s+' ('+x.n+')').join(', '):(o==null?'Đang dò các tờ khác…':'Không có ở tờ khác');
  el.style.color=n||on?'#c25e00':'var(--err,#d33)'}
async function iskGo(dir){if(!iskKeys(iskQ).length)return;
  if(iskHits.length&&((dir>0&&iskIdx<iskHits.length-1)||(dir<0&&iskIdx>0)||(iskIdx<0))){iskIdx=iskIdx<0?(dir>0?0:iskHits.length-1):iskIdx+dir;iskShow();return}
  /* hết bóng ở tờ này: sang tờ kế tiếp có bóng */
  const o=(iskOther||[]).map(x=>x.s);if(!o.length){if(iskHits.length){iskIdx=dir>0?0:iskHits.length-1;iskShow()}else toast('Không thấy bóng số '+iskQ+' trên các tờ','warn',2500);return}
  const L=[...o,curSheet].sort((a,b)=>a-b),i=L.indexOf(curSheet),ns=L[(i+(dir>0?1:-1)+L.length)%L.length];
  if(ns===curSheet){iskIdx=dir>0?0:iskHits.length-1;iskShow();return}
  await gotoSheet(ns);const q=iskQ;await iskSet(q);if(iskHits.length){iskIdx=dir>0?0:iskHits.length-1;iskShow()}}
function iskShow(){const b=iskHits[iskIdx];iskDraw();iskCountUi();if(!b||!vp1)return;const v=$('viewer'),host=$('pageHost'),p=toView(b.x,b.y);if(!v||!host)return;
  const hx=host.offsetLeft+p.x*zoom,hy=host.offsetTop+p.y*zoom;
  if(hx<v.scrollLeft+40||hx>v.scrollLeft+v.clientWidth-40||hy<v.scrollTop+40||hy>v.scrollTop+v.clientHeight-40){v.scrollLeft=hx-v.clientWidth/2;v.scrollTop=hy-v.clientHeight/2}}
function iskDraw(){const sv=$('overlay');if(!sv)return;const old=sv.querySelector('#iskG');if(old)old.remove();
  if(!iskKeys(iskQ).length||!vp1||(typeof cadModel!=='undefined'&&cadModel&&cadMode))return;
  const H=iskOnSheet(curSheet);if(H==null)return;if(H.length!==iskHits.length||H.some((b,i)=>b!==iskHits[i])){iskHits=H;if(iskIdx>=H.length)iskIdx=-1}
  const g=svgEl('g',{id:'iskG',style:'pointer-events:none'}),cl='#f08c00';
  iskHits.forEach((b,i)=>{const v=toView(b.x,b.y),cur=i===iskIdx;
    g.appendChild(svgEl('circle',{cx:v.x,cy:v.y,r:b.r+(cur?3:2),fill:'#ffd43b','fill-opacity':cur?0.45:0.3,stroke:cl,'stroke-width':cur?2.8:2}));
    if(cur||iskIdx<0){const p=svgEl('circle',{cx:v.x,cy:v.y,r:b.r+3,fill:'none',stroke:cl,'stroke-width':1.6});
      p.appendChild(svgEl('animate',{attributeName:'r',values:`${b.r+3};${b.r+12};${b.r+3}`,dur:'1.2s',repeatCount:'indefinite'}));
      p.appendChild(svgEl('animate',{attributeName:'stroke-opacity',values:'1;0;1',dur:'1.2s',repeatCount:'indefinite'}));g.appendChild(p)}});
  sv.appendChild(g)}
drawOverlay1=(o=>function(){const r=o.apply(this,arguments);try{iskDraw()}catch(e){}return r})(drawOverlay1);
/* đổi tờ bằng cách khác: dò lại cho tờ mới */
gotoSheet=(o=>async function(){const r=await o.apply(this,arguments);try{if(iskKeys(iskQ).length){iskHits=iskOnSheet(curSheet)||[];iskIdx=-1;if(!awEntsCache[curSheet]){const s=curSheet;awEnts(s).then(()=>{if(curSheet===s){iskHits=iskOnSheet(s)||[];iskDraw();iskCountUi()}}).catch(()=>{})}iskDraw();iskCountUi()}}catch(e){}return r})(gotoSheet);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(iskInit,30));else setTimeout(iskInit,30);
window.addEventListener('load',()=>setTimeout(iskInit,30));

/* ---------------- bảng Weld Map sửa tại chỗ ---------------- */
const WME_JT=[['Fillet','FW'],['Groove','BW (Groove)'],['Butt','BW (Butt)'],['Fillet + Groove','FW&BW'],['Plug / Slot','PW'],['Other','OTH'],['TBC','TBC']];
function wmeOpt(list,cur){return list.map(([v,t])=>`<option value="${esc(v)}"${String(v)===String(cur)?' selected':''}>${esc(t)}</option>`).join('')}
function wmeCells(w){const jt=w.jointType||'TBC',hasJt=WME_JT.some(x=>x[0]===jt);
  const jtL=(hasJt?[]:[[jt,weldTypeCode(jt)]]).concat(WME_JT);
  const multi=!!w.wps2,wpsL=[['','TBC']].concat(multi?[['__keep',wpsLabel(w)]]:[]).concat((S.wpsDb||[]).map(d=>[d.no,d.no]));
  if(w.wps&&!multi&&!(S.wpsDb||[]).some(d=>d.no===w.wps))wpsL.push([w.wps,w.wps]);
  const ndt=k=>{const cur=w[k]||'',q=typeof NDT_QUICK!=='undefined'?NDT_QUICK:['100%','10%','5%','1%','-'];
    const L=[['','']].concat(cur&&!q.includes(cur)?[[cur,cur]]:[]).concat(q.map(v=>[v,v]));return `<td class="ed"><select data-wme="${k}" title="${k.toUpperCase()}">${wmeOpt(L,cur)}</select></td>`};
  return {
    item:`<td class="ed l"><input data-wme="items" value="${esc(w.items||'')}" placeholder="-" title="Item (A-B). Sửa ở đây cập nhật luôn mối hàn ${esc(w.id)}" style="min-width:${Math.max(60,String(w.items||'').length*7.5+14)}px"></td>`,
    jt:`<td class="ed${weldTypeCode(jt)==='TBC'?' tbc':''}"><select data-wme="jointType" title="Weld Type">${wmeOpt(jtL,jt)}</select></td>`,
    wps:`<td class="ed l${w.wps?'':' tbc'}"><select data-wme="wps" title="WPS">${wmeOpt(wpsL,multi?'__keep':(w.wps||''))}</select></td>`,
    ndt,
    pts:`<td class="ed"><span style="display:inline-flex;align-items:center;gap:2px"><input type="number" min="1" step="1" data-wme="qty" value="${esc(+w.qty||1)}" style="width:52px;text-align:right" title="Số point"><span>${(+w.qty||1)>1?'points':'point'}</span></span></td>`}}
renderE=(o=>function(){const r=o.apply(this,arguments);try{wmeApply()}catch(e){console.error(e)}return r})(renderE);
function wmeApply(){const t=$('eTbl');if(!t)return;iskStyle();
  t.querySelectorAll('tbody tr[data-uid]').forEach(tr=>{const w=getW(tr.dataset.uid);if(!w)return;const td=tr.children;if(td.length<11)return;const c=wmeCells(w);
    const rep=(i,h)=>{const tmp=document.createElement('tbody');tmp.innerHTML='<tr>'+h+'</tr>';td[i].replaceWith(tmp.firstChild.firstChild)};
    rep(10,c.pts);['ut','rt','pt','mt','vt'].forEach((k,j)=>rep(8-j,c.ndt(k)));rep(3,c.wps);rep(2,c.jt);rep(0,c.item);
    td[1].classList.add('go');td[1].title='Mở '+w.id+' ở bước C';td[9].classList.add('go');td[9].title='Mở '+w.id+' ở bước C'});
  if(!$('wmEdHint')){const h=document.createElement('div');h.id='wmEdHint';h.className='wmEdHint muted';h.textContent='Sửa thẳng trong bảng: Item, Weld Type, WPS, NDT, số point. Bấm số W hoặc Sheet để mở mối hàn ở bước C.';t.before(h)}}
function wmeSet(w,k,v){if(k==='qty')v=Math.max(1,parseInt(v,10)||1);
  if(k==='wps'){if(v==='__keep')return false;if((w.wps||'')===v&&!w.wps2)return false;pushUndo();
    (typeof WPS_KEYS!=='undefined'?WPS_KEYS:['wps','wps2']).forEach(x=>w[x]='');w.wps=v;w.wpsAuto=false;w.wpsOverride=false;w.wpsOverrideReason='';
    if(typeof wpsManualUid!=='undefined')wpsManualUid=w.uid;return true}
  if(String(w[k]==null?'':w[k])===String(v))return false;pushUndo();w[k]=v;
  if(k==='items'){w.itemsAuto=false;if(typeof bomDimFill==='function')bomDimFill(w)}
  if(k==='jointType'&&typeof sizeFill==='function')sizeFill(w);
  if(k==='qty')w.qtyVerified=true;
  return true}
function wmeChange(e){const el=e.target.closest&&e.target.closest('[data-wme]');if(!el)return;const tr=el.closest('tr[data-uid]'),w=tr&&getW(tr.dataset.uid);if(!w)return;
  const k=el.dataset.wme;let ok=false;try{ok=wmeSet(w,k,el.value)}catch(er){console.error(er)}
  if(!ok)return;selUid=w.uid;const keep={k,uid:w.uid};refreshAll();
  if(k==='wps'&&w.wps&&typeof wpsCheck==='function'){const c=wpsCheck(w);if(c.status!=='SUPPORTED')toast(`${w.id} – ${wpsLabel(w)}: ${wcLabel(c.status)}`,'warn',4000)}
  toast(`${w.id}: đã cập nhật ${({items:'Item',jointType:'Weld Type',wps:'WPS',qty:'số point'})[k]||k.toUpperCase()}`,'ok',1400);
  /* giữ chỗ con trỏ để sửa tiếp */
  const n=document.querySelector(`#eTbl tr[data-uid="${keep.uid}"] [data-wme="${keep.k}"]`);if(n&&k!=='items'&&k!=='qty')n.focus()}
function wmeBind(){const h=$('eHost');if(!h||h.__wme)return;h.__wme=1;
  h.addEventListener('change',wmeChange);
  h.addEventListener('keydown',e=>{const el=e.target;if(!el.dataset||!el.dataset.wme||el.tagName!=='INPUT')return;
    if(e.key==='Enter'){e.preventDefault();el.blur()}else if(e.key==='Escape'){const w=getW(el.closest('tr').dataset.uid);if(w){el.value=el.dataset.wme==='qty'?(+w.qty||1):(w[el.dataset.wme]||'');el.blur()}}});
  /* bấm vào ô sửa: không nhảy sang bước C; chỉ Weld No. / Sheet / dòng trống mới mở bước C */
  h.addEventListener('click',e=>{if(e.target.closest('[data-wme],td.ed')){e.stopImmediatePropagation();const tr=e.target.closest('tr[data-uid]');
      if(tr&&selUid!==tr.dataset.uid){selUid=tr.dataset.uid;h.querySelectorAll('tr.sel').forEach(x=>x.classList.remove('sel'));tr.classList.add('sel')}}},true)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(wmeBind,0));else setTimeout(wmeBind,0);
