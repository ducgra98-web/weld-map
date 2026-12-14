/* v2.28.2: Chiều dài hàn nhập phép tính (=305*4) và "CHU VI" (chu vi tấm / tiết diện của Item).
   Kết quả ghi vào ô Chiều dài, công thức giữ ở ô "cơ sở" và w.lenExpr. */
/* chu vi tấm từ cột LENGTH/AREA của BOM: "305x305" -> 2(305+305); "220 DIA" -> π×220 */
function plateGeom(r){if(!r)return null;for(const s of [r.size,r.desc]){const t=String(s||'').toUpperCase().replace(/×/g,'X');let m;
    if((m=t.match(/(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)/)))return {L:2*(+m[1]+ +m[2]),f:'2×('+m[1]+'+'+m[2]+')'};
    if((m=t.match(/(\d+(?:\.\d+)?)\s*(?:MM\s*)?(?:DIA\b|Ø)/)||t.match(/Ø\s*(\d+(?:\.\d+)?)/)))return {L:Math.PI*+m[1],f:'π×'+m[1]}}return null}
function partPerim(it,w){const r=bomRowX(it,w.sheet);if(!r)return {it,err:'Item '+it+' không có trong BOM'};const g=bomGeom(r.size)||bomGeom(r.desc);
  if(g&&g.kind==='PL'){const p=plateGeom({size:r.size});if(p)return {it,L:p.L,f:p.f,txt:'tấm '+(r.desc||'')};return {it,err:'Item '+it+' ('+r.desc+'): BOM không có kích thước tấm'}}
  if(g&&g.kind==='pipe'&&g.od)return {it,L:Math.PI*g.od,f:'π×'+g.od,txt:g.txt};
  const d=profDims(r);if(d){const L=wtPerim(d,'all');if(L!=null)return {it,L,f:wtFormula(d,'all'),txt:d.txt}}
  const p=plateGeom({size:r.size});if(p)return {it,L:p.L,f:p.f,txt:r.desc||''};
  return {it,err:'Item '+it+' ('+(r.desc||'')+'): chưa tính được chu vi'}}
/* "CHU VI" = chu vi tấm trong ô Item (ưu tiên tấm; nhiều tấm -> nhỏ nhất); "CHU VI 14" = của Item 14 */
function chuVi(w,it){if(it)return partPerim(it,w);const P=weldSides(w).flat().map(i=>partPerim(i,w));const ok=P.filter(p=>p.L!=null);if(!ok.length)return P[0]||{err:'Ô Item trống'};
  const pl=ok.filter(p=>/^tấm/.test(p.txt||''));const L=pl.length?pl:ok;return L.reduce((a,b)=>b.L<a.L?b:a)}
const lenR=x=>Math.round(x*10)/10;
function lenEval(w,expr){const raw=String(expr==null?w.length:expr).trim();if(!raw)return false;
  if(!/^=/.test(raw)&&!/CHU\s*VI/i.test(raw)&&!/[*\/+()]/.test(raw))return false;
  let e=raw.replace(/^=/,''),notes=[],err=null;
  e=e.replace(/CHU\s*VI(?:\s+(?:ITEM\s*)?([\w.]+(?:@\d+)?))?/gi,(m0,it)=>{if(it&&/^\d+(\.\d+)?$/.test(it)&&!bomRowX(it,w.sheet))it=null;const c=chuVi(w,it);if(c.L==null){err=c.err;return '0'}notes.push('chu vi Item '+c.it+(c.txt?' ('+c.txt+')':'')+' = '+c.f+' = '+lenR(c.L));return '('+c.L+')'});
  if(err){toast('CHU VI: '+err,'err',6000);return false}
  e=e.replace(/,/g,'.').replace(/[x×]/gi,'*');
  if(!/^[\d.\s+\-*\/()]+$/.test(e)){toast('Chiều dài: phép tính chỉ được dùng số, + - * / ( ) và CHU VI','err',6000);return false}
  let v;try{v=Function('"use strict";return ('+e+')')()}catch(x){toast('Phép tính lỗi: '+raw,'err');return false}
  if(!isFinite(v)){toast('Phép tính lỗi: '+raw,'err');return false}
  w.length=String(lenR(v));w.lenExpr=raw;w.lengthBasis=raw+(notes.length?' ('+notes.join('; ')+')':'');w.lengthAuto=false;w.lenOD=false;w.lenProf=false;return true}
