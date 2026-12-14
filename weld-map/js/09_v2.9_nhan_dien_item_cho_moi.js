/* ================= v2.9: nhận diện ITEM cho mối hàn =================
   Bóng số ITEM = vòng tròn (r 3..14 pt) có số bên trong + đường dẫn từ mép
   vòng tròn tới chi tiết. Gợi ý Item của 1 ô W = các bóng số có đầu đường dẫn
   (hoặc tâm) gần mũi tên W nhất. Chỉ là GỢI Ý: đánh dấu "chưa xác nhận"
   (w.itemsAuto) cho tới khi người dùng sửa / bấm Xác nhận.
   Cách chắc chắn: 🎯 Chọn trên bản vẽ -> bấm vào bóng số để nhập Item.      */
const awEntsCache={};
async function awEnts(s){const k=(S.drawing.fileName||'')+'|'+pageCount+'|'+s+'|'+(S.cad&&S.cad[s]?(S.cad[s].next||0)+':'+S.cad[s].ents.length:'pdf');
  if(awEntsCache[s]&&awEntsCache[s].k===k)return awEntsCache[s].v;const v=await awSheetEnts(s);awEntsCache[s]={k,v,b:null};return v}
function awBalloonsOf(s,ents){const c=awEntsCache[s];if(c&&c.v===ents){if(!c.b)c.b=awBalloons(ents);return c.b}return awBalloons(ents)}
function awBalloons(ents){
  const segs=awSegs(ents),near=awGrid(segs),texts=ents.filter(e=>e.t==='T'&&e.bb),out=[];
  for(const c of ents){if(c.t!=='C'||c.r<3||c.r>14)continue;
    const t=texts.filter(t=>{const s=t.s2.trim();return /^[A-Z]?\d{1,3}[A-Z]?$/i.test(s)&&Math.abs((t.bb[0]+t.bb[2])/2-c.x)<c.r*0.7&&Math.abs((t.bb[1]+t.bb[3])/2-c.y)<c.r*0.7})[0];
    if(!t)continue;const tips=[];
    for(const s of near(c.x,c.y,c.r+2)){const d1=Math.hypot(s.x1-c.x,s.y1-c.y),d2=Math.hypot(s.x2-c.x,s.y2-c.y);
      if(!(Math.abs(Math.min(d1,d2)-c.r)<1.2&&Math.max(d1,d2)>c.r+2))continue;
      let end=d1<d2?{x:s.x2,y:s.y2}:{x:s.x1,y:s.y1};const seen=new Set([s.i]);
      for(let k=0;k<4;k++){const nx=near(end.x,end.y,AW_TOL+1).find(q=>!seen.has(q.i)&&q.e.ly===s.e.ly&&Math.min(Math.hypot(q.x1-end.x,q.y1-end.y),Math.hypot(q.x2-end.x,q.y2-end.y))<AW_TOL&&Math.hypot((q.x1+q.x2)/2-c.x,(q.y1+q.y2)/2-c.y)>c.r);
        if(!nx)break;seen.add(nx.i);end=awFar(nx,end.x,end.y)}
      tips.push({x:+end.x.toFixed(2),y:+end.y.toFixed(2)})}
    out.push({item:t.s2.trim().toUpperCase(),x:c.x,y:c.y,r:c.r,tips,tb:t.bb})}
  return out}
/* items sorted by distance (pt) from the W arrow tips to the balloon leader end (or 1.6 x balloon centre distance) */
function awItemCands(balloons,targets){const best=new Map();
  for(const b of balloons){let d=1e9;for(const T of targets){for(const tp of b.tips)d=Math.min(d,Math.hypot(tp.x-T.x,tp.y-T.y));d=Math.min(d,Math.hypot(b.x-T.x,b.y-T.y)*1.6)}
    if(!best.has(b.item)||best.get(b.item)>d)best.set(b.item,d)}
  return [...best.entries()].map(([item,d])=>({item,d:Math.round(d)})).sort((a,b)=>a.d-b.d)}
const AW_ITEM_MAX=90; // pt: farther balloons are not suggested automatically
function awItemSort(a){return a.slice().sort((x,y)=>(parseInt(x,10)||1e9)-(parseInt(y,10)||1e9)||String(x).localeCompare(String(y)))}
function awSuggestItems(balloons,w){const c=awItemCands(balloons,w.targets||[]).filter(x=>x.d<=AW_ITEM_MAX).slice(0,2);return c.length===2?awItemSort(c.map(x=>x.item)).join('-'):''}
/* append an item number to the Item field: "" -> "9", "9" -> "9-8", "9-8" -> "9-8; 7" */
function itemAppend(cur,n){cur=String(cur||'').trim();n=String(n).trim();if(!cur)return n;
  const parts=cur.split(/[-;,()\s]+/).filter(Boolean);if(parts.includes(n))return cur;if(parts.length===1)return parts[0]+'-'+n;
  const sides=itemSides({items:cur});if(sides.length<2)return parts[0]+'-('+parts.slice(1).concat(n).join(';')+')';
  let d=0,cut=-1;for(let i=0;i<cur.length;i++){const c=cur[i];if(c==='(')d++;else if(c===')')d=Math.max(0,d-1);else if(c==='-'&&d===0)cut=i}
  return cur.slice(0,cut).trim()+'-('+sides[sides.length-1].items.concat(n).join(';')+')'}
/* ---- panel: suggestions + pick mode ---- */
async function itemSugFill(){const host=$('pItSug'),w=getW(selUid);if(!host||!w)return;const pb=$('pItPick');if(pb)pb.classList.toggle('on',itemPick&&pickKind==='items');const pl=$('pLnPick');if(pl)pl.classList.toggle('on',itemPick&&pickKind==='length');lenSugFill();
  if(!pdfDoc||!w.targets||!w.targets.length){host.innerHTML='<span class="muted">Đặt mũi tên lên bản vẽ để có gợi ý Item.</span>';return}
  host.innerHTML='<span class="muted">Đang tìm bóng số ITEM quanh mũi tên…</span>';const uidNow=w.uid;
  let c=[];try{const ents=await awEnts(w.sheet);c=awItemCands(awBalloonsOf(w.sheet,ents),w.targets).slice(0,6)}catch(e){host.textContent='Không đọc được bản vẽ: '+e.message;return}
  if(selUid!==uidNow||!$('pItSug'))return;
  $('pItSug').innerHTML=(w.itemsAuto?`<div class="box wrb" style="margin:0 0 4px">Item <b>${esc(w.items)}</b> do máy gợi ý từ bóng số gần mũi tên – <b>chưa xác nhận</b>. <button class="sm pri" data-itok="1">Xác nhận</button></div>`:'')+
    (c.length?`<span class="muted">Bóng số gần mũi tên (bấm để thêm):</span> ${c.map(x=>`<button class="sm" data-itadd="${esc(x.item)}" title="cách ${x.d} pt">${esc(x.item)}</button>`).join(' ')} <button class="sm" data-itclr="1" title="Xóa ô Item">✕</button>`:'<span class="muted">Không thấy bóng số ITEM (vòng tròn có số) trên tờ này – nhập tay.</span>')}
function itemSet(w,v,auto){pushUndo();w.items=v;w.itemsAuto=!!auto;bomDimFill(w);refreshAll()}
let itemPick=false,pickKind='items';
async function itemPickToggle(on,kind){kind=kind||'items';if(on==null)on=!(itemPick&&pickKind===kind);if(on)pickKind=kind;
  if(on){const w=getW(selUid);if(!w)return toast('Chọn một mối hàn trước','warn');if(cadMode)await cadToggle(false);if(w.sheet!==curSheet)await gotoSheet(w.sheet);setMode('select');
    try{await awEnts(w.sheet)}catch(e){return toast('Không đọc được bản vẽ: '+e.message,'err')}}
  itemPick=on;$('viewer').classList.toggle('add',on);['pItPick','pLnPick'].forEach(id=>{const b=$(id);if(b)b.classList.toggle('on',on&&(id==='pItPick')===(pickKind==='items'))});
  if(on&&pickKind==='length'){const w=getW(selUid);$('modeLbl').textContent='CHỌN CHIỀU DÀI – '+w.id;$('modeHint').textContent='Bấm vào con số kích thước (DIM) trên bản vẽ để nhập chiều dài hàn. Bấm số khác = thay. Esc hoặc bấm lại nút 🎯 = xong.'}
  else if(on){const w=getW(selUid);$('modeLbl').textContent='CHỌN ITEM – '+w.id;$('modeHint').textContent='Bấm vào bóng số ITEM (vòng tròn có số) hoặc con số trên bản vẽ để thêm vào ô Item: bấm lần 1 = item A, lần 2 = item B (A-B), tiếp = "; C". Esc hoặc bấm lại nút 🎯 = xong.'}
  else setMode(mode||'select')}
function itemAtPoint(s,p){const c=awEntsCache[s];if(!c)return null;const B=awBalloonsOf(s,c.v);
  let hit=B.filter(b=>Math.hypot(b.x-p.x,b.y-p.y)<=b.r+2).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];if(hit)return hit.item;
  const t=c.v.filter(e=>e.t==='T'&&e.bb&&/^[A-Z]?\d{1,3}[A-Z]?$/i.test(e.s2.trim())&&p.x>=e.bb[0]-3&&p.x<=e.bb[2]+3&&p.y>=e.bb[1]-3&&p.y<=e.bb[3]+3)[0];return t?t.s2.trim().toUpperCase():null}
document.addEventListener('pointerdown',e=>{if(!itemPick)return;const v=$('viewer');if(!v||!v.contains(e.target))return;if(e.button!==0){itemPickToggle(false);return}
  e.preventDefault();e.stopImmediatePropagation();const w=getW(selUid);if(!w){itemPickToggle(false);return}
  const p=evtToPdf(e);if(pickKind==='length'){const d=dimAtPoint(curSheet,p);if(!d)return toast('Không thấy số kích thước ở chỗ bấm – bấm đúng vào con số','warn');lenSet(w,d,false);return toast(`${w.id}: chiều dài hàn = ${d} mm`,'ok',2000)}
  const n=itemAtPoint(curSheet,p);if(!n)return toast('Không thấy số ITEM ở chỗ bấm – bấm vào trong vòng tròn bóng số','warn');
  const nv=itemAppend(w.items,n);if(nv===w.items)return toast(`Item ${n} đã có trong ${w.id}`);itemSet(w,nv,false);toast(`${w.id}: Item = ${nv}`,'ok',2000)},true);
document.addEventListener('keydown',e=>{if(itemPick&&e.key==='Escape'){e.stopImmediatePropagation();itemPickToggle(false)}},true);
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-itadd],[data-itok],[data-itclr],#pItPick,#pLnPick,[data-lnadd],[data-lnok]');if(!t)return;const w=getW(selUid);if(!w)return;
  if(t.id==='pItPick')return itemPickToggle(null,'items');if(t.id==='pLnPick')return itemPickToggle(null,'length');
  if(t.dataset.lnadd)return lenSet(w,t.dataset.lnadd,false);
  if(t.dataset.lnok){pushUndo();w.lengthAuto=false;refreshAll();return toast(`${w.id}: đã xác nhận chiều dài ${w.length}`,'ok')}
  if(t.dataset.itok){pushUndo();w.itemsAuto=false;refreshAll();return toast(`${w.id}: đã xác nhận Item ${w.items}`,'ok')}
  if(t.dataset.itclr)return itemSet(w,'',false);
  const nv=itemAppend(w.items,t.dataset.itadd);if(nv!==w.items)itemSet(w,nv,false)});
/* bulk: suggest Item for W boxes whose Item is empty */
async function itemSuggestBulk(){const cand=S.welds.filter(w=>!String(w.items||'').trim()&&w.targets&&w.targets.length);
  if(!cand.length)return toast('Không có ô W nào đang trống Item (và đã có mũi tên)','warn');
  const sheets=[...new Set(cand.map(w=>w.sheet))].sort((a,b)=>a-b),bal={};
  for(const s of sheets){try{bal[s]=awBalloonsOf(s,await awEnts(s))}catch(e){bal[s]=[]}}prog(0);
  const rows=cand.map(w=>({w,sug:awSuggestItems(bal[w.sheet],w),c:awItemCands(bal[w.sheet],w.targets).slice(0,4)}));
  const ok=rows.filter(r=>r.sug);
  const pr=ask('Gợi ý Item cho ô W trống',`<p>${cand.length} ô W đang trống Item. Gợi ý được cho <b>${ok.length}</b> ô (2 bóng số ITEM gần mũi tên nhất, trong ${AW_ITEM_MAX} pt).</p>
    <div class="box wrb" style="margin:6px 0">Gợi ý chỉ dựa vào khoảng cách trên bản vẽ nên <b>có thể sai</b> (nhất là dầm chính có bóng số ở xa). Ô được điền sẽ hiện <b>"Item chưa xác nhận"</b> cho tới khi bạn sửa hoặc bấm Xác nhận.</div>
    <div style="max-height:46vh;overflow:auto"><table class="mini"><thead><tr><th class="c"><input type="checkbox" id="isAll" checked></th><th>W</th><th>Tờ</th><th>Gợi ý</th><th>Bóng số gần nhất (pt)</th></tr></thead><tbody>
    ${rows.map((r,i)=>`<tr><td class="c"><input type="checkbox" data-is="${i}" ${r.sug?'checked':'disabled'}></td><td><b>${esc(r.w.id)}</b></td><td>${r.w.sheet}</td><td><b>${esc(r.sug||'-')}</b></td><td class="small">${r.c.map(x=>esc(x.item)+' ('+x.d+')').join(', ')||'không có'}</td></tr>`).join('')}</tbody></table></div>`,
    [{label:'Điền Item đã tích',cls:'pri',value:b=>[...b.querySelectorAll('[data-is]:checked')].map(c=>+c.dataset.is)},{label:'Huỷ',value:null}],true);
  const B=$('askB'),al=B.querySelector('#isAll');if(al)al.onchange=()=>B.querySelectorAll('[data-is]:not(:disabled)').forEach(c=>c.checked=al.checked);
  const v=await pr;if(!v||!v.length)return;pushUndo();v.forEach(i=>{rows[i].w.items=rows[i].sug;rows[i].w.itemsAuto=true;bomDimFill(rows[i].w)});refreshAll();toast(`Đã điền gợi ý Item cho ${v.length} ô W (chưa xác nhận)`,'ok',5000)}
/* ---- weld length from dimension (DIM) numbers ----
   Dimension text = plain number on a DIM layer (or any layer if the drawing has no DIM layer),
   not inside an ITEM balloon. Suggestion = nearest numbers to the W arrow tips. */
function awDims(s,ents){const c=awEntsCache[s];if(c&&c.v===ents&&c.d)return c.d;
  const B=awBalloonsOf(s,ents),hasDim=ents.some(e=>e.t==='T'&&/DIM/i.test(e.ly||''));
  const d=ents.filter(e=>e.t==='T'&&e.bb&&/^\d+(\.\d+)?$/.test(e.s2.trim())&&(!hasDim||/DIM/i.test(e.ly||''))&&+e.s2.trim()>0&&
    !B.some(b=>Math.hypot((e.bb[0]+e.bb[2])/2-b.x,(e.bb[1]+e.bb[3])/2-b.y)<b.r)).map(e=>({v:e.s2.trim(),bb:e.bb,x:(e.bb[0]+e.bb[2])/2,y:(e.bb[1]+e.bb[3])/2}));
  if(c&&c.v===ents)c.d=d;return d}
function awBoxDist(b,p){const dx=Math.max(b[0]-p.x,0,p.x-b[2]),dy=Math.max(b[1]-p.y,0,p.y-b[3]);return Math.hypot(dx,dy)}
function awLenCands(dims,targets){const best=new Map();
  for(const d of dims){let m=1e9;for(const T of targets)m=Math.min(m,awBoxDist(d.bb,T));const k=d.v;if(!best.has(k)||best.get(k)>m)best.set(k,m)}
  return [...best.entries()].map(([v,d])=>({v,d:Math.round(d)})).sort((a,b)=>a.d-b.d)}
const AW_LEN_MAX=60; // pt
function awSuggestLen(dims,w){const c=awLenCands(dims,w.targets||[])[0];return c&&c.d<=AW_LEN_MAX?c.v:''}
function dimAtPoint(s,p){const c=awEntsCache[s];if(!c)return null;const D=awDims(s,c.v);const h=D.filter(d=>awBoxDist(d.bb,p)<3).sort((a,b)=>awBoxDist(a.bb,p)-awBoxDist(b.bb,p))[0];return h?h.v:null}
function lenSet(w,v,auto){pushUndo();w.length=String(v);w.lengthBasis=v?(auto?'Gợi ý từ số DIM gần mũi tên – chưa xác nhận':'Kích thước trên bản vẽ (DIM '+v+')'):'';w.lengthAuto=!!(auto&&v);w.lenOD=false;w.lenProf=false;refreshAll()}
async function lenSugFill(){const host=$('pLnSug'),w=getW(selUid);if(!host||!w)return;
  if(!pdfDoc||!w.targets||!w.targets.length){host.innerHTML='';return}const uidNow=w.uid;let c=[];
  try{const ents=await awEnts(w.sheet);c=awLenCands(awDims(w.sheet,ents),w.targets).slice(0,6)}catch(e){return}
  if(selUid!==uidNow||!$('pLnSug'))return;
  $('pLnSug').innerHTML=(w.lengthAuto?`<div class="box wrb" style="margin:0 0 4px">Chiều dài <b>${esc(w.length)}</b> do máy lấy từ số DIM gần mũi tên – <b>chưa xác nhận</b>. <button class="sm pri" data-lnok="1">Xác nhận</button></div>`:'')+
    (c.length?`<span class="muted">Số DIM gần mũi tên (bấm để điền):</span> ${c.map(x=>`<button class="sm" data-lnadd="${esc(x.v)}" title="cách ${x.d} pt">${esc(x.v)}</button>`).join(' ')}`:'<span class="muted">Không thấy số kích thước trên tờ này.</span>')}
async function lenSuggestBulk(){const cand=S.welds.filter(w=>!String(w.length||'').trim()&&w.targets&&w.targets.length);
  if(!cand.length)return toast('Không có ô W nào đang trống chiều dài (và đã có mũi tên)','warn');
  const sheets=[...new Set(cand.map(w=>w.sheet))],dm={};for(const s of sheets){try{dm[s]=awDims(s,await awEnts(s))}catch(e){dm[s]=[]}}prog(0);
  const rows=cand.map(w=>({w,sug:awSuggestLen(dm[w.sheet],w),c:awLenCands(dm[w.sheet],w.targets).slice(0,4)}));
  const pr=ask('Gợi ý chiều dài hàn cho ô W trống',`<p>${cand.length} ô W đang trống chiều dài. Gợi ý được cho <b>${rows.filter(r=>r.sug).length}</b> ô (số DIM gần mũi tên nhất, trong ${AW_LEN_MAX} pt).</p>
    <div class="box wrb" style="margin:6px 0">Số kích thước gần mũi tên <b>không chắc là chiều dài đường hàn</b> (có thể là khoảng cách, cao độ…). Ô được điền hiện <b>"chưa xác nhận"</b> cho tới khi bạn sửa hoặc bấm Xác nhận.</div>
    <div style="max-height:46vh;overflow:auto"><table class="mini"><thead><tr><th class="c"><input type="checkbox" id="lsAll" checked></th><th>W</th><th>Tờ</th><th>Gợi ý (mm)</th><th>Số DIM gần nhất (pt)</th></tr></thead><tbody>
    ${rows.map((r,i)=>`<tr><td class="c"><input type="checkbox" data-ls="${i}" ${r.sug?'checked':'disabled'}></td><td><b>${esc(r.w.id)}</b></td><td>${r.w.sheet}</td><td><b>${esc(r.sug||'-')}</b></td><td class="small">${r.c.map(x=>esc(x.v)+' ('+x.d+')').join(', ')||'không có'}</td></tr>`).join('')}</tbody></table></div>`,
    [{label:'Điền chiều dài đã tích',cls:'pri',value:b=>[...b.querySelectorAll('[data-ls]:checked')].map(c=>+c.dataset.ls)},{label:'Huỷ',value:null}],true);
  const B=$('askB'),al=B.querySelector('#lsAll');if(al)al.onchange=()=>B.querySelectorAll('[data-ls]:not(:disabled)').forEach(c=>c.checked=al.checked);
  const v=await pr;if(!v||!v.length)return;pushUndo();v.forEach(i=>{const w=rows[i].w;w.lenProf=false;w.length=rows[i].sug;w.lengthBasis='Gợi ý từ số DIM gần mũi tên – chưa xác nhận';w.lengthAuto=true});refreshAll();toast(`Đã điền gợi ý chiều dài cho ${v.length} ô W (chưa xác nhận)`,'ok',5000)}
