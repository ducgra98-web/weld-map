/* ===== v2.33: bỏ "phía đếm" (đếm mọi phía như v2.30), xóa chấm đơn lẻ, nhiều loại chấm theo màu =====
   S.dotTypes = [{id,name,color,count}] (count=false: chấm không tính vào số point, vd "cần kiểm tra lại").
   Chấm: {x,y,s,t} (t = id loại; thiếu = loại đầu tiên).
   Xóa 1 chấm: (a) bấm phải vào chấm, (b) chế độ "✖ Xóa chấm" rồi bấm trái vào chấm (của mọi mối hàn trên tờ),
   (c) bấm vào chấm của mối hàn đang chọn, (d) × trong danh sách chấm, (e) Delete / Backspace = xóa chấm vừa chấm. */
window.DOTS2=true;
cntIdx=function(){return -1};
const DOT_PAL=['#ff7a1a','#e8384f','#2a9df4','#22b573','#a463f2','#f2c94c','#00b8c4','#ff5fa2'];
let dotCur=null,dotErase=false;
function dotTypes(){if(!Array.isArray(S.dotTypes)||!S.dotTypes.length)S.dotTypes=[{id:'P',name:'Point',color:'#ff7a1a',count:true}];return S.dotTypes}
function dotType(id){const T=dotTypes();return T.find(t=>t.id===id)||T[0]}
function dotCurType(){const T=dotTypes();if(!T.some(t=>t.id===dotCur))dotCur=T[0].id;return dotType(dotCur)}
function dotColor(d){return dotType(d&&d.t).color||'#ff7a1a'}
function dotCounts(w){const m=new Map();wDots(w).forEach(d=>{const t=dotType(d.t);m.set(t.id,(m.get(t.id)||0)+1)});return m}
function dotStat(w){const D=wDots(w),n=D.filter(d=>dotType(d.t).count!==false).length,q=+w.qty||0;return {n,all:D.length,q,st:!D.length?'NONE':n===q?'OK':'BAD'}}
function dotCountTxt(w){const m=dotCounts(w);return dotTypes().filter(t=>m.get(t.id)).map(t=>`${t.name} ${m.get(t.id)}${t.count===false?' (không tính)':''}`).join(' · ')}
function dotHint(){const w=getW(selUid);if(!w)return;const d=dotStat(w),ct=dotCurType(),txt=dotCountTxt(w);
  $('modeLbl').textContent=dotErase?`XÓA CHẤM – ${w.id}: ${d.n} / ${d.q} point`:`CHẤM ĐIỂM (${ct.name}) – ${w.id}: ${d.n} / ${d.q} point${txt&&dotTypes().length>1?' ['+txt+']':''}`;
  $('modeHint').textContent=dotErase?'Bấm vào chấm cần xóa (chấm của mọi mối hàn trên tờ này). Bấm lại nút ✖ Xóa chấm để chấm tiếp. Esc = xong.'
   :'Bấm trái = thêm chấm loại đang chọn (1 point). Bấm phải vào chấm = xóa chấm đó. Delete / Backspace = xóa chấm vừa chấm. Nút giữa chuột / Shift + kéo = di chuyển bản vẽ. Esc hoặc bấm lại nút 🎯 = xong.'}
/* chấm gần p trên tờ s: ưu tiên mối hàn đang chọn; any = tìm cả mối hàn khác */
function dotFind(p,s,any){const r=Math.max(4.5,7/Math.max(zoom,0.3));let best=null;
  const scan=w=>wDots(w).forEach((d,i)=>{if(d.s!==s)return;const k=Math.hypot(d.x-p.x,d.y-p.y);if(k<=r&&(!best||k<best.k))best={w,i,k}});
  const me=getW(selUid);if(me)scan(me);if(!best&&any)S.welds.forEach(w=>{if(w!==me)scan(w)});return best}
function dotDel(w,i){pushUndo();w.dots.splice(i,1);refreshAll();if(dotPick)dotHint()}
document.addEventListener('pointerdown',e=>{if(!dotPick)return;const v=$('viewer');if(!v||!v.contains(e.target))return;
  if(e.button===1||(e.button===0&&e.shiftKey))return;
  e.preventDefault();e.stopImmediatePropagation();const w=getW(selUid);if(!w){dotPickToggle(false);return}
  const p=evtToPdf(e);
  if(e.button===2){const h=dotFind(p,curSheet,dotErase);if(h){dotDel(h.w,h.i);toast(`Đã xóa 1 chấm của ${h.w.id}`,'ok',1500)}else toast('Bấm phải đúng vào chấm để xóa. Esc = thoát chế độ chấm.','warn',2500);return}
  if(e.button!==0)return;
  if(dotErase){const h=dotFind(p,curSheet,true);if(!h)return toast('Không có chấm ở chỗ bấm','warn',1500);dotDel(h.w,h.i);return toast(`Đã xóa 1 chấm của ${h.w.id}`,'ok',1500)}
  if(w.sheet!==curSheet)return toast(`${w.id} nằm ở tờ ${w.sheet}`,'warn');if(!onPage(p))return;
  const h=dotFind(p,curSheet,false);if(h){dotDel(h.w,h.i);return}
  pushUndo();if(!Array.isArray(w.dots))w.dots=[];w.dots.push({x:+p.x.toFixed(2),y:+p.y.toFixed(2),s:curSheet,t:dotCurType().id});refreshAll();dotHint()},true);
document.addEventListener('keydown',e=>{if(!dotPick)return;if(e.key!=='Delete'&&e.key!=='Backspace')return;const t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;
  e.preventDefault();e.stopImmediatePropagation();const w=getW(selUid);if(!w||!wDots(w).length)return;dotDel(w,w.dots.length-1);toast('Đã xóa chấm vừa chấm','ok',1200)},true);
dotPickToggle=(o=>async function(on){if(on===false||(on==null&&dotPick))dotErase=false;return o.apply(this,arguments)})(dotPickToggle);
function dotEraseToggle(){if(!dotPick){dotPickToggle(true).then(()=>{dotErase=true;dotHint();renderC()});return}dotErase=!dotErase;dotHint();renderC();drawOverlay()}
/* khung Mối hàn đang chọn */
function dotRowHtml(w){const d=dotStat(w),D=wDots(w),ofs=D.filter(x=>x.s!==w.sheet).length,ct=dotCurType(),cn=dotCounts(w);
  const chip=d.st==='OK'?'<span class="chip s-COMPLETE">KHỚP</span>':d.st==='BAD'?'<span class="chip s-WARNING">LỆCH</span>':'<span class="small muted">chưa chấm</span>';
  const sw=c=>`<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${esc(c)};border:1px solid #fff;vertical-align:-1px"></span>`;
  let h=`<label>Chấm trên bản vẽ</label><div class="row2" style="flex-wrap:wrap;gap:4px"><button class="sm${dotPick&&!dotErase?' on':''}" id="pDotPick" title="Bấm từng vị trí hàn trên bản vẽ, mỗi chấm = 1 point">🎯 Chấm điểm</button><button class="sm${dotErase?' on':''}" id="pDotErase" title="Bấm vào chấm trên bản vẽ để xóa từng chấm (cả chấm của mối hàn khác)">✖ Xóa chấm</button><b>${d.n}</b><span class="small">/ ${d.q} point</span>${chip}${d.all&&d.st==='BAD'?`<button class="sm" data-dotset="1" title="Đặt số point của mối hàn = số chấm được tính">Point = ${d.n}</button>`:''}</div>`;
  h+=`<label>Loại chấm</label><div class="row2" style="flex-wrap:wrap;gap:4px">${dotTypes().map(t=>`<button class="sm${t.id===ct.id?' on':''}" data-dtype="${esc(t.id)}" title="${t.count===false?'Không tính vào số point':'Tính vào số point'} – bấm để chấm loại này">${sw(t.color)} ${esc(t.name)}${cn.get(t.id)?' <b>'+cn.get(t.id)+'</b>':''}${t.count===false?' <span class="muted">(không tính)</span>':''}</button>`).join('')}<button class="sm" id="pDotTypes" title="Thêm / sửa loại chấm (tên, màu, có tính point không)">＋ Loại / sửa</button></div>`;
  if(D.length){h+=`<div style="grid-column:1/-1"><details ${window._dotListOpen?'open':''} ontoggle="window._dotListOpen=this.open"><summary class="small" style="cursor:pointer">Danh sách ${D.length} chấm – bấm × để xóa từng chấm${D.length?'':''}</summary><div style="display:flex;flex-wrap:wrap;gap:3px;padding:4px 0;max-height:160px;overflow:auto">${D.map((x,i)=>`<span class="chip" style="border-color:${esc(dotColor(x))};padding:1px 4px" title="${esc(dotType(x.t).name)} – tờ ${x.s}">${sw(dotColor(x))} ${i+1}<a href="#" data-dotdel="${i}" style="margin-left:3px;color:var(--err);text-decoration:none" title="Xóa chấm ${i+1}">×</a></span>`).join('')}</div><button class="sm dng" data-dotclr="1">Xóa hết chấm của ${esc(w.id)}</button></details></div>`}
  if(ofs)h+=`<label></label><div class="small" style="color:var(--warn)">${ofs} chấm nằm ở tờ khác (mối hàn đã đổi tờ).</div>`;
  return h}
async function dotTypesDialog(){const T=clone(dotTypes());
  const row=(t,i)=>`<tr data-dti="${i}"><td><input type="color" data-dtc value="${esc(t.color)}" style="width:42px;height:26px;padding:0"></td><td><input data-dtn value="${esc(t.name)}" style="width:170px"></td><td class="c"><input type="checkbox" data-dtk ${t.count!==false?'checked':''}></td><td class="r small">${S.welds.reduce((a,w)=>a+wDots(w).filter(d=>dotType(d.t).id===t.id).length,0)}</td><td>${i?`<button class="sm dng" data-dtx="${i}">Xóa</button>`:'<span class="small muted">mặc định</span>'}</td></tr>`;
  const html=`<p class="small">Mỗi loại chấm một màu. Bỏ tích <b>Tính point</b> cho loại chỉ để đánh dấu (vd "cần kiểm tra lại"): chấm loại đó không cộng vào số point. Xóa một loại thì các chấm của loại đó chuyển về loại đầu tiên.</p>
   <table class="mini" id="dtTbl"><thead><tr><th>Màu</th><th>Tên</th><th>Tính point</th><th class="r">Số chấm</th><th></th></tr></thead><tbody>${T.map(row).join('')}</tbody></table>
   <div style="margin-top:6px"><button class="sm" id="dtAdd">+ Thêm loại</button></div>`;
  setTimeout(()=>{const B=$('dtTbl');if(!B)return;const tb=B.querySelector('tbody');
    $('dtAdd').onclick=()=>{const i=tb.children.length;const c=DOT_PAL[i%DOT_PAL.length];tb.insertAdjacentHTML('beforeend',row({id:'',name:'Loại '+(i+1),color:c,count:true},i))};
    tb.addEventListener('click',e=>{const x=e.target.closest('[data-dtx]');if(x)x.closest('tr').remove()})},50);
  const v=await ask('Loại chấm',html,[{label:'Hủy',value:null},{label:'Lưu',cls:'pri',value:B=>[...B.querySelectorAll('#dtTbl tbody tr')].map(tr=>({i:+tr.dataset.dti,name:tr.querySelector('[data-dtn]').value.trim(),color:tr.querySelector('[data-dtc]').value,count:tr.querySelector('[data-dtk]').checked}))}],true);
  if(!v)return;pushUndo();const old=dotTypes(),keep=new Set();
  const NT=v.map((r,k)=>{const o=old[r.i]&&k<=r.i&&r.i<old.length?old[r.i]:null;const id=o?o.id:'T'+Date.now().toString(36)+k;keep.add(id);return {id,name:r.name||('Loại '+(k+1)),color:r.color||DOT_PAL[k%DOT_PAL.length],count:r.count}});
  if(!NT.length)NT.push({id:'P',name:'Point',color:'#ff7a1a',count:true});
  const first=NT[0].id;S.welds.forEach(w=>wDots(w).forEach(d=>{if(!keep.has(d.t||old[0].id))d.t=first;else if(!d.t)d.t=old[0].id}));
  S.dotTypes=NT;refreshAll();toast('Đã lưu loại chấm','ok')}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('#pDotErase,#pDotTypes,[data-dtype],[data-dotdel]');if(!t)return;
  if(t.id==='pDotErase')return dotEraseToggle();if(t.id==='pDotTypes')return dotTypesDialog();
  const w=getW(selUid);if(!w)return;
  if(t.dataset.dtype){dotCur=t.dataset.dtype;dotErase=false;if(!dotPick)dotPickToggle(true);else{dotHint();renderC()}return}
  if(t.dataset.dotdel!=null){e.preventDefault();const i=+t.dataset.dotdel;if(w.dots&&w.dots[i])dotDel(w,i)}});
/* chỉ dùng cách đếm cũ: khung đối chiếu BOM như v2.30, kèm ghi chú khi ô Item có "*n" */
function bomInlineNote(w){const m=itemPerMap(w);if(!m.size)return '';return `<label></label><div class="small muted">Ô Item ghi ${[...m].map(([i,n])=>'Item '+esc(i)+' = '+n+' point/ct').join(', ')} (thắng ô Point / 1 chi tiết).</div>`}
