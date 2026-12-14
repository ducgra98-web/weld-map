/* ===== v2.35: TỰ ĐỘNG ĐIỀN WPS, ghép 2 WPS cho 1 mối hàn (vd AL-5313-WPS-S01/S02) =====
   Người dùng (12/2026) yêu cầu tự điền WPS và cho phép gắn chung 2 WPS. Thay quy tắc cũ "không tự gán WPS".
   - Danh sách ưu tiên (bước B / tab Danh sách: "⚡ Tự điền WPS…"): tick WPS được dùng + thứ tự. Mặc định: nếu đã có WPS
     người dùng thêm (vd đọc từ PDF AL-5313) thì chỉ tick các WPS đó, theo thứ tự trong danh mục.
   - Mỗi mối hàn: lấy theo thứ tự các WPS HỢP LỆ, chế độ ghép 2 -> 2 WPS đầu tiên (WPS + WPS thứ 2), chế độ 1 -> 1 WPS.
     Hợp lệ = loại hàn đã chọn; groove/butt: có chiều dày và nằm trong phạm vi groove; OD ống trong phạm vi (WPS có
     "PJP & FW OD: All sizes" thì OD chỉ áp cho mối groove); quy trình hàn (nếu đã nhập) trùng; nhóm vật liệu ĐÃ XÁC NHẬN
     nằm trong base metal; WPS thép khác loại (CS–inox, nhóm Q235B+SS) chỉ dùng khi có vật liệu inox, và ngược lại.
     Vật liệu chưa xác nhận nhóm (vd Q355D) không chặn việc điền, nhưng kết quả kiểm tra vẫn là TO BE CONFIRMED.
   - WPS máy điền: w.wpsAuto = true (ô cam + nút Xác nhận + cảnh báo bước D). Tự cập nhật khi đổi loại hàn / chiều dày /
     OD / vật liệu / quy trình. Chọn tay hoặc Xác nhận -> không bao giờ bị đổi nữa.
   - Mối hàn mới (+ Thêm mối hàn, Đánh mối hàn tự động) được tự điền nếu bật "Tự điền cho mối hàn mới".
   - Nhãn 2 WPS cùng tiền tố: "AL-5313-WPS-S01/S02"; khác tiền tố: ghi đủ cả 2 số.
   - Sửa kèm: chiều dày dùng để kiểm groove chỉ lấy phần số trước "(" (trước đây "14 / 14 (HW250x250x14x9 …)" bị đọc cả 250).
   - Không tự điền % NDT. */
parseThk=function(t){const s=String(t||'').replace(/\(.*$/s,'').replace(/,/g,' ');const n=s.match(/\d+(\.\d+)?/g);return n?n.map(Number):[]};
function wpsPrefix(no){const m=/^(.*-WPS-)/i.exec(String(no||''));return m?m[1]:''}
wpsLabel=function(w){if(!w||!w.wps)return '';if(!w.wps2)return w.wps;const p=wpsPrefix(w.wps);return w.wps+'/'+(p&&wpsPrefix(w.wps2).toUpperCase()===p.toUpperCase()?w.wps2.slice(p.length):w.wps2)};
/* "FCAW-GS" = FCAW; "GTAW + FCAW" = 2 quy trình */
function wpN(p){return String(p||'').toUpperCase().replace(/\(.*?\)/g,'').split(/\s*(?:\+|&|\/|,|\bAND\b)\s*/).map(x=>x.replace(/\s+/g,'').replace(/-(GS|G|S|SS)$/,'')).filter(Boolean)}
wpsProcOk=function(proc,dproc,w){const need=wpN(proc);if(!need.length)return true;const have=new Set(wpN(dproc));
  if(w&&w.wps2)[w.wps,w.wps2].forEach(n=>{const d=S.wpsDb.find(x=>x.no===n);if(d)wpN(d.process).forEach(x=>have.add(x))});return need.every(x=>have.has(x))};
function wpsGJ(w){return /Groove|Butt/.test(w.jointType||'')}
function wpsOdGrooveOnly(d){return /PJP\s*&\s*FW\s*OD\s*:\s*All\s*sizes?/i.test(String(d&&d.remarks||''))}
wpsCheckOne=(o=>function(w,no){const d=S.wpsDb.find(x=>x.no===no);if(d&&w.pipeOD&&!wpsGJ(w)&&wpsOdGrooveOnly(d))return o.call(this,{...w,pipeOD:''},no);return o.call(this,w,no)})(wpsCheckOne);

function wpsIsSSmat(m){const t=String(m||'').trim();if(!t||/^Q235B$/i.test(t))return false;if(/stainless|inox|\bSUS|\bSS(?![A-Z]|\s*[45]\d\d)|(?:^|[^0-9])3(?:0[1-9]|1[0-9]|21)L?H?\b/i.test(t))return true;const mi=matInfo(t);return !!(mi&&/^(SS|stainless.*)$/i.test(mi.group||''))}
function wpsIsDissim(d){return (d.groups||[]).some(g=>/\+\s*SS|stainless/i.test(g))||/stainless/i.test(d.base||'')}
function wpsAutoCfg(){const st=S.settings||(S.settings={});const c=st.wpsAutoCfg||(st.wpsAutoCfg={});
  if(!Array.isArray(c.order))c.order=[];if(c.off!=null&&!Array.isArray(c.off))c.off=null;if(c.pair==null)c.pair=true;if(c.live==null)c.live=true;return c}
/* thứ tự + bật/tắt của từng WPS trong danh mục */
function wpsAutoList(c){c=c||wpsAutoCfg();const db=S.wpsDb.map(d=>d.no),hasUser=S.wpsDb.some(d=>d.user);
  const ord=(c.order||[]).filter(n=>db.includes(n));
  const rest=S.wpsDb.map((d,i)=>({d,i})).filter(x=>!ord.includes(x.d.no)).sort((a,b)=>hasUser&&!!a.d.user!==!!b.d.user?(a.d.user?-1:1):a.i-b.i).map(x=>x.d.no);
  const off=Array.isArray(c.off)?c.off:(hasUser?S.wpsDb.filter(d=>!d.user).map(d=>d.no):[]);
  return ord.concat(rest).map(no=>({no,on:!off.includes(no)}))}
/* đánh giá 1 mối hàn -> {pick:[no,no2], rows:[{no,why:[]}], block, notes} */
function wpsAutoEval(w,c,list){c=c||wpsAutoCfg();list=list||wpsAutoList(c);
  const r={pick:[],rows:[],block:'',notes:[]};
  if(!w.jointType||w.jointType==='TBC'){r.block='Loại mối hàn chưa xác nhận';return r}
  const mats=[w.matA,w.matB].filter(Boolean),ss=mats.some(wpsIsSSmat),cs=mats.some(m=>!wpsIsSSmat(m));
  mats.forEach(m=>{const mi=matInfo(m);if(!mi||!mi.confirmed||!mi.group){const t=`nhóm vật liệu ${m} chưa xác nhận`;if(!r.notes.includes(t))r.notes.push(t)}});
  const G=wpsGJ(w),th=parseThk(w.thk),od=parseFloat(w.pipeOD);
  list.filter(x=>x.on).forEach(x=>{const d=S.wpsDb.find(y=>y.no===x.no);if(!d)return;const why=[];
    if(wpsIsDissim(d)){if(!(ss&&cs))why.push('chỉ cho mối hàn thép CS – inox')}else if(ss)why.push('vật liệu inox');
    if(!wpsIsDissim(d))mats.forEach(m=>{const mi=matInfo(m);if(mi&&mi.confirmed&&mi.group&&!(d.groups||[]).includes(mi.group))why.push(`${m} (${mi.group}) ngoài base metal`)});
    if(G){const g=d.groove||[null,null];if(!th.length)why.push('chưa có chiều dày để kiểm phạm vi groove');
      else th.forEach(t=>{if((g[0]!=null&&t<g[0])||(g[1]!=null&&t>g[1]))why.push(`dày ${t} ngoài groove ${rng(g)}`)})}
    if(od&&(G||!wpsOdGrooveOnly(d))){const o=d.odRange||[null,null];if((o[0]!=null&&od<o[0])||(o[1]!=null&&od>o[1]))why.push(`OD ${od} ngoài ${d.od}`)}
    if(w.process&&!wpN(w.process).some(p=>wpN(d.process).includes(p)))why.push(`quy trình ${w.process} ≠ ${d.process}`);
    r.rows.push({no:d.no,why:[...new Set(why)]})});
  r.pick=r.rows.filter(x=>!x.why.length).map(x=>x.no).slice(0,wpsAutoN(c));
  if(!r.rows.length)r.block='Chưa tick WPS nào trong danh sách ưu tiên';
  return r}
function wpsAutoSet(w,pick){const a=pick[0]||'',b=pick[1]||'';const ch=w.wps!==a||w.wps2!==b||!w.wpsAuto;
  if(w.wps!==a||w.wps2!==b){w.wpsOverride=false;w.wpsOverrideReason=''}w.wps=a;w.wps2=b;w.wpsAuto=true;return ch}
function wpsShortTxt(no){return String(no||'').replace(/^.*-WPS-/i,'')}
function wpsWhyTxt(r){if(r.block)return r.block;return r.rows.filter(x=>x.why.length).map(x=>wpsShortTxt(x.no)+': '+x.why.join(', ')).join('; ')}

/* ---- tự điền mối hàn mới + cập nhật WPS máy điền ---- */
let wpsManualUid=null;
blankWeld=(o=>function(){const w=o.apply(this,arguments);w.wpsNew=true;return w})(blankWeld);
blankWeldShape=function(){const w=blankWeld(1,null);w.id='';delete w.wpsNew;return w};
function wpsAutoLive(){let c;try{c=wpsAutoCfg()}catch(e){return}
  S.welds.forEach(w=>{if(wpsManualUid&&w.uid===wpsManualUid)w.wpsAuto=false;
    const isNew=w.wpsNew;delete w.wpsNew;if(c.live===false||!S.wpsDb.length)return;
    if((isNew&&!w.wps)||w.wpsAuto)wpsAutoSet(w,wpsAutoEval(w,c).pick)});wpsManualUid=null}
/* refreshAll nằm ở script sau (cùng init) -> bọc khi DOMContentLoaded */
function wpsWrapRA(){if(refreshAll.wpsAuto)return;const o=refreshAll;refreshAll=function(){try{wpsAutoLive()}catch(e){console.error(e)}return o.apply(this,arguments)};refreshAll.wpsAuto=true}
if(typeof refreshAll==='function')wpsWrapRA();else document.addEventListener('DOMContentLoaded',wpsWrapRA);
document.addEventListener('change',e=>{const id=e.target&&e.target.id;if(id==='pWps'||id==='pWps2'){const w=getW(selUid);if(w)wpsManualUid=w.uid}},true);
/* xóa WPS: mối hàn bị bỏ WPS không được tự gán lại */
wpsDeleteMany=(o=>async function(nos){const hit=S.welds.filter(w=>wpsAll(w).some(x=>(nos||[]).includes(x)));const n0=S.wpsDb.length;
  const c=wpsAutoCfg(),live=c.live;c.live=false;try{await o.apply(this,arguments)}finally{c.live=live}
  if(S.wpsDb.length<n0&&hit.some(w=>w.wpsAuto)){hit.forEach(w=>{w.wpsAuto=false});refreshAll()}})(wpsDeleteMany);
wpsDelete=function(no){return wpsDeleteMany([no])};

weldIssues=(o=>function(w){const iss=o.apply(this,arguments);if(w.wpsAuto&&w.wps)iss.push({lvl:'WARNING',k:11,msg:'WPS '+wpsLabel(w)+' do máy tự điền – chưa xác nhận'});return iss})(weldIssues);

/* ---- hộp thoại ---- */
async function wpsAutoDialog(){if(!S.wpsDb.length)return toast('Danh mục WPS đang trống. Thêm WPS ở bước B trước.','warn');
  if(!S.welds.length)return toast('Chưa có mối hàn.','warn');
  const c0=wpsAutoCfg();const T={list:wpsAutoList(c0),n:wpsAutoN(c0),pair:wpsAutoN(c0)>1,live:c0.live!==false,over:false};const ticks=new Map();
  const ws=sortWelds(S.welds.slice());
  const html=`<p class="small">Mỗi mối hàn lấy <b>WPS hợp lệ đầu tiên</b> theo thứ tự bên dưới; chế độ ghép lấy <b>2 WPS hợp lệ đầu tiên</b> (ví dụ <span class="mono">AL-5313-WPS-S01/S02</span>). Ô WPS máy điền có nền cam và cần <b>Xác nhận</b>. Không điền % NDT.</p>
  <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start"><div><div class="small"><b>Thứ tự ưu tiên WPS</b></div><div id="waCfg"></div></div>
  <div class="small" style="display:flex;flex-direction:column;gap:5px;min-width:260px"><b>Cách điền</b>
   <label>Số WPS mỗi mối hàn <select id="waN">${[1,2,3,4,5].map(i=>`<option value="${i}" ${T.n===i?'selected':''}>${i===1?'1 WPS':i+' WPS (ghép)'}</option>`).join('')}</select></label>
   <label class="chk"><input type="checkbox" id="waOver"> Đề xuất cả mối hàn đã chọn WPS bằng tay</label>
   <label class="chk"><input type="checkbox" id="waLive" ${T.live?'checked':''}> Tự điền cho mối hàn mới và tự cập nhật WPS máy điền khi đổi loại hàn / chiều dày / OD / vật liệu</label></div></div>
  <div id="waPrev" style="margin-top:8px"></div>`;
  const nAuto=S.welds.filter(w=>w.wpsAuto&&w.wps).length;
  const draw=()=>{const B=$('askB');if(!B||!$('waCfg'))return;
    $('waCfg').innerHTML=`<div class="tw" style="max-height:30vh"><table class="mini"><thead><tr><th></th><th class="c">Dùng</th><th>WPS</th><th>Process</th><th>Groove</th><th>Pipe OD</th><th>Base metal</th></tr></thead><tbody>${T.list.map((x,i)=>{const d=S.wpsDb.find(y=>y.no===x.no)||{};return `<tr${x.on?'':' style="opacity:.55"'}><td style="white-space:nowrap"><button class="sm" data-waup="${i}" ${i?'':'disabled'}>▲</button><button class="sm" data-wadn="${i}" ${i<T.list.length-1?'':'disabled'}>▼</button></td><td class="c"><input type="checkbox" data-waon="${i}" ${x.on?'checked':''}></td><td><b>${esc(x.no)}</b>${d.user?'':' <span class="muted">(gốc)</span>'}</td><td>${esc(d.process||'')}</td><td>${esc(d.groove?rng(d.groove):'')}</td><td>${esc(d.od||'')}${wpsOdGrooveOnly(d)?' <span class="muted">(CJP)</span>':''}</td><td class="small">${esc(d.base||'')}</td></tr>`}).join('')}</tbody></table></div>`;
    const cfg={n:T.n,pair:T.pair,live:T.live,order:T.list.map(x=>x.no),off:T.list.filter(x=>!x.on).map(x=>x.no)};
    let nTick=0;const rows=ws.map(w=>{const r=wpsAutoEval(w,cfg,T.list),lab=wpsLabel(wpsObj(r.pick)),cur=wpsLabel(w),manual=!!w.wps&&!w.wpsAuto;
      const def=r.pick.length&&(!manual||T.over)&&!(lab===cur&&w.wpsAuto);const t=ticks.has(w.uid)?ticks.get(w.uid):def;if(t&&r.pick.length)nTick++;
      return `<tr><td class="c"><input type="checkbox" data-wat="${w.uid}" ${t&&r.pick.length?'checked':''} ${r.pick.length?'':'disabled'}></td><td class="wid">${esc(w.id)}</td><td>${w.sheet}</td><td>${esc(typeof itemDisp==='function'?itemDisp(w.items):w.items)}</td><td>${esc(weldTypeCode(w.jointType)||w.jointType||'')}</td><td>${esc(parseThk(w.thk).join(' / '))}</td><td>${esc(w.pipeOD||'')}</td><td>${cur?esc(cur)+(w.wpsAuto?' <span class="muted">(máy)</span>':' <span class="muted">(tay)</span>'):'<span class="muted">TBC</span>'}</td><td><b>${lab?esc(lab):'<span style="color:var(--warn)">không có WPS hợp lệ</span>'}</b></td><td class="small">${esc([wpsWhyTxt(r),r.notes.length?r.notes.join('; ')+' → kiểm tra WPS vẫn TO BE CONFIRMED':''].filter(Boolean).join(' · '))}</td></tr>`});
    $('waPrev').innerHTML=`<div class="small" style="margin-bottom:4px"><b>Xem trước</b> – tick mối hàn muốn điền (${nTick} đang tick). <button class="sm" id="waAll">Tick tất cả có đề xuất</button> <button class="sm" id="waNone">Bỏ tick</button></div><div class="tw" style="max-height:38vh"><table class="mini"><thead><tr><th></th><th>Weld</th><th>Tờ</th><th>Item</th><th>Type</th><th>Dày</th><th>OD</th><th>WPS hiện tại</th><th>→ Đề xuất</th><th>Lý do bỏ qua WPS / ghi chú</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
    B.querySelectorAll('[data-waup]').forEach(b=>b.onclick=()=>{const i=+b.dataset.waup;[T.list[i-1],T.list[i]]=[T.list[i],T.list[i-1]];draw()});
    B.querySelectorAll('[data-wadn]').forEach(b=>b.onclick=()=>{const i=+b.dataset.wadn;[T.list[i+1],T.list[i]]=[T.list[i],T.list[i+1]];draw()});
    B.querySelectorAll('[data-waon]').forEach(b=>b.onchange=()=>{T.list[+b.dataset.waon].on=b.checked;ticks.clear();draw()});
    B.querySelectorAll('[data-wat]').forEach(b=>b.onchange=()=>{ticks.set(b.dataset.wat,b.checked);draw()});
    $('waAll').onclick=()=>{B.querySelectorAll('[data-wat]:not(:disabled)').forEach(b=>ticks.set(b.dataset.wat,true));draw()};
    $('waNone').onclick=()=>{B.querySelectorAll('[data-wat]').forEach(b=>ticks.set(b.dataset.wat,false));draw()}};
  setTimeout(()=>{const B=$('askB');if(!B)return;$('waN').onchange=e=>{T.n=+e.target.value;T.pair=T.n>1;ticks.clear();draw()};
    $('waOver').onchange=e=>{T.over=e.target.checked;ticks.clear();draw()};$('waLive').onchange=e=>{T.live=e.target.checked};draw()},30);
  const btns=[{label:'Hủy',value:null}];
  if(nAuto)btns.push({label:`Xác nhận tất cả WPS máy điền (${nAuto})`,value:'confirm'});
  btns.push({label:'Điền WPS cho mối hàn đã tick',cls:'pri',value:B=>[...B.querySelectorAll('[data-wat]')].filter(x=>x.checked&&!x.disabled).map(x=>x.dataset.wat)});
  const v=await ask('⚡ Tự điền WPS',html,btns,true);if(v==null)return;
  if(v==='confirm'){pushUndo();let n=0;S.welds.forEach(w=>{if(w.wpsAuto&&w.wps){w.wpsAuto=false;n++}});refreshAll();return toast(`Đã xác nhận WPS của ${n} mối hàn`,'ok')}
  pushUndo();const c=wpsAutoCfg();c.pair=T.pair;c.n=T.n;c.live=T.live;c.order=T.list.map(x=>x.no);c.off=T.list.filter(x=>!x.on).map(x=>x.no);
  let n=0;const lab=[];v.forEach(u=>{const w=getW(u);if(!w)return;const r=wpsAutoEval(w,c);if(!r.pick.length)return;wpsAutoSet(w,r.pick);n++;lab.push(w.id+' '+wpsLabel(w))});
  refreshAll();toast(n?`Đã điền WPS cho ${n} mối hàn (ô cam – kiểm rồi bấm Xác nhận). Ctrl+Z để hoàn tác.`:'Không điền mối hàn nào.',n?'ok':'warn',6000);if(n)log('Tự điền WPS: '+lab.join('; '))}

/* ---- nút: bước B, tab Danh sách, khung mối hàn ---- */
renderB=(o=>function(){const r=o.apply(this,arguments);try{const p=$('bWpsPdf');if(p&&!$('bWpsAuto')){p.insertAdjacentHTML('afterend',' <button id="bWpsAuto" title="Tự điền WPS cho mối hàn theo thứ tự ưu tiên, ghép 2 WPS (vd S01/S02)">⚡ Tự điền WPS…</button>');$('bWpsAuto').onclick=()=>wpsAutoDialog()}}catch(e){console.error(e)}return r})(renderB);
renderList=(o=>function(host){const r=o.apply(this,arguments);try{const t=host.querySelector('#lThk');if(t&&!host.querySelector('#lWpsA')){t.insertAdjacentHTML('afterend','<button class="sm" id="lWpsA" title="Tự điền WPS (ghép 2 WPS) theo thứ tự ưu tiên">⚡ Tự điền WPS</button>');host.querySelector('#lWpsA').onclick=()=>wpsAutoDialog()}}catch(e){console.error(e)}return r})(renderList);
renderC=(o=>function(){const r=o.apply(this,arguments);try{const s1=$('pWps'),s2=$('pWps2');const w=getW(selUid);if(!s1||!s2||!w)return r;
  const l2=s2.previousElementSibling;if(l2&&l2.tagName==='LABEL')l2.textContent='WPS thứ 2 (ghép)';
  if(w.wpsAuto&&w.wps)[s1,s2].forEach(s=>{s.style.background='#fff4e0';s.style.borderColor='#e8a33c';s.style.color='#222';s.title='Máy tự điền – chưa xác nhận'});
  const ev=wpsAutoEval(w);const lab=wpsLabel(wpsObj(ev.pick));
  s2.insertAdjacentHTML('afterend',`<label></label><div class="row2" style="flex-wrap:wrap;gap:4px"><button class="sm" id="pWpsAuto" title="Điền WPS hợp lệ theo thứ tự ưu tiên (⚡ Tự điền WPS… ở bước B để đổi thứ tự)">⚡ Tự điền${lab?': '+esc(ev.pick.map(wpsShortTxt).join('/')):''}</button>${w.wpsAuto&&w.wps?'<button class="sm pri" id="pWpsOk" title="Xác nhận WPS máy điền">Xác nhận</button>':''}${!lab?`<span class="small" style="color:var(--warn)">${esc(wpsWhyTxt(ev)||'không có WPS hợp lệ')}</span>`:''}</div>`);
  $('pWpsAuto').onclick=()=>{const e2=wpsAutoEval(w);if(!e2.pick.length)return toast('Không có WPS hợp lệ: '+(wpsWhyTxt(e2)||'kiểm tra danh sách ưu tiên'),'warn',7000);pushUndo();wpsAutoSet(w,e2.pick);refreshAll();toast(`${w.id}: WPS ${wpsLabel(w)} (máy điền – kiểm rồi bấm Xác nhận)`,'ok',5000)};
  if($('pWpsOk'))$('pWpsOk').onclick=()=>{pushUndo();w.wpsAuto=false;refreshAll();toast(w.id+': đã xác nhận WPS '+wpsLabel(w),'ok')};
}catch(e){console.error(e)}return r})(renderC);
Object.assign(window,{wpsAutoDialog,wpsAutoEval,wpsAutoList,wpsAutoCfg,wpsAutoSet,wpsPrefix,wpN});
