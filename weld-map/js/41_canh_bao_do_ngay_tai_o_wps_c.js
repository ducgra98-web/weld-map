/* ===== Cảnh báo đỏ ngay tại ô WPS của mối hàn (người dùng 12/2026) =====
   wpsIssues(w,no) -> [{lvl:'err'|'note',msg}] cho từng WPS đã chọn (5 ô). Chỉ hiện khi có lỗi; tick "Dùng WPS này" thì ẩn.
   Kiểm được (lỗi đỏ):
     - Vật liệu: WPS CS–inox (vd S05) mà 2 vật liệu cùng loại (CS–CS hoặc inox–inox); WPS thép carbon mà có vật liệu inox;
       nhóm vật liệu ĐÃ XÁC NHẬN nằm ngoài base metal của WPS.
     - Chiều dày: mối BW / groove / FW&BW có chiều dày ngoài dải Groove của WPS. Fillet: chỉ khi WPS ghi dải fillet bằng số.
     - Pipe OD ngoài dải WPS (WPS ghi "PJP & FW OD: All sizes" thì chỉ áp cho mối groove).
     - Loại hàn: WPS chỉ ghi CJP mà mối hàn là fillet; WPS chỉ ghi PJP/FW mà mối hàn là butt.
     - Quy trình hàn nhập tay khác WPS (quy trình tự lấy theo WPS thì không cần kiểm).
   Ghi chú (xám): mối groove chưa có chiều dày; loại hàn chưa xác nhận.
   Không kiểm được (WPS không có dữ liệu tương ứng trong mối hàn): tư thế hàn, vật liệu hàn (AWS class), PQR, tiêu chuẩn.
   Nhóm vật liệu chưa xác nhận (vd Q355D) không báo đỏ ở đây; bước D vẫn báo TO BE CONFIRMED. */
function wpsIssues(w,no){const d=S.wpsDb.find(x=>x.no===no),out=[];if(!d)return [{lvl:'err',msg:'Không có trong danh mục WPS'}];
  const E=m=>out.push({lvl:'err',msg:m}),N=m=>out.push({lvl:'note',msg:m});
  const mats=[w.matA,w.matB].filter(Boolean),ss=mats.filter(m=>wpsIsSSmat(m)),cs=mats.filter(m=>!wpsIsSSmat(m));
  if(wpsIsDissim(d)){if(mats.length&&!(ss.length&&cs.length))E(ss.length?`Hai vật liệu đều inox (${mats.join(' / ')}) – WPS này chỉ hàn thép carbon với inox`:`Hai vật liệu cùng loại thép carbon (${mats.join(' / ')}) – WPS này chỉ hàn thép carbon với inox`)}
  else{if(ss.length)E(`Có vật liệu inox (${[...new Set(ss)].join(', ')}) – WPS này chỉ cho thép carbon`);
    mats.forEach(m=>{const mi=matInfo(m);if(mi&&mi.confirmed&&mi.group&&!(d.groups||[]).includes(mi.group)&&!/^SS$/i.test(mi.group))E(`${m} (${mi.group}) ngoài base metal ${d.base||''}`)})}
  const G=wpsGJ(w),th=parseThk(w.thk);
  if(!w.jointType||w.jointType==='TBC')N('Loại mối hàn chưa xác nhận');
  if(G){const g=d.groove||[null,null];if(!th.length)N('Chưa có chiều dày để kiểm dải Groove '+rng(g));else if(!wpsGrooveCo(d))N('WPS chưa có phạm vi Groove, chưa kiểm được chiều dày');
    else{const bad=[...new Set(th.filter(t=>(g[0]!=null&&t<g[0])||(g[1]!=null&&t>g[1])))];if(bad.length)E(`Dày ${bad.join(', ')} mm ngoài dải Groove ${rng(g)} mm`)}}
  if(/Fillet/.test(w.jointType||'')&&!G&&th.length&&typeof wpsPdfRange==='function'){const f=wpsPdfRange(d.fillet||'');if(f&&(f[0]!=null||f[1]!=null)){const bad=th.filter(t=>(f[0]!=null&&t<f[0])||(f[1]!=null&&t>f[1]));if(bad.length)E(`Dày ${[...new Set(bad)].join(', ')} mm ngoài dải Fillet ${rng(f)} mm`)}}
  const od=parseFloat(w.pipeOD);if(od&&(G||!wpsOdGrooveOnly(d))){const o=d.odRange||[null,null];if((o[0]!=null&&od<o[0])||(o[1]!=null&&od>o[1]))E(`OD ống ${od} mm ngoài dải ${d.od}`)}
  const wt=String(d.remarks||'').match(/Weld\s*type:\s*([^;]*)/i);if(wt){const t=wt[1];const cjp=/CJP/i.test(t),pf=/PJP|FW|fillet/i.test(t);
    if(cjp&&!pf&&w.jointType==='Fillet')E('WPS chỉ cho mối CJP, mối hàn này là Fillet');if(pf&&!cjp&&/^(Butt|Groove)$/.test(w.jointType||''))E('WPS chỉ cho PJP & Fillet, mối hàn này là '+w.jointType)}
  if(w.process&&!w.processAuto&&!wpN(w.process).some(p=>wpN(d.process).includes(p)))E(`Quy trình hàn ${w.process} khác WPS (${d.process})`);
  return out}
function wpsWarnApply(){const w=getW(selUid);if(!w||!$('pWps'))return;
  WPS_KEYS.forEach((k,i)=>{const sel=$(i?'pWps'+(i+1):'pWps');if(!sel)return;
    /* đánh dấu ⚠ cho WPS không hợp lệ trong danh sách chọn */
    [...sel.options].forEach(o=>{if(!o.value||o.dataset.ww)return;o.dataset.ww='1';if(wpsIssues(w,o.value).some(x=>x.lvl==='err'))o.textContent='⚠ '+o.textContent});
    const no=w[k];if(!no)return;const iss=wpsIssues(w,no);const err=iss.filter(x=>x.lvl==='err'),note=iss.filter(x=>x.lvl==='note');if(!err.length&&!note.length)return;
    const show=!w.wpsOverride;if(err.length&&show){sel.style.borderColor='#e8384f';sel.style.boxShadow='inset 0 0 0 1px #e8384f'}
    const div=document.createElement('div');div.className='small wpsWarn';div.style.cssText='grid-column:2;margin:-2px 0 4px;line-height:1.35';
    div.innerHTML=(show?err.map(x=>`<div style="color:#ff5c6c">⛔ ${esc(x.msg)}</div>`).join(''):err.length?`<div class="muted">${err.length} cảnh báo đã bỏ qua (Dùng WPS này)</div>`:'')+note.map(x=>`<div class="muted">• ${esc(x.msg)}</div>`).join('');
    const lb=document.createElement('label');lb.className='wpsWarnL';sel.after(lb);lb.after(div)})}
document.addEventListener('DOMContentLoaded',()=>{const o=renderC;renderC=function(){const r=o.apply(this,arguments);try{if(!['cad','list','set'].includes(cTab))wpsWarnApply()}catch(e){console.error(e)}return r}});
Object.assign(window,{wpsIssues,wpsWarnApply});

/* ===== Chép WPS + NDT từ mối hàn khác (người dùng: "nhập WPS và NDT giống với mối hàn khác") =====
   Khung mối hàn, mục WPS: "Giống mối hàn [Wn] 📋 Chép WPS + NDT" -> chép 5 ô WPS + VT/MT/PT/RT/UT.
   Tab Danh sách: "📋 Chép WPS + NDT…" -> chọn mối hàn nguồn, tick nhiều mối hàn đích. Ctrl+Z hoàn tác.
   WPS chép sang là "người nhập" (không phải máy điền), quy trình tự lấy theo WPS, cảnh báo đỏ vẫn kiểm lại. */
function wpsNdtCopy(src,targets){if(!src||!targets.length)return 0;pushUndo();let n=0;
  targets.forEach(w=>{if(w===src)return;wpsSetList(w,wpsAll(src));w.wpsAuto=false;w.wpsOverride=false;w.wpsOverrideReason='';NDT.forEach(k=>w[k]=src[k]||'');n++});
  refreshAll();toast(`Đã chép WPS ${wpsLabel(src)||'(trống)'} + NDT của ${src.id} sang ${n} mối hàn (Ctrl+Z để hoàn tác)`,'ok',6000);log(`Chép WPS + NDT từ ${src.id} sang ${targets.filter(w=>w!==src).map(w=>w.id).join(', ')}`);return n}
function wpsNdtSrcOpts(ex){return sortWelds(S.welds.filter(x=>x!==ex)).map(x=>[x.uid,`${x.id} – ${wpsLabel(x)?wpsLabel(x).replace(/^.*-WPS-/,''):'chưa WPS'}${NDT.some(k=>x[k])?' · '+NDT.filter(k=>x[k]).map(k=>k.toUpperCase()+' '+x[k]).join(' '):''}`])}
function wpsCopyRow(){const w=getW(selUid),f=$('foldWpsF');if(!w||!f||$('pCpSrc')||S.welds.length<2)return;
  f.insertAdjacentHTML('afterbegin',`<label>Giống mối hàn</label><div class="row2" style="gap:4px"><select id="pCpSrc" style="max-width:190px">${opt(wpsNdtSrcOpts(w),'')}</select><button class="sm" id="pCpGo" title="Chép 5 ô WPS và VT/MT/PT/RT/UT của mối hàn đã chọn sang ${esc(w.id)}">📋 Chép WPS + NDT</button></div>`);
  $('pCpGo').onclick=()=>{const s=getW($('pCpSrc').value);if(s)wpsNdtCopy(s,[w])}}
async function wpsNdtDialog(){if(S.welds.length<2)return toast('Cần ít nhất 2 mối hàn.','warn');const ws=sortWelds(S.welds.slice());const cur=getW(selUid);
  const v=await ask('Chép WPS + NDT',`<div class="frm"><label>Lấy từ mối hàn</label><select id="cpSrc">${opt(ws.map(x=>[x.uid,`${x.id} – ${wpsLabel(x)||'chưa WPS'}${NDT.some(k=>x[k])?' · '+NDT.filter(k=>x[k]).map(k=>k.toUpperCase()+' '+x[k]).join(' '):''}`]),cur?cur.uid:'')}</select></div>
    <p class="small">Tick các mối hàn nhận (5 ô WPS và VT/MT/PT/RT/UT bị thay bằng của mối hàn nguồn). <button class="sm" id="cpAll">Tick tất cả</button> <button class="sm" id="cpNone">Bỏ tick</button></p>
    <div class="tw" style="max-height:45vh"><table class="mini"><thead><tr><th></th><th>Weld</th><th>Tờ</th><th>Item</th><th>Type</th><th>WPS hiện tại</th><th>NDT hiện tại</th></tr></thead><tbody>${ws.map(x=>`<tr><td><input type="checkbox" data-cpt="${x.uid}"></td><td class="wid">${esc(x.id)}</td><td>${x.sheet}</td><td>${esc(typeof itemDisp==='function'?itemDisp(x.items):x.items)}</td><td>${esc(weldTypeCode(x.jointType)||'')}</td><td>${esc(wpsLabel(x)||'TBC')}</td><td class="small">${esc(NDT.filter(k=>x[k]).map(k=>k.toUpperCase()+' '+x[k]).join(' '))}</td></tr>`).join('')}</tbody></table></div>`,
    [{label:'Hủy',value:null},{label:'Chép sang mối hàn đã tick',cls:'pri',value:B=>{const src=B.querySelector('#cpSrc').value,t=[...B.querySelectorAll('[data-cpt]')].filter(x=>x.checked&&x.dataset.cpt!==src).map(x=>x.dataset.cpt);if(!t.length){toast('Chưa tick mối hàn nhận.','warn');return false}return {src,t}}}],true);
  if(v)wpsNdtCopy(getW(v.src),v.t.map(getW).filter(Boolean))}
document.addEventListener('click',e=>{const id=e.target&&e.target.id;if(id==='cpAll'||id==='cpNone')document.querySelectorAll('[data-cpt]').forEach(x=>x.checked=id==='cpAll')});
renderList=(o=>function(host){const r=o.apply(this,arguments);try{const t=host.querySelector('#lWpsA')||host.querySelector('#lThk');if(t&&!host.querySelector('#lCpWN')){t.insertAdjacentHTML('afterend','<button class="sm" id="lCpWN" title="Chép 5 ô WPS + NDT của 1 mối hàn sang nhiều mối hàn">📋 Chép WPS + NDT…</button>');host.querySelector('#lCpWN').onclick=()=>wpsNdtDialog()}}catch(e){console.error(e)}return r})(renderList);
document.addEventListener('DOMContentLoaded',()=>{const o=renderC;renderC=function(){const r=o.apply(this,arguments);try{if(!['cad','list','set'].includes(cTab))wpsCopyRow()}catch(e){console.error(e)}return r}});
Object.assign(window,{wpsNdtCopy,wpsNdtDialog});

/* ===== NDT: chỉ chọn 1 trong 4 giá trị 100% / 10% / 5% / - bằng nút bấm (không gõ); số cũ tự thêm % (người dùng 12/2026) =====
   Chỉ đổi cách ghi giá trị người dùng nhập ("100" -> "100%", "5 %" -> "5%", "-" giữ nguyên); không tự điền % NDT.
   Áp cho mọi mối hàn mỗi lần refresh (dữ liệu cũ "100" thành "100%"), nên bảng WM / PDF / Excel đều có %. */
const NDT_QUICK=['100%','10%','5%','1%','-'];
function ndtNorm(v){const t=String(v==null?'':v).trim();if(/^\d+(\.\d+)?$/.test(t))return t+'%';const m=/^(\d+(?:\.\d+)?)\s*%$/.exec(t);if(m)return m[1]+'%';if(/^[-–—]$/.test(t))return '-';return t}
function ndtWrapRA(){if(refreshAll.ndt)return;const o=refreshAll;refreshAll=function(){try{(S.welds||[]).forEach(w=>NDT.forEach(k=>{if(w[k]!=null&&w[k]!==''){const n=ndtNorm(w[k]);if(n!==w[k])w[k]=n}}))}catch(e){console.error(e)}return o.apply(this,arguments)};refreshAll.ndt=true}
if(typeof refreshAll==='function')ndtWrapRA();else document.addEventListener('DOMContentLoaded',ndtWrapRA);
function ndtQuickRow(){const w=getW(selUid);if(!w)return;document.querySelectorAll('#cDet .ndt input[data-k]').forEach(inp=>{if(inp.parentElement.querySelector('.ndtQ'))return;const k=inp.dataset.k;
  /* người dùng: không gõ, chỉ chọn 1 trong 4 giá trị */
  inp.readOnly=true;inp.tabIndex=-1;inp.title='Chọn bằng nút bên dưới (100% / 10% / 5% / -)';inp.style.cursor='default';
  if(w[k]&&!NDT_QUICK.includes(w[k])){inp.style.borderColor='#e8384f';inp.title=`Giá trị cũ "${w[k]}" không thuộc 100% / 10% / 5% / 1% / - : bấm chọn lại`;inp.insertAdjacentHTML('afterend',`<div class="small" style="color:#ff5c6c">chọn lại</div>`)}
  const d=document.createElement('div');d.className='ndtQ';d.style.cssText='display:flex;flex-wrap:wrap;gap:2px;margin-top:2px';
  d.innerHTML=NDT_QUICK.map(v=>`<button class="sm${w[k]===v?' pri':''}" data-ndq="${k}" data-v="${v}" style="padding:1px 4px;font-size:11px;min-width:0">${v}</button>`).join('');inp.after(d)})}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ndq]');if(!b)return;const w=getW(selUid);if(!w)return;e.preventDefault();pushUndo();const k=b.dataset.ndq;w[k]=w[k]===b.dataset.v?'':b.dataset.v;refreshAll()});
document.addEventListener('DOMContentLoaded',()=>{const o=renderC;renderC=function(){const r=o.apply(this,arguments);try{if(!['cad','list','set'].includes(cTab))ndtQuickRow()}catch(e){console.error(e)}return r}});
/* bước D: giá trị NDT khác 4 loại */
weldIssues=(o=>function(w){const iss=o.apply(this,arguments);const bad=NDT.filter(k=>w[k]&&!NDT_QUICK.includes(ndtNorm(w[k])));if(bad.length)iss.push({lvl:'WARNING',k:7,msg:'NDT '+bad.map(k=>k.toUpperCase()+' "'+w[k]+'"').join(', ')+' không thuộc 100% / 10% / 5% / 1% / - : chọn lại'});return iss})(weldIssues);
Object.assign(window,{ndtNorm});
