/* ===== v2.32: đếm point bằng chấm trên bản vẽ =====
   w.dots = [{x,y,s}] (PDF pt, tờ s). Chế độ 🎯 Chấm điểm: bấm trái lên bản vẽ = thêm 1 chấm (1 point) cho mối hàn đang chọn,
   bấm vào chấm đã có của mối hàn đó = xóa chấm. Bấm phải / Esc / bấm lại nút = xong. Nút giữa (con lăn) vẫn kéo bản vẽ.
   Có chấm mà số chấm khác số point -> cảnh báo (hạng mục 14). Chưa chấm -> không kiểm tra (không bắt buộc).
   Chấm chỉ hiện trên màn hình, không in ra PDF / DXF / Excel. Ctrl+Z hoàn tác từng chấm. */
let dotPick=false;
function wDots(w){return Array.isArray(w&&w.dots)?w.dots:[]}
function dotStat(w){const n=wDots(w).length,q=+w.qty||0;return {n,q,st:!n?'NONE':n===q?'OK':'BAD'}}
function dotHint(){const w=getW(selUid);if(!w)return;const d=dotStat(w);$('modeLbl').textContent=`CHẤM ĐIỂM – ${w.id}: ${d.n} chấm / ${d.q} point`;
  $('modeHint').textContent='Bấm vào từng vị trí hàn trên bản vẽ: mỗi chấm = 1 point. Bấm vào chấm đã có = xóa chấm đó. Kéo bản vẽ bằng nút giữa chuột / Shift. Bấm phải, Esc hoặc bấm lại nút 🎯 = xong.'}
async function dotPickToggle(on){if(on==null)on=!dotPick;
  if(on){const w=getW(selUid);if(!w)return toast('Chọn một mối hàn trước','warn');if(typeof itemPick!=='undefined'&&itemPick)await itemPickToggle(false);if(cadMode)await cadToggle(false);if(w.sheet!==curSheet)await gotoSheet(w.sheet);setMode('select')}
  dotPick=on;$('viewer').classList.toggle('add',on);const b=$('pDotPick');if(b)b.classList.toggle('on',on);
  if(on)dotHint();else setMode(mode||'select');drawOverlay()}
function dotRadius(){const a=toView(0,0),b=toView(3,0);return Math.max(3,Math.hypot(b.x-a.x,b.y-a.y))}
function dotAt(w,p,s){const r=4.5;let best=-1,bd=1e9;wDots(w).forEach((d,i)=>{if(d.s!==s)return;const k=Math.hypot(d.x-p.x,d.y-p.y);if(k<=r&&k<bd){bd=k;best=i}});return best}
document.addEventListener('pointerdown',e=>{if(!dotPick||window.DOTS2)return;const v=$('viewer');if(!v||!v.contains(e.target))return;
  if(e.button===1||(e.button===0&&e.shiftKey))return; /* kéo bản vẽ */
  if(e.button!==0){e.preventDefault();e.stopImmediatePropagation();dotPickToggle(false);return}
  e.preventDefault();e.stopImmediatePropagation();const w=getW(selUid);if(!w){dotPickToggle(false);return}
  if(w.sheet!==curSheet)return toast(`${w.id} nằm ở tờ ${w.sheet}`,'warn');const p=evtToPdf(e);if(!onPage(p))return;
  pushUndo();if(!Array.isArray(w.dots))w.dots=[];const i=dotAt(w,p,curSheet);
  if(i>=0)w.dots.splice(i,1);else w.dots.push({x:+p.x.toFixed(2),y:+p.y.toFixed(2),s:curSheet});
  refreshAll();dotHint()},true);
document.addEventListener('contextmenu',e=>{if(dotPick&&$('viewer').contains(e.target))e.preventDefault()},true);
document.addEventListener('keydown',e=>{if(dotPick&&e.key==='Escape'){e.stopImmediatePropagation();dotPickToggle(false)}},true);
/* vẽ chấm: mối hàn đang chọn = cam đánh số; mối hàn khác = chấm nhỏ mờ */
drawOverlay1=(o=>function(keep){const r=o.apply(this,arguments);try{if(!vp1)return r;const sv=$('overlay'),R=dotRadius();
  const g=svgEl('g',{'data-dots':'1','pointer-events':'none'});
  S.welds.forEach(w=>{const D=wDots(w);if(!D.length)return;const me=w.uid===selUid;if(!me&&!dotPick&&!S.settings.showAllDots)return;
    D.forEach((d,i)=>{if(d.s!==curSheet)return;const c=toView(d.x,d.y);
      g.appendChild(svgEl('circle',{cx:c.x,cy:c.y,r:me?R:R*0.6,fill:typeof dotColor==='function'?dotColor(d):(me?'#ff7a1a':'#18a0a0'),'fill-opacity':me?0.9:0.45,stroke:'#fff','stroke-width':me?R*0.25:R*0.15}));
      if(me){const t=svgEl('text',{x:c.x+R*1.15,y:c.y-R*0.9,'font-size':R*2.1,'font-family':'Arial','font-weight':'bold',fill:typeof dotColor==='function'?dotColor(d):'#ff7a1a',stroke:'#000','stroke-width':R*0.18,'paint-order':'stroke'});t.textContent=String(i+1);g.appendChild(t)}})});
  if(g.firstChild)sv.appendChild(g)}catch(e){console.error(e)}return r})(drawOverlay1);
/* dòng trong khung Mối hàn đang chọn */
function dotRowHtml(w){const d=dotStat(w),ofs=wDots(w).filter(x=>x.s!==w.sheet).length;
  const chip=d.st==='OK'?'<span class="chip s-COMPLETE">KHỚP</span>':d.st==='BAD'?'<span class="chip s-WARNING">LỆCH</span>':'<span class="small muted">chưa chấm</span>';
  return `<label>Chấm trên bản vẽ</label><div class="row2" style="flex-wrap:wrap;gap:4px"><button class="sm${dotPick?' on':''}" id="pDotPick" title="Bấm từng vị trí hàn trên bản vẽ, mỗi chấm = 1 point">🎯 Chấm điểm</button><b>${d.n}</b><span class="small">chấm / ${d.q} point</span>${chip}${d.n&&d.st==='BAD'?`<button class="sm" data-dotset="1" title="Đặt số point của mối hàn = số chấm">Point = ${d.n}</button>`:''}${d.n?'<button class="sm" data-dotclr="1">Xóa chấm</button>':''}</div>${ofs?`<label></label><div class="small" style="color:var(--warn)">${ofs} chấm nằm ở tờ khác (mối hàn đã đổi tờ).</div>`:''}`}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('#pDotPick,[data-dotset],[data-dotclr]');if(!t)return;const w=getW(selUid);if(!w)return;
  if(t.id==='pDotPick')return dotPickToggle(null);
  if(t.dataset.dotset){pushUndo();w.qty=wDots(w).length;refreshAll();return toast(`${w.id}: số point = ${w.qty} (theo số chấm)`,'ok')}
  if(t.dataset.dotclr){pushUndo();w.dots=[];refreshAll();return toast(`Đã xóa chấm của ${w.id} (Ctrl+Z để hoàn tác)`)}});
/* QC hạng mục 14 */
CHECKS.push([14,'Số chấm trên bản vẽ khác số point']);
weldIssues=(o=>function(w){const iss=o.apply(this,arguments);const d=dotStat(w);if(d.st==='BAD')iss.push({lvl:'WARNING',k:14,msg:`Chấm trên bản vẽ: ${d.n} chấm, nhưng ${w.id} ghi ${d.q} point`});return iss})(weldIssues);
/* đổi mối hàn đang chọn / rời bước C -> thoát chế độ chấm */
showSec=(o=>function(id){if(dotPick&&id!=='sC')dotPickToggle(false);return o.apply(this,arguments)})(showSec);
renderC=(o=>function(){const r=o.apply(this,arguments);if(dotPick){const w=getW(selUid);if(!w)dotPickToggle(false);else dotHint()}return r})(renderC);
