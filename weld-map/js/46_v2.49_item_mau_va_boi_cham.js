/* ===== v2.49: tô màu bóng số ITEM đang đối chiếu BOM =====
   Chọn 1 mối hàn: các bóng số ITEM (vòng tròn có số) của những item trong khung "Đối chiếu BOM"
   được khoanh màu trên bản vẽ, mỗi item 1 màu; khung Đối chiếu BOM có ô số cùng màu.
   Rê chuột / bấm vào khung của 1 item (vd Item 4): mọi bóng số 4 trên tờ được tô đậm, nhấp nháy để dễ dò.
   Chỉ là lớp hiển thị trên màn hình: không vào PDF / DXF / Excel. */
const IMK_COL=['#1c7ed6','#2f9e44','#ae3ec9','#e03131','#0ca678','#f08c00','#d6336c','#4263eb','#74b816','#1098ad','#7048e8','#c2255c'];
let imkHot=null,imkWait=null;
function imkKey(it){return String(it==null?'':it).trim().replace(/@\d+$/,'').toUpperCase()}
/* item đang đối chiếu của mối hàn: [{item, slot, col}] (mỗi item 1 màu, theo thứ tự khối) */
function imkItems(w){const out=[],seen=new Set();if(!w)return out;
  let sides=[];try{sides=typeof itemSides==='function'?itemSides(w):[]}catch(e){}
  const gOf=it=>{const i=sides.findIndex(sd=>(sd.items||[]).some(x=>imkKey(x)===it));return i<0?0:i};
  try{bomSlots(w).forEach(s=>{if(!bomSlotOn(w,s))return;const it=imkKey(bomSlotItemRaw(w,s));if(!it||it==='-'||seen.has(it))return;seen.add(it);out.push({item:it,slot:s,g:gOf(it),col:IMK_COL[out.length%IMK_COL.length]})})}catch(e){console.error(e)}
  return out}
function imkSlotItem(w,s){try{if(!bomSlotOn(w,s))return null;const it=imkKey(bomSlotItemRaw(w,s));return it&&it!=='-'?it:null}catch(e){return null}}
function imkDraw(){const sv=$('overlay');if(!sv)return;const old=sv.querySelector('#imkG');if(old)old.remove();
  if(!vp1||(typeof cadModel!=='undefined'&&cadModel&&cadMode)||S.settings&&S.settings.imkOff)return;
  const w=getW(selUid);if(!w||w.sheet!==curSheet)return;const L=imkItems(w);if(!L.length)return;
  const c=awEntsCache[curSheet];
  if(!c){if(!pdfDoc||imkWait===curSheet)return;const s=curSheet;imkWait=s;awEnts(s).then(()=>{imkWait=null;if(curSheet===s)imkDraw()}).catch(()=>{imkWait=null});return}
  let B;try{B=awBalloonsOf(curSheet,c.v)}catch(e){return}
  const ag=imkActG(w),col=new Map(L.filter(x=>ag==null||x.g===ag).map(x=>[x.item,x.col])),g=svgEl('g',{id:'imkG',style:'pointer-events:none'});
  const hot=[];
  B.forEach(b=>{const k=imkKey(b.item);if(!col.has(k))return;if(k===imkHot){hot.push(b);return}const v=toView(b.x,b.y);
    g.appendChild(svgEl('circle',{cx:v.x,cy:v.y,r:b.r+1.6,fill:col.get(k),'fill-opacity':0.14,stroke:col.get(k),'stroke-width':1.4}))});
  hot.forEach(b=>{const v=toView(b.x,b.y),cl=col.get(imkKey(b.item));
    g.appendChild(svgEl('circle',{cx:v.x,cy:v.y,r:b.r+2.5,fill:cl,'fill-opacity':0.25,stroke:cl,'stroke-width':2.6}));
    const p=svgEl('circle',{cx:v.x,cy:v.y,r:b.r+3,fill:'none',stroke:cl,'stroke-width':1.6});
    const a=svgEl('animate',{attributeName:'r',values:`${b.r+3};${b.r+11};${b.r+3}`,dur:'1.2s',repeatCount:'indefinite'});p.appendChild(a);
    const o=svgEl('animate',{attributeName:'stroke-opacity',values:'1;0;1',dur:'1.2s',repeatCount:'indefinite'});p.appendChild(o);g.appendChild(p)});
  sv.appendChild(g);
  imkCount(hot.length)}
/* số bóng tìm thấy cho item đang rê: hiện cạnh ô màu */
function imkCount(n){document.querySelectorAll('#cDet .imkSw').forEach(el=>{const on=imkHot&&el.dataset.imk===imkHot;el.classList.toggle('hot',!!on);el.title=on?`Item ${imkHot}: ${n} bóng số trên tờ ${curSheet}`+(n?'':' (không thấy bóng số tròn có số này)'):'Rê chuột vào khung này để tô đậm bóng số trên bản vẽ'})}
function imkSet(it){it=it||null;if(typeof imbSlot!=='undefined'&&imbSlot)it=imbItem()||it;if(it===imkHot)return;imkHot=it;imkDraw();if(typeof imbDraw==='function')try{imbDraw()}catch(e){console.error(e)}}
/* ô màu cạnh danh sách Item của từng khung Đối chiếu BOM */
function imkPanel(){const host=$('cDet'),w=getW(selUid);if(!host||!w||cTab==='cad'||cTab==='list'||cTab==='set')return;
  const col=new Map(imkItems(w).map(x=>[x.item,x.col]));
  host.querySelectorAll('select[data-k^="bomItem"]').forEach(sel=>{const m=sel.dataset.k.match(/^bomItem(\d*)$/);if(!m)return;const s=m[1]?+m[1]:1,it=imkSlotItem(w,s);
    if(!it||!col.has(it)||sel.previousElementSibling&&sel.previousElementSibling.classList.contains('imkSw'))return;
    const sw=document.createElement('span');sw.className='imkSw';sw.dataset.imk=it;sw.textContent=it;sw.style.cssText=`display:inline-block;min-width:18px;padding:0 4px;margin-right:4px;border-radius:9px;background:${col.get(it)};color:#fff;font-weight:700;font-size:11px;line-height:18px;text-align:center;flex:none;cursor:help`;
    const par=sel.parentNode;
    if(par&&par.classList&&par.classList.contains('frm')){const wr=document.createElement('div');wr.className='row2';wr.style.cssText='gap:4px;min-width:0';par.insertBefore(wr,sel);wr.appendChild(sw);wr.appendChild(sel);sel.style.minWidth='0';sel.style.flex='1'}
    else par.insertBefore(sw,sel)});
  if(!host.querySelector('#imkStyle')){const st=document.createElement('style');st.id='imkStyle';st.textContent='#cDet .imkSw.hot{box-shadow:0 0 0 2px #fff,0 0 0 4px currentColor;outline:2px solid #ffd43b}';host.appendChild(st)}
  if(imkHot&&!col.has(imkHot))imkHot=null;imkCount(0);if(imkHot)imkDraw()}
/* khung của item nào đang được rê chuột / gõ */
const IMK_K=/^(bomItem|bomOn|ptsPer|ptsTot|qtyUse)(\d*)$/;
function imkSlotOfEl(el){const host=$('cDet');if(!host||!el||!host.contains(el))return null;
  const sw=el.closest&&el.closest('.imkSw');if(sw)return {item:sw.dataset.imk};
  let row=el.closest('.frm > *');if(!row)return null;
  const slotOf=r=>{const ks=[r.dataset&&r.dataset.k,...[...r.querySelectorAll('[data-k]')].map(x=>x.dataset.k)].filter(Boolean);
    if(!ks.length)return undefined;const k=ks.find(x=>IMK_K.test(x));if(!k)return null;const m=k.match(IMK_K);return m[2]?+m[2]:1};
  if(row.tagName==='LABEL'&&row.nextElementSibling){const v=slotOf(row.nextElementSibling);if(v!==undefined)return v?{slot:v}:null;row=row.nextElementSibling}
  for(let i=0;i<5&&row;i++){const v=slotOf(row);if(v!==undefined)return v?{slot:v}:null;row=row.previousElementSibling}
  return null}
function imkFromEvt(e){const r=imkSlotOfEl(e.target);if(!r)return null;if(r.item)return r.item;const w=getW(selUid);return w?imkSlotItem(w,r.slot):null}
document.addEventListener('mouseover',e=>{const host=$('cDet');if(!host)return;if(!host.contains(e.target)){if(imkHot&&!(document.activeElement&&host.contains(document.activeElement)&&imkSlotOfEl(document.activeElement)))imkSet(null);return}
  const it=imkFromEvt(e);if(it)imkSet(it);else if(!(document.activeElement&&host.contains(document.activeElement)&&imkSlotOfEl(document.activeElement)))imkSet(null)});
document.addEventListener('focusin',e=>{const host=$('cDet');if(!host||!host.contains(e.target))return;const it=imkFromEvt(e);if(it)imkSet(it)});
drawOverlay1=(o=>function(){const r=o.apply(this,arguments);try{imkDraw()}catch(e){console.error(e)}return r})(drawOverlay1);
renderC=(o=>function(){const r=o.apply(this,arguments);try{imkPanel()}catch(e){console.error(e)}return r})(renderC);
document.addEventListener('DOMContentLoaded',()=>{const o=renderC;renderC=function(){const r=o.apply(this,arguments);try{imkPanel()}catch(e){console.error(e)}return r}});

/* ===== v2.49: bôi chấm point cho từng item trong khung Đối chiếu BOM =====
   Mỗi khung item có nút "🖌 Bôi chấm": kéo khung chữ nhật trên bản vẽ = gán mọi chấm (của mối hàn đang chọn) trong khung cho item đó;
   bấm vào 1 chấm = gán / bỏ gán; bấm chỗ trống = thêm chấm mới cho item; bấm phải vào chấm = bỏ gán.
   Mỗi phần hàn (nhóm item tách bằng - hoặc trong ngoặc) gán riêng: chấm đã gán cho item khác cùng phần hàn thì bỏ qua; phần hàn khác dùng lại được chính các chấm đó. Rê chuột / bôi item của phần hàn nào thì chỉ hiện màu của phần hàn đó. Chấm đã gán có vòng màu của item; chấm chưa gán vẫn như cũ.
   Số chấm đã bôi tự điền vào Tổng point của item (vẫn sửa tay được). Lưu trên chấm: d.its = [item, ...]. */
let imbSlot=null,imbBox=null;
/* item của chấm: d.its = [item...] (mỗi phần hàn tối đa 1 item); bản cũ d.it */
function dIts(d){return Array.isArray(d.its)?d.its:(d.it?[d.it]:[])}
function dSet(d,a){delete d.it;if(a.length)d.its=a;else delete d.its}
function imkG(w,it){const x=imkItems(w).find(y=>y.item===it);return x?x.g:0}
/* phần hàn đang làm: của item đang bôi / đang rê chuột (null = không chọn → hiện hết) */
function imkActG(w){const it=(typeof imbSlot!=='undefined'&&imbSlot&&imbItem())||imkHot;if(!it||!w)return null;const x=imkItems(w).find(y=>y.item===it);return x?x.g:null}
function imkNG(w){return new Set(imkItems(w).map(x=>x.g)).size}
function imbItem(){const w=getW(selUid);return w&&imbSlot?imkSlotItem(w,imbSlot):null}
function imbDots(w,it){return wDots(w).filter(d=>dIts(d).includes(it))}
/* item khác cùng phần hàn đã giữ chấm d */
function imbOther(w,d,it){const L=imkItems(w),g=imkG(w,it);return dIts(d).find(x=>x!==it&&L.some(y=>y.item===x&&y.g===g))}
function imbFree(w,g){const L=imkItems(w).filter(y=>y.g===(g||0)).map(y=>y.item);return wDots(w).filter(d=>!dIts(d).some(x=>L.includes(x)))}
function imbSync(w,it){const L=imkItems(w).find(x=>x.item===it);if(!L)return;const n=imbDots(w,it).length;if(!n)return;
  w[bomK('ptsPer',L.slot)]=n;w[bomK('ptsTot',L.slot)]='1'}
/* bỏ hết chấm của item: trả ô point về 1 / 1 chi tiết nếu ô đang là số do bôi chấm điền */
function imbReset(w,it,n0){const L=imkItems(w).find(x=>x.item===it);if(!L)return;const kp=bomK('ptsPer',L.slot),kt=bomK('ptsTot',L.slot);if(String(w[kt])==='1'&&+w[kp]===n0){w[kp]=1;w[kt]=''}}
function imbHint(){const w=getW(selUid),it=imbItem();if(!w||!it)return;const n=imbDots(w,it).length,f=imbFree(w,imkG(w,it)).length;
  $('modeLbl').textContent=`BÔI CHẤM – ${w.id} · Item ${it}: ${n} chấm (còn ${f} chấm chưa gán)`;
  $('modeHint').textContent=`Kéo khung quanh các chấm = gán cho Item ${it}. Bấm vào chấm = gán / bỏ gán. Bấm chỗ trống = thêm chấm mới cho Item ${it}. Bấm phải vào chấm = bỏ gán. Chấm đã thuộc item khác cùng phần hàn thì bỏ qua (phần hàn khác dùng lại được). Shift + kéo = di chuyển bản vẽ. Esc hoặc bấm lại nút 🖌 = xong.`}
async function imbToggle(slot){const w=getW(selUid);
  if(slot==null||slot===imbSlot){imbSlot=null;imkHot=null;imbBoxClear();$('viewer').classList.remove('add');setMode(mode||'select');renderC();drawOverlay();return}
  if(!w)return toast('Chọn một mối hàn trước','warn');const it=imkSlotItem(w,slot);if(!it)return toast('Khung này chưa có item','warn');
  if(typeof dotPick!=='undefined'&&dotPick)await dotPickToggle(false);if(typeof itemPick!=='undefined'&&itemPick)await itemPickToggle(false);if(cadMode)await cadToggle(false);
  if(w.sheet!==curSheet)await gotoSheet(w.sheet);setMode('select');imbSlot=slot;imkHot=it;$('viewer').classList.add('add');imbHint();renderC();drawOverlay()}
function imbBoxClear(){imbBox=null;const r=$('overlay')&&$('overlay').querySelector('#imbRect');if(r)r.remove()}
function imbNear(w,p){const r=Math.max(4.5,7/Math.max(zoom,0.3));let best=-1,bk=1e9;wDots(w).forEach((d,i)=>{if(d.s!==curSheet)return;const k=Math.hypot(d.x-p.x,d.y-p.y);if(k<=r&&k<bk){bk=k;best=i}});return best}
function imbApply(w,it,fn){pushUndo();const r=fn();imbSync(w,it);refreshAll();imbHint();return r}
function imbClick(w,it,p,right){const i=imbNear(w,p);
  if(i<0){if(right)return;if(!onPage(p))return;imbApply(w,it,()=>{if(!Array.isArray(w.dots))w.dots=[];w.dots.push({x:+p.x.toFixed(2),y:+p.y.toFixed(2),s:curSheet,t:typeof dotCurType==='function'?dotCurType().id:undefined,its:[it]})});return toast(`Thêm chấm ${w.dots.length} cho Item ${it}`,'ok',1200)}
  const d=w.dots[i],oth=imbOther(w,d,it);
  if(dIts(d).includes(it)){imbApply(w,it,()=>{const n0=imbDots(w,it).length;dSet(d,dIts(d).filter(x=>x!==it));if(n0===1)imbReset(w,it,1)});return toast(`Bỏ chấm ${i+1} khỏi Item ${it}`,'ok',1200)}
  if(right)return toast(`Chấm ${i+1} chưa thuộc Item ${it}`,'warn',1500);
  if(oth)return toast(`Chấm ${i+1} đã thuộc Item ${oth} (cùng phần hàn), bỏ qua (bấm 🖌 của Item ${oth} rồi bấm vào chấm để bỏ gán)`,'warn',3000);
  imbApply(w,it,()=>{dSet(d,[...dIts(d),it])});toast(`Chấm ${i+1} → Item ${it}`,'ok',1000)}
function imbRect(w,it,a,b){const x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),y0=Math.min(a.y,b.y),y1=Math.max(a.y,b.y);
  let add=0,skip=0,had=0;const sk=new Set();
  const D=wDots(w).filter(d=>d.s===curSheet&&d.x>=x0&&d.x<=x1&&d.y>=y0&&d.y<=y1);if(!D.length)return toast('Không có chấm nào trong khung kéo','warn',1800);
  imbApply(w,it,()=>D.forEach(d=>{if(dIts(d).includes(it)){had++;return}const o=imbOther(w,d,it);if(o){skip++;sk.add(o);return}dSet(d,[...dIts(d),it]);add++}));
  toast(`Item ${it}: +${add} chấm`+(had?`, ${had} chấm đã có sẵn`:'')+(skip?`, bỏ qua ${skip} chấm của Item ${[...sk].join(', ')}`:''),skip?'warn':'ok',skip?3500:1800)}
document.addEventListener('pointerdown',e=>{if(!imbSlot)return;const v=$('viewer');if(!v||!v.contains(e.target))return;
  if(e.button===1||(e.button===0&&e.shiftKey))return;
  e.preventDefault();e.stopImmediatePropagation();const w=getW(selUid),it=imbItem();if(!w||!it){imbToggle(null);return}
  if(w.sheet!==curSheet)return toast(`${w.id} nằm ở tờ ${w.sheet}`,'warn');const p=evtToPdf(e);
  if(e.button===2)return imbClick(w,it,p,true);if(e.button!==0)return;
  imbBox={a:p,b:p,cx:e.clientX,cy:e.clientY,moved:false}},true);
window.addEventListener('pointermove',e=>{if(!imbBox)return;if(Math.hypot(e.clientX-imbBox.cx,e.clientY-imbBox.cy)>4)imbBox.moved=true;if(!imbBox.moved)return;
  imbBox.b=evtToPdf(e);const sv=$('overlay');if(!sv)return;let r=sv.querySelector('#imbRect');const a=toView(imbBox.a.x,imbBox.a.y),b=toView(imbBox.b.x,imbBox.b.y),it=imbItem(),w=getW(selUid);
  const cl=(imkItems(w).find(x=>x.item===it)||{}).col||'#e8590c';
  if(!r){r=svgEl('rect',{id:'imbRect',fill:cl,'fill-opacity':0.1,stroke:cl,'stroke-width':1.2,'stroke-dasharray':'5 3','pointer-events':'none'});sv.appendChild(r)}
  r.setAttribute('x',Math.min(a.x,b.x));r.setAttribute('y',Math.min(a.y,b.y));r.setAttribute('width',Math.abs(a.x-b.x));r.setAttribute('height',Math.abs(a.y-b.y))},true);
window.addEventListener('pointerup',e=>{if(!imbBox)return;const B=imbBox;imbBoxClear();const w=getW(selUid),it=imbItem();if(!w||!it)return;
  if(B.moved)imbRect(w,it,B.a,evtToPdf(e));else imbClick(w,it,B.a,false)},true);
document.addEventListener('contextmenu',e=>{if(imbSlot&&$('viewer').contains(e.target))e.preventDefault()},true);
document.addEventListener('keydown',e=>{if(!imbSlot)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();imbToggle(null)}},true);
/* vòng màu item quanh chấm đã gán (vẽ sau lớp chấm) */
function imbDraw(){const sv=$('overlay');if(!sv)return;const old=sv.querySelector('#imbG');if(old)old.remove();if(!vp1||(typeof cadModel!=='undefined'&&cadModel&&cadMode))return;
  const w=getW(selUid);if(!w)return;const L=imkItems(w),ag=imkActG(w),col=new Map(L.filter(x=>ag==null||x.g===ag).map(x=>[x.item,x.col]));if(!col.size)return;
  const R=typeof dotRadius==='function'?dotRadius():4,g=svgEl('g',{id:'imbG',style:'pointer-events:none'});
  wDots(w).forEach(d=>{if(d.s!==curSheet)return;const c=toView(d.x,d.y);dIts(d).filter(x=>col.has(x)).forEach((x,k)=>{const hot=x===imkHot;
    g.appendChild(svgEl('circle',{cx:c.x,cy:c.y,r:R*((hot?1.9:1.55)+k*0.75),fill:'none',stroke:col.get(x),'stroke-width':R*(hot?0.7:0.45)}))})});
  if(imbSlot){wDots(w).forEach(d=>{if(d.s!==curSheet||dIts(d).some(x=>col.has(x)))return;const c=toView(d.x,d.y);
    g.appendChild(svgEl('circle',{cx:c.x,cy:c.y,r:R*1.55,fill:'none',stroke:'#868e96','stroke-width':R*0.3,'stroke-dasharray':`${R*0.5} ${R*0.35}`}))})}
  if(g.firstChild)sv.appendChild(g)}
/* dòng "Chấm của item" trong từng khung Đối chiếu BOM */
function imbPanel(){const host=$('cDet'),w=getW(selUid);if(!host||!w||cTab==='cad'||cTab==='list'||cTab==='set')return;
  const L=imkItems(w);if(!L.length)return;const tot=wDots(w).length,ng=imkNG(w),firstG=new Map();L.forEach(x=>{if(!firstG.has(x.g))firstG.set(x.g,x.slot)});
  L.forEach((x,k)=>{const el=host.querySelector(`[data-k="${bomK('qtyUse',x.slot)}"]`)||host.querySelector(`[data-k="${bomK('ptsPer',x.slot)}"]`);if(!el)return;
    let row=el.closest('.row2')||el.parentNode;if(!row||row.nextElementSibling&&row.nextElementSibling.dataset&&row.nextElementSibling.dataset.imb)return;
    const n=imbDots(w,x.item).length,on=imbSlot===x.slot;
    const lb=document.createElement('label');lb.dataset.imb='l';lb.textContent='Chấm của item';
    const dv=document.createElement('div');dv.className='row2';dv.dataset.imb=String(x.slot);dv.style.cssText='flex-wrap:wrap;gap:4px 6px;align-items:center;min-width:0';
    dv.innerHTML=`<button class="sm${on?' on':''}" data-imbbtn="${x.slot}" style="white-space:nowrap" title="Bôi (kéo khung / bấm) các chấm trên bản vẽ thuộc Item ${esc(x.item)}. Số chấm đã bôi = Tổng point của item.">🖌 Bôi chấm</button><span style="white-space:nowrap;display:inline-flex;align-items:center;gap:3px" title="${n?n+' chấm đã bôi cho Item '+esc(x.item)+' → Tổng point '+n:'Chưa bôi chấm nào cho Item '+esc(x.item)}"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;border:2px solid ${x.col}"></span><b style="color:${x.col}">${n}</b><span class="small">chấm</span></span>${n?`<button class="sm" data-imbclr="${x.slot}" style="padding:0 5px" title="Bỏ gán mọi chấm của Item ${esc(x.item)} (chấm vẫn còn)">✖</button>`:''}${firstG.get(x.g)===x.slot&&tot?`<span class="small muted" style="margin-left:auto;white-space:nowrap" title="Số chấm của mối hàn chưa gán cho item nào${ng>1?' của phần hàn '+(x.g+1)+' (mỗi phần hàn gán riêng, dùng lại được cùng chấm)':''}">${ng>1?'phần '+(x.g+1)+': ':''}còn ${imbFree(w,x.g).length}/${tot} chưa gán</span>`:''}`;
    row.after(lb);lb.after(dv)});
  if(imbSlot&&!L.some(x=>x.slot===imbSlot))imbToggle(null)}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-imbbtn],[data-imbclr]');if(!t)return;e.preventDefault();
  if(t.dataset.imbbtn)return imbToggle(+t.dataset.imbbtn);
  const w=getW(selUid),s=+t.dataset.imbclr,it=w&&imkSlotItem(w,s);if(!it)return;
  pushUndo();const D=imbDots(w,it);D.forEach(d=>dSet(d,dIts(d).filter(x=>x!==it)));imbReset(w,it,D.length);refreshAll();if(imbSlot)imbHint();toast(`Đã bỏ gán chấm của Item ${it}`,'ok',1500)});
drawOverlay1=(o=>function(){const r=o.apply(this,arguments);try{imbDraw()}catch(e){console.error(e)}return r})(drawOverlay1);
renderC=(o=>function(){const r=o.apply(this,arguments);try{imbPanel()}catch(e){console.error(e)}return r})(renderC);
document.addEventListener('DOMContentLoaded',()=>{const o=renderC;renderC=function(){const r=o.apply(this,arguments);try{imbPanel()}catch(e){console.error(e)}return r}});
