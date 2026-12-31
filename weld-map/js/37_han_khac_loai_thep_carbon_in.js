/* ===== Hàn khác loại thép carbon – inox (CS–SS) =====
   Người dùng: WPS ghi base metal "Carbon steels to Stainless steels" (AL-5313-WPS-S05) thì tự hiểu là WPS hàn CS với SS.
   - Nhóm base metal tự nhận: "Carbon steel(s) to Stainless steel(s)", "CS to SS", "Q235B to SS…" -> nhóm "CS+SS"
     (WPS cũ có nhóm "Q235B+SS" vẫn được hiểu như CS+SS). Áp khi đọc PDF và cho WPS đã có trong dự án đang trống nhóm.
   - Kiểm tra vật liệu với WPS CS+SS: mối hàn phải có 1 phía inox + 1 phía thép carbon.
       phía inox: tên có SS / inox / stainless / 304, 316L… (SS400 là thép carbon), hoặc nhóm "SS" trong bảng vật liệu;
       phía CS: nhóm đã xác nhận (không phải SS), hoặc tên vật liệu có ghi đúng trong base metal của WPS (vd "Q235B to SS316L").
       Thiếu 1 phía -> NOT SUPPORTED; phía CS chưa xác nhận nhóm -> TO BE CONFIRMED.
     Các kiểm tra khác (chiều dày groove, OD, quy trình, loại hàn) giữ như cũ.
   - Bảng vật liệu: thêm nhóm "SS" để chọn cho vật liệu inox. */
const CSSS_RE=/carbon\s*steels?\s*(?:to|&|and|\+|-|\/|với)\s*stainless|\bCS\s*(?:to|\+|-|\/)\s*SS\b|stainless\s*steels?\s*(?:to|&|and|\+|-|\/)\s*carbon|Q235B?\s*(?:to|\+|-)\s*(?:stainless|SS)/i;
function wpsDisGroup(g){return /^(CS|Q235B?)\s*\+\s*SS$/i.test(String(g||'').trim())}
wpsIsDissim=function(d){return !!d&&((d.groups||[]).some(wpsDisGroup)||CSSS_RE.test(d.base||''))};
wpsPdfGroups=(o=>function(base){if(CSSS_RE.test(String(base||'')))return ['CS+SS'];return o.apply(this,arguments)})(wpsPdfGroups);
if(!GROUP_OPTIONS.includes('SS'))GROUP_OPTIONS.push('SS');if(!GROUP_OPTIONS.includes('CS+SS'))GROUP_OPTIONS.push('CS+SS');
/* WPS đã có trong dự án: nhóm trống mà base metal ghi CS–SS -> điền CS+SS */
function csssFixDb(){(S.wpsDb||[]).forEach(d=>{if(!(d.groups||[]).length&&CSSS_RE.test(d.base||''))d.groups=['CS+SS']})}
function csssCheck(w,d){const r={status:'NONE',msgs:[]};let tbc=false,bad=false;const P=wpsShort(d.no)+': ';
  const mats=[w.matA,w.matB].filter(Boolean);
  if(!mats.length){tbc=true;r.msgs.push(P+'chưa nhập vật liệu.')}
  else{const base=String(d.base||'').toLowerCase();
    const ss=mats.filter(m=>wpsIsSSmat(m)),cs=mats.filter(m=>!wpsIsSSmat(m));
    if(!ss.length||!cs.length){bad=true;r.msgs.push(P+`WPS hàn thép carbon với inox (${d.base||'CS+SS'}), mối hàn ${ss.length?'không có phía thép carbon':'không có phía inox'} (${mats.join(' / ')}).`)}
    else{r.msgs.push(P+`hàn khác loại: inox ${[...new Set(ss)].join(', ')} với thép carbon ${[...new Set(cs)].join(', ')}.`);
      cs.forEach(m=>{const mi=matInfo(m);const named=base.includes(String(m).trim().toLowerCase());
        if(mi&&mi.confirmed&&mi.group&&!/^SS$/i.test(mi.group))return;if(named)return;
        tbc=true;r.msgs.push(P+`nhóm vật liệu ${m} (phía thép carbon) CHƯA XÁC NHẬN.`)})}}
  const isG=/Groove|Butt/.test(w.jointType||''),th=parseThk(w.thk);
  if(isG){if(!th.length){tbc=true;r.msgs.push(P+'chưa nhập chiều dày, không kiểm được phạm vi groove '+rng(d.groove)+' mm.')}
    else if(!wpsGrooveCo(d)){tbc=true;r.msgs.push(P+'chưa có phạm vi Groove, chưa kiểm được chiều dày.')}
    else th.forEach(t=>{const lo=d.groove[0],hi=d.groove[1];if((lo!=null&&t<lo)||(hi!=null&&t>hi)){bad=true;r.msgs.push(P+`chiều dày ${t} mm ngoài phạm vi groove ${rng(d.groove)} mm.`)}})}
  if(w.jointType==='TBC'||!w.jointType){tbc=true;r.msgs.push(P+'loại mối hàn chưa xác nhận.')}
  const od=parseFloat(w.pipeOD);if(od&&(isG||!wpsOdGrooveOnly(d))){const o=d.odRange||[null,null];if((o[0]!=null&&od<o[0])||(o[1]!=null&&od>o[1])){bad=true;r.msgs.push(P+`OD ống ${od} mm ngoài phạm vi "${d.od}".`)}}
  if(w.process&&!wpsProcOk(w.process,d.process,w)){bad=true;r.msgs.push(P+`quy trình hàn "${w.process}" khác WPS "${d.process}".`)}
  r.status=bad?'NOT SUPPORTED':tbc?'TBC':'SUPPORTED';
  r.msgs=[...new Set(r.msgs)];
  if(r.status==='SUPPORTED')r.msgs.unshift(P+'vật liệu (CS–inox), chiều dày, quy trình nằm trong phạm vi WPS.');
  return r}
wpsCheckOne=(o=>function(w,no){const d=S.wpsDb.find(x=>x.no===no);if(d&&wpsIsDissim(d))return csssCheck(w,d);return o.apply(this,arguments)})(wpsCheckOne);
/* tự điền: phía CS dùng nhóm đã xác nhận thì không bị loại vì "ngoài base metal" */
wpsAutoEval=(o=>function(w,c,list){const r=o.apply(this,arguments);r.rows.forEach(x=>{const d=S.wpsDb.find(y=>y.no===x.no);if(d&&wpsIsDissim(d))x.why=x.why.filter(s=>!/ngoài base metal/.test(s))});
  if(!r.block){r.pick=r.rows.filter(x=>!x.why.length).map(x=>x.no).slice(0,wpsAutoN(c||wpsAutoCfg()))}return r})(wpsAutoEval);
function csssWrapRA(){if(refreshAll.csss)return;const o=refreshAll;refreshAll=function(){try{csssFixDb()}catch(e){console.error(e)}return o.apply(this,arguments)};refreshAll.csss=true}
if(typeof refreshAll==='function')csssWrapRA();else document.addEventListener('DOMContentLoaded',()=>{csssWrapRA();try{csssFixDb();refreshAll()}catch(e){console.error(e)}});
Object.assign(window,{csssCheck,csssFixDb,CSSS_RE});
