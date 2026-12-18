/* ---------------- v2.50.1: xem trước PDF Weld Map ngay cạnh bảng ở bước E ----------------
   Khung bên phải bảng Weld Map hiện đúng tờ PDF WM sẽ xuất (bản vẽ + ô W + mũi tên + bảng WM trên tờ, theo tùy chọn bước F).
   Tự vẽ lại khi sửa bảng / đổi mối hàn. Chọn tờ bằng ◀ ▶ hoặc theo ô "Tờ" của bảng; −/+ phóng to; "Mở PDF" mở tờ đó ở tab mới. */
let epvSheet=null,epvZoom=1,epvKey='',epvBytes=null,epvBusy=false,epvAgain=false,epvT=null,epvUrl=null;
function epvPref(k,v){try{if(v===undefined)return localStorage.getItem('wm_epv_'+k);localStorage.setItem('wm_epv_'+k,v)}catch(e){return null}}
function epvInit(){if($('ePrev'))return;const tw=document.querySelector('#sE .tw'),host=$('eHost'),cards=$('eCards');if(!tw||!host)return;
  const st=document.createElement('style');st.textContent=`#sE .tw.epv{display:flex;align-items:stretch}
#eLeft{flex:0 0 auto;min-width:0}
#ePrev{flex:1 1 0;min-width:300px;position:sticky;top:0;align-self:flex-start;height:100%;display:flex;flex-direction:column;border-left:1px solid var(--line);background:var(--panel)}
#ePrev .bar{display:flex;gap:4px;align-items:center;padding:4px 6px;border-bottom:1px solid var(--line);flex-wrap:wrap}
#ePrev .bar button{padding:0 7px;min-height:0;line-height:22px}
#ePrevBody{flex:1 1 0;overflow:auto;padding:6px;text-align:center;background:#5b6270;cursor:grab;overscroll-behavior:contain}
#ePrevBody canvas{background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.4);display:block;margin:0 auto}
#ePrevMsg{color:#eef;font-size:12px;padding:20px 8px}
body.epvoff #ePrev{display:none}#ePrevShow{display:none}body.epvoff #ePrevShow{display:inline-block}`;document.head.appendChild(st);
  const left=document.createElement('div');left.id='eLeft';tw.insertBefore(left,host);left.appendChild(host);if(cards)left.appendChild(cards);
  const p=document.createElement('div');p.id='ePrev';
  p.innerHTML=`<div class="bar"><b class="small">PDF Weld Map</b><button class="sm" id="epvPrev" title="Tờ trước">◀</button><span class="small" id="epvLbl"></span><button class="sm" id="epvNext" title="Tờ sau">▶</button>
<span class="grow" style="flex:1"></span><button class="sm" id="epvOut" title="Thu nhỏ">−</button><span class="small" id="epvZ" style="width:38px;text-align:center"></span><button class="sm" id="epvIn" title="Phóng to">+</button>
<button class="sm" id="epvOpen" title="Mở tờ PDF này ở tab mới">Mở PDF</button><button class="sm" id="epvHide" title="Ẩn khung xem PDF">✕</button></div>
<div id="ePrevBody"><div id="ePrevMsg">Đang tạo PDF…</div></div>`;
  tw.appendChild(p);tw.classList.add('epv');
  const show=document.createElement('button');show.id='ePrevShow';show.className='sm';show.textContent='Hiện PDF Weld Map';show.title='Hiện khung xem PDF Weld Map cạnh bảng';
  const sh=document.querySelector('#sE .sh #eXlsx');if(sh)sh.before(show);
  if(epvPref('off')==='1')document.body.classList.add('epvoff');
  show.onclick=()=>{document.body.classList.remove('epvoff');epvPref('off','0');epvKey='';epvSoon(0)};
  $('epvHide').onclick=()=>{document.body.classList.add('epvoff');epvPref('off','1')};
  $('epvPrev').onclick=()=>epvStep(-1);$('epvNext').onclick=()=>epvStep(1);
  $('epvIn').onclick=()=>{epvZoom=Math.min(6,+(epvZoom*1.25).toFixed(3));epvDraw()};$('epvOut').onclick=()=>{epvZoom=Math.max(0.4,+(epvZoom/1.25).toFixed(3));epvDraw()};
  $('epvOpen').onclick=()=>{if(!epvBytes)return toast('PDF chưa tạo xong','warn');if(epvUrl)URL.revokeObjectURL(epvUrl);epvUrl=URL.createObjectURL(new Blob([epvBytes],{type:'application/pdf'}));window.open(epvUrl,'_blank')};
  /* v2.50.2: lăn chuột trên PDF để phóng to / thu nhỏ quanh con trỏ; kéo chuột để di chuyển */
  const body=$('ePrevBody');let zt=null;
  body.addEventListener('wheel',e=>{const cv=$('ePrevCv');if(!cv)return;e.preventDefault();
    const f=Math.pow(1.0015,-(e.deltaMode===1?e.deltaY*30:e.deltaY)),nz=Math.min(6,Math.max(0.4,epvZoom*f));if(nz===epvZoom)return;
    const r=cv.getBoundingClientRect(),px=r.width?(e.clientX-r.left)/r.width:.5,py=r.height?(e.clientY-r.top)/r.height:.5,k=nz/epvZoom;epvZoom=nz;
    cv.style.width=(parseFloat(cv.style.width)*k)+'px';cv.style.height=(parseFloat(cv.style.height)*k)+'px';
    const r2=cv.getBoundingClientRect();body.scrollLeft+=r2.left+px*r2.width-e.clientX;body.scrollTop+=r2.top+py*r2.height-e.clientY;
    $('epvZ').textContent=Math.round(epvZoom*100)+'%';clearTimeout(zt);zt=setTimeout(()=>epvDraw(),220)},{passive:false});
  let drag=null;
  body.addEventListener('pointerdown',e=>{if(e.button!==0||!$('ePrevCv'))return;drag={x:e.clientX,y:e.clientY,l:body.scrollLeft,t:body.scrollTop};body.style.cursor='grabbing';try{body.setPointerCapture(e.pointerId)}catch(_){}});
  body.addEventListener('pointermove',e=>{if(!drag)return;body.scrollLeft=drag.l-(e.clientX-drag.x);body.scrollTop=drag.t-(e.clientY-drag.y)});
  const up=()=>{drag=null;body.style.cursor=''};body.addEventListener('pointerup',up);body.addEventListener('pointercancel',up);
  if(window.ResizeObserver)new ResizeObserver(()=>{if(curSec==='sE')epvDrawSoon()}).observe(p)}
function epvSheets(){return typeof liveSheets==='function'?liveSheets():Array.from({length:nPages()},(_,i)=>i+1)}
function epvCurSheet(){const L=epvSheets();if(!L.length)return null;
  if(typeof eSheet!=='undefined'&&eSheet&&L.includes(+eSheet))return +eSheet;
  if(epvSheet&&L.includes(epvSheet))return epvSheet;
  const w=getW(selUid);if(w&&L.includes(w.sheet))return w.sheet;return L.includes(curSheet)?curSheet:L[0]}
function epvStep(d){const L=epvSheets(),s=epvCurSheet();if(!L.length)return;const n=L[(L.indexOf(s)+d+L.length)%L.length];
  if(typeof eSheet!=='undefined'&&eSheet){eSheet=String(n);epvSheet=n;renderE()}else{epvSheet=n;epvSoon(0)}}
function epvOpts(){const c=id=>{const e=$(id);return e?!!e.checked:null};return {tb:c('fTB')??false,tbl:c('fTbl')??true,cad:c('fCad')??true}}
function epvSoon(ms){clearTimeout(epvT);epvT=setTimeout(epvBuild,ms==null?500:ms)}
async function epvBuild(){if(!$('ePrev')||document.body.classList.contains('epvoff')||curSec!=='sE')return;
  const msg=t=>{const b=$('ePrevBody');if(b)b.innerHTML=`<div id="ePrevMsg">${esc(t)}</div>`};
  const s=epvCurSheet();const L=epvSheets();$('epvLbl').textContent=s?`Tờ ${s} / ${L.length}`:'';
  if(!pdfBytes||!s){epvBytes=null;epvKey='';return msg('Mở bản vẽ PDF ở bước A để xem PDF Weld Map.')}
  if(!window.PDFLib){return msg('Thư viện pdf-lib không tải được nên không xem trước được PDF.')}
  const o=epvOpts(),c=S.cad&&S.cad[s];
  const key=JSON.stringify([s,o,S.welds.filter(w=>w.sheet===s),S.settings,S.weldMap,S.drawing,c?[c.edited,c.next,(c.ents||[]).length]:0,(S.welds||[]).length,typeof APP_VERSION!=='undefined'?APP_VERSION:'']);
  if(key===epvKey&&epvBytes){return epvDraw()}
  if(epvBusy){epvAgain=true;return}epvBusy=true;
  try{const out=await buildPdf([s],o.tb,false,o.tbl,o.cad);epvBytes=out;epvKey=key;await epvDraw()}
  catch(e){console.error(e);msg('Không tạo được PDF xem trước: '+(e.message||e))}
  finally{epvBusy=false;if(epvAgain){epvAgain=false;epvSoon(50)}}}
let epvDT=null;function epvDrawSoon(){clearTimeout(epvDT);epvDT=setTimeout(()=>epvDraw(),120)}
let epvTok=0;
async function epvDraw(){const b=$('ePrevBody');if(!b||!epvBytes)return;const tok=++epvTok;
  $('epvZ').textContent=Math.round(epvZoom*100)+'%';
  let doc;try{doc=await pdfjsLib.getDocument({data:epvBytes.slice(0),isEvalSupported:false}).promise}catch(e){b.innerHTML=`<div id="ePrevMsg">Không đọc được PDF xem trước.</div>`;return}
  try{const pg=await doc.getPage(1),v0=pg.getViewport({scale:1}),bw=Math.max(200,b.clientWidth-14),fit=bw/v0.width,dpr=window.devicePixelRatio||1;
    let sc=fit*epvZoom*dpr;const maxPx=30e6;if(v0.width*v0.height*sc*sc>maxPx)sc=Math.sqrt(maxPx/(v0.width*v0.height));
    const vp=pg.getViewport({scale:sc}),cv=document.createElement('canvas');cv.width=Math.floor(vp.width);cv.height=Math.floor(vp.height);
    cv.style.width=Math.floor(v0.width*fit*epvZoom)+'px';cv.style.height=Math.floor(v0.height*fit*epvZoom)+'px';
    const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);await pg.render({canvasContext:ctx,viewport:vp}).promise;
    if(tok!==epvTok)return;cv.id='ePrevCv';cv.title='Lăn chuột để phóng to / thu nhỏ, kéo để di chuyển';const sl=b.scrollLeft,stp=b.scrollTop;b.innerHTML='';b.appendChild(cv);b.scrollLeft=sl;b.scrollTop=stp}
  catch(e){console.error(e)}finally{try{doc.destroy()}catch(e){}}}
renderE=(o=>function(){const r=o.apply(this,arguments);try{epvInit();epvSoon()}catch(e){console.error(e)}return r})(renderE);
