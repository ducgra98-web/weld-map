/* ===== v2.28: Kích thước hàn tự suy ra theo loại mối hàn + chiều dày Item =====
   Chiều dày lấy từ ô "Chiều dày" của mối hàn (số trước dấu ngoặc, mỗi phía cách nhau "/"; phía có nhiều số lấy số lớn nhất).
   t = chi tiết mỏng hơn (min các phía).
   - Groove / Butt (hàn ngấu hoàn toàn, CJP): kích thước = t.
   - Fillet: max(AWS D1.1 tối thiểu theo t, kích thước ghi chú bản vẽ U.O.S.) nhưng không lớn hơn t.
     AWS D1.1 tối thiểu: t ≤ 6 → 3; 6 < t ≤ 12 → 5; 12 < t ≤ 20 → 6; t > 20 → 8.
   - Fillet + Groove: "t + f", f = max(AWS tối thiểu, t/4 làm tròn lên), không quá 10 (fillet gia cường mối ngấu chữ T / góc).
   - Plug / Slot: chiều sâu điền = t nếu t ≤ 16, ngược lại max(16, t/2); lỗ Ø ≥ t + 8 (ghi ở Cơ sở).
   Giá trị máy điền: w.sizeAuto = true (ô cam, cảnh báo chưa xác nhận). Kích thước nhập tay / đọc từ ký hiệu hàn không bị ghi đè. */
function szDefault(){return {groove:true,fillet:'awsnote',fg:true,plug:true}}
function szEnsure(){if(!S.sizeRule||typeof S.sizeRule!=='object')S.sizeRule=szDefault();const d=szDefault();for(const k in d)if(S.sizeRule[k]==null)S.sizeRule[k]=d[k]}
function awsMinFillet(t){return t<=6?3:t<=12?5:t<=20?6:8}
const szR=x=>Math.round(x*10)/10;
/* chiều dày các phía từ ô Chiều dày: "14 / 9.5 (HW.. / CH14B)" -> [14, 9.5] */
function szSides(w){const s=String(w.thk||'').split('(')[0].trim();if(!s)return [];
  return s.split('/').map(seg=>{const n=(seg.match(/\d+(?:[.,]\d+)?/g)||[]).map(x=>parseFloat(x.replace(',','.'))).filter(x=>x>0);return n.length?Math.max(...n):null})}
function szCalc(w){szEnsure();const jt=w.jointType||'';const sd=szSides(w);if(!sd.length)return {err:'chưa có chiều dày Item'};
  if(sd.some(x=>x==null))return {err:'chiều dày còn "?"'};const t=Math.min(...sd);const tt=sd.length>1?'min('+sd.join(', ')+') = '+t:String(t);
  if(jt==='Groove'||jt==='Butt'){if(!S.sizeRule.groove)return null;return {size:String(t),basis:'Hàn ngấu (CJP) = chiều dày chi tiết mỏng hơn t = '+tt+' mm – kiểm tra'}}
  if(jt==='Fillet'){const r=S.sizeRule.fillet;if(r==='off')return null;const m=awsMinFillet(t),note=parseFloat(S.settings.defaultSize)||0;
    let v=r==='aws'?m:Math.max(m,note);let cap='';if(v>t){v=t;cap=', giới hạn ≤ t'}
    return {size:String(szR(v)),basis:'Fillet: '+(r==='aws'?'AWS D1.1 tối thiểu theo t = '+tt+' → '+m:'max(AWS D1.1 tối thiểu theo t = '+tt+' → '+m+(note?', ghi chú bản vẽ '+note:'')+')')+cap+' – kiểm tra'}}
  if(jt==='Fillet + Groove'){if(!S.sizeRule.fg)return null;const f=Math.min(10,Math.max(awsMinFillet(t),Math.ceil(t/4)));
    return {size:t+' + '+f,basis:'Ngấu t = '+tt+' + fillet gia cường max(AWS tối thiểu, t/4) = '+f+' (≤ 10) – kiểm tra'}}
  if(jt==='Plug / Slot'){if(!S.sizeRule.plug)return null;const d=t<=16?t:Math.max(16,szR(t/2));
    return {size:String(d),basis:'Plug/Slot: điền sâu '+d+(t<=16?' (= t)':' (≥ max(16, t/2))')+', lỗ Ø ≥ t + 8 = '+szR(t+8)+' mm, giả sử lỗ ở chi tiết mỏng hơn t = '+tt+' – kiểm tra'}}
  return null}
function szCan(w){const s=String(w.size||'').trim();if(!s||w.sizeAuto)return true;
  return /^Drawing note/.test(w.sizeBasis||'')&&s===String(S.settings.defaultSize||'').trim()}
function sizeFill(w){if(!w||!szCan(w))return false;const c=szCalc(w);
  if(c&&c.size){w.size=c.size;w.sizeBasis=c.basis;w.sizeAuto=true;return true}
  if(w.sizeAuto){const d=String(S.settings.defaultSize||'');if(w.jointType==='Fillet'&&d){w.size=d;w.sizeBasis='Drawing note ('+d+'mm U.O.S.) - verify'}else{w.size='';w.sizeBasis=''}w.sizeAuto=false}
  return false}
function bomDimFill(w,force){const r=bomDimFill0(w,force);if(w.lenExpr)lenEval(w,w.lenExpr);else pipeLenFill(w);sizeFill(w);return r}
function szRefill(){let n=0;S.welds.forEach(w=>{const a=w.size;sizeFill(w);if(w.size!==a)n++});return n}
function renderSz(){const host=$('bSzCard');if(!host)return;szEnsure();const R=S.sizeRule;
  host.querySelector('#bSzRule').innerHTML=`<tr><td><b>Groove / Butt</b> (BW, hàn ngấu)</td><td><label><input type="checkbox" data-sz="groove"${R.groove?' checked':''}> = chiều dày chi tiết mỏng hơn t</label></td></tr>
   <tr><td><b>Fillet</b> (FW)</td><td><select data-sz="fillet"><option value="awsnote"${R.fillet==='awsnote'?' selected':''}>max(AWS D1.1 tối thiểu, ghi chú bản vẽ ${esc(S.settings.defaultSize||'-')}), ≤ t</option><option value="aws"${R.fillet==='aws'?' selected':''}>AWS D1.1 tối thiểu theo t</option><option value="off"${R.fillet==='off'?' selected':''}>Không tự điền (giữ ghi chú bản vẽ)</option></select></td></tr>
   <tr><td><b>Fillet + Groove</b> (FW&amp;BW)</td><td><label><input type="checkbox" data-sz="fg"${R.fg?' checked':''}> "t + f", f = max(AWS tối thiểu, t/4) ≤ 10</label></td></tr>
   <tr><td><b>Plug / Slot</b> (PW)</td><td><label><input type="checkbox" data-sz="plug"${R.plug?' checked':''}> sâu = t (t ≤ 16) hoặc max(16, t/2); lỗ Ø ≥ t + 8</label></td></tr>
   <tr><td class="muted">Other / TBC</td><td class="muted">Không tự điền</td></tr>`;
  const n=S.welds.filter(w=>w.sizeAuto).length;host.querySelector('#bSzCnt').textContent=n?n+' mối hàn có kích thước máy điền (chưa xác nhận)':''}
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||t.dataset.sz==null)return;szEnsure();pushUndo();S.sizeRule[t.dataset.sz]=t.type==='checkbox'?t.checked:t.value;const n=szRefill();refreshAll();toast('Đã đổi quy tắc kích thước'+(n?' – cập nhật '+n+' mối hàn':''),'ok')});
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#bSzFill,[data-szok]');if(!b)return;
  if(b.dataset.szok!=null){const w=getW(selUid);if(!w)return;pushUndo();w.sizeAuto=false;refreshAll();return toast(w.id+': đã xác nhận kích thước '+w.size,'ok')}
  const L=S.welds.filter(w=>szCan(w));if(!L.length)return toast('Không có mối hàn nào cần điền (kích thước nhập tay / từ ký hiệu hàn được giữ nguyên)');
  pushUndo();let n=0;L.forEach(w=>{if(sizeFill(w))n++});refreshAll();
  const miss=L.filter(w=>!w.sizeAuto&&['Groove','Butt','Fillet + Groove','Plug / Slot','Fillet'].includes(w.jointType)).length;
  toast('Đã điền kích thước cho '+n+' mối hàn (ô cam, chưa xác nhận)'+(miss?'; '+miss+' mối hàn thiếu chiều dày Item':''),'ok',6000)});
