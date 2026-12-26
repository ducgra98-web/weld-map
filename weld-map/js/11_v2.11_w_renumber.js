/* ================= v2.11 =================
   1) Số W luôn liền mạch: sau khi thêm / xóa / gộp / đổi tờ, đánh lại số theo
      thứ tự tờ, giữ thứ tự cũ trong tờ -> không lủng số, mối thêm mới nằm cuối
      dải số của tờ đó, các số sau dời lên.
   2) Mối hàn có ống: chiều dài hàn mặc định = OD ống (sửa được).          */
let _wSig=null;
function weldSig(){return S.welds.map(w=>w.uid+':'+w.sheet).sort().join('|')}
/* bản vẽ theo 3D từ Bóc 3D: số W phải trùng với bản đặt trên AFC, nên giữ thứ tự số thay vì xếp theo tờ */
/* số W ghi sẵn trong STP (khoaSo): không dồn số khi thiếu W, chỉ đánh lại mối trùng số hoặc chưa có số */
function khoaIds(){const ch=[],co=new Set();let n=S.welds.reduce((m,w)=>Math.max(m,idNum(w.id)??0),0);S.welds.forEach(w=>{if(idNum(w.id)!=null&&!co.has(w.id)){co.add(w.id);return}const o=w.id;w.id=fmtId(++n);co.add(w.id);ch.push(o+'→'+w.id)});return ch}
function compactIds(){if(S.weldMap&&S.weldMap.khoaSo)return khoaIds();const giu=!!(S.weldMap&&S.weldMap.giuSo),L=S.welds.slice().sort((a,b)=>(giu?0:a.sheet-b.sheet)||((idNum(a.id)??1e9)-(idNum(b.id)??1e9))||String(a.id).localeCompare(String(b.id)));
  const ch=[];L.forEach((w,i)=>{const n=fmtId(i+1);if(w.id!==n){ch.push(w.id+'→'+n);w.id=n}});return ch}
function autoRenumber(){const sig=weldSig();if(_wSig!==null&&sig!==_wSig){const ch=compactIds();if(ch.length)log('Đánh lại số mối hàn cho liền mạch: '+ch.join(', '),'OK')}_wSig=sig}
function pipeLenFillOld(w){if(!w)return;let ods=String(w.pipeOD||'').split('/').map(s=>parseFloat(s)).filter(x=>x>0);
  if(!ods.length){const d=bomDims(w);if(d&&!d.missing&&d.od)ods=d.od.split('/').map(s=>parseFloat(s)).filter(x=>x>0)}
  const can=!String(w.length||'').trim()||w.lengthAuto||w.lenOD;
  if(ods.length){if(can){const od=Math.min(...ods);w.length=String(od);w.lengthBasis='= OD ống '+od+' mm (mặc định, sửa được)';w.lenOD=true;w.lengthAuto=false}}
  else if(w.lenOD){w.length='';w.lengthBasis='';w.lenOD=false}}
