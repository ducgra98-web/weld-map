/* ---------------- v2.50.3: NDT VT tự để 100% ----------------
   Mối hàn mới: VT = 100%. Mối hàn cũ đang trống VT: tự điền 100% một lần (đánh dấu vtDef), sau đó người dùng đổi / xóa thì giữ nguyên.
   Tắt / bật ở bước E: ô "VT tự 100%" (S.settings.vtAuto, mặc định bật). */
function vtAutoOn(){return !(S.settings&&S.settings.vtAuto===false)}
blankWeld=(o=>function(){const w=o.apply(this,arguments);if(vtAutoOn()){if(!w.vt)w.vt='100%';w.vtDef=1}return w})(blankWeld);
function vtAutoFill(){if(!vtAutoOn())return 0;let n=0;(S.welds||[]).forEach(w=>{if(w.vtDef)return;if(!w.vt){w.vt='100%';n++}w.vtDef=1});return n}
refreshAll=(o=>function(){try{if(vtAutoFill()&&typeof markDirty==='function')markDirty()}catch(e){}return o.apply(this,arguments)})(refreshAll);
function vtAutoUi(){if($('vtAutoChk'))return;const x=$('eXlsx');if(!x)return;const l=document.createElement('label');l.className='chk small';l.title='Mối hàn mới và mối hàn chưa có VT tự để VT = 100%. Đổi tay vẫn giữ.';
  l.innerHTML='<input type="checkbox" id="vtAutoChk"> VT tự 100%';const sh=$('ePrevShow');(sh||x).before(l);
  const c=$('vtAutoChk');c.checked=vtAutoOn();c.onchange=()=>{pushUndo();S.settings=S.settings||{};S.settings.vtAuto=c.checked;
    if(c.checked){const n=vtAutoFill();toast(n?`Đã để VT 100% cho ${n} mối hàn chưa có VT`:'VT tự 100% cho mối hàn mới','ok',2500)}refreshAll()}}
renderE=(o=>function(){const r=o.apply(this,arguments);try{vtAutoUi();const c=$('vtAutoChk');if(c)c.checked=vtAutoOn()}catch(e){}return r})(renderE);
/* v2.50.3: bấm tên cột VT / MT / PT / RT / UT trong bảng bước E -> chọn 1 mức cho tất cả mối hàn đang hiện trong bảng */
function ndtAllMenu(th,k){const old=$('ndtAllMenu');if(old){const same=old.dataset.k===k;old.remove();if(same)return}
  const q=(typeof NDT_QUICK!=='undefined'?NDT_QUICK:['100%','10%','5%','1%','-']),m=document.createElement('div');m.id='ndtAllMenu';m.dataset.k=k;
  m.style.cssText='position:fixed;z-index:9999;background:var(--panel,#fff);color:var(--ink,#111);border:1px solid var(--line,#999);border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.35);padding:4px;display:flex;flex-direction:column;gap:2px;min-width:150px';
  const sc=eSheet?'tờ '+eSheet:'tất cả các tờ';
  m.innerHTML=`<div class="small muted" style="padding:2px 6px">${k.toUpperCase()} cho mọi mối hàn (${esc(sc)})</div>`+q.map(v=>`<button class="sm" data-ndtall="${esc(v)}" style="text-align:left">${v==='-'?'- (không)':esc(v)}</button>`).join('')+`<button class="sm" data-ndtall="" style="text-align:left">Xóa trống</button>`;
  document.body.appendChild(m);const r=th.getBoundingClientRect();m.style.left=Math.max(4,Math.min(r.left,window.innerWidth-m.offsetWidth-6))+'px';m.style.top=(r.bottom+2)+'px';
  m.onclick=e=>{const b=e.target.closest('[data-ndtall]');if(!b)return;const v=b.dataset.ndtall;
    const ws=wmRows(eSheet?'sheet':'all',eSheet).map(r=>r.w),ch=ws.filter(w=>(w[k]||'')!==v);m.remove();
    if(!ch.length)return toast(`${k.toUpperCase()} đã là ${v||'trống'} ở mọi mối hàn`,'ok',1800);
    pushUndo();ch.forEach(w=>{w[k]=v;if(k==='vt')w.vtDef=1});refreshAll();toast(`Đã để ${k.toUpperCase()} = ${v||'trống'} cho ${ch.length} mối hàn (Ctrl+Z để hoàn tác)`,'ok',3000)}}
document.addEventListener('click',e=>{const m=$('ndtAllMenu');if(m&&!m.contains(e.target)&&!e.target.closest('th[data-ndth]'))m.remove()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const m=$('ndtAllMenu');if(m)m.remove()}});
function ndtHeadUi(){const t=$('eTbl');if(!t)return;const r2=t.querySelectorAll('thead tr')[1];if(!r2)return;
  [...r2.children].forEach((th,i)=>{const k=NDT[i];if(!k||th.dataset.ndth)return;th.dataset.ndth=k;th.style.cursor='pointer';th.style.textDecoration='underline dotted';th.title=`Bấm để chọn ${k.toUpperCase()} cho tất cả mối hàn trong bảng`;
    th.addEventListener('click',e=>{e.stopPropagation();ndtAllMenu(th,k)})})}
renderE=(o=>function(){const r=o.apply(this,arguments);try{ndtHeadUi()}catch(e){console.error(e)}return r})(renderE);
/* v2.50.4: bấm tên cột Weld Type / WPS -> chọn 1 giá trị cho tất cả mối hàn đang hiện trong bảng (WPS có thêm "Tự chọn WPS") */
function colAllMenu(th,key,title,items,apply){const old=$('ndtAllMenu');if(old){const same=old.dataset.k===key;old.remove();if(same)return}
  const m=document.createElement('div');m.id='ndtAllMenu';m.dataset.k=key;
  m.style.cssText='position:fixed;z-index:9999;background:var(--panel,#fff);color:var(--ink,#111);border:1px solid var(--line,#999);border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.35);padding:4px;display:flex;flex-direction:column;gap:2px;min-width:170px;max-height:70vh;overflow:auto';
  m.innerHTML=`<div class="small muted" style="padding:2px 6px">${esc(title)} cho mọi mối hàn (${esc(eSheet?'tờ '+eSheet:'tất cả các tờ')})</div>`+items.map((it,i)=>`<button class="sm" data-colall="${i}" style="text-align:left">${esc(it[1])}</button>`).join('');
  document.body.appendChild(m);const r=th.getBoundingClientRect();m.style.left=Math.max(4,Math.min(r.left,window.innerWidth-m.offsetWidth-6))+'px';m.style.top=(r.bottom+2)+'px';
  m.onclick=e=>{const b=e.target.closest('[data-colall]');if(!b)return;const it=items[+b.dataset.colall];m.remove();
    const ws=wmRows(eSheet?'sheet':'all',eSheet).map(r=>r.w);if(!ws.length)return;pushUndo();let n=0;ws.forEach(w=>{if(apply(w,it[0]))n++});
    if(!n){undoStack.pop();return toast(it[0]==='__auto'?'Không tìm được WPS phù hợp cho mối hàn nào, WPS giữ nguyên':`${title} không đổi ở mối hàn nào`,'warn',2500)}refreshAll();toast(`Đã đổi ${title} cho ${n} mối hàn`+(it[0]==='__auto'&&n<ws.length?`, ${ws.length-n} mối hàn không tìm được WPS nên giữ nguyên`:'')+' (Ctrl+Z để hoàn tác)','ok',3500)}}
function colHeadUi(){const t=$('eTbl');if(!t)return;const r1=t.querySelectorAll('thead tr')[0];if(!r1)return;const c=r1.children;
  const jt=c[2],wp=c[3];const mark=(th,t2)=>{th.dataset.colh=1;th.style.cursor='pointer';th.style.textDecoration='underline dotted';th.title=t2};
  if(jt&&!jt.dataset.colh){mark(jt,'Bấm để chọn Weld Type cho tất cả mối hàn trong bảng');
    jt.addEventListener('click',e=>{e.stopPropagation();colAllMenu(jt,'jt','Weld Type',WME_JT,(w,v)=>{if(w.jointType===v)return false;w.jointType=v;if(typeof sizeFill==='function')try{sizeFill(w)}catch(_){}return true})})}
  if(wp&&!wp.dataset.colh){mark(wp,'Bấm để chọn WPS cho tất cả mối hàn trong bảng');
    wp.addEventListener('click',e=>{e.stopPropagation();wpsAllMenu(wp)})}}
/* v2.50.5: menu WPS ở tên cột cho tick nhiều WPS 1 lúc (tối đa 5, theo thứ tự tick) rồi bấm Áp dụng */
function wpsApplyAll(fn,label){const ws=wmRows(eSheet?'sheet':'all',eSheet).map(r=>r.w);if(!ws.length)return;pushUndo();let n=0;ws.forEach(w=>{if(fn(w))n++});
  if(!n){undoStack.pop();return toast(label==='__auto'?'Không tìm được WPS phù hợp cho mối hàn nào, WPS giữ nguyên':'WPS không đổi ở mối hàn nào','warn',2500)}
  refreshAll();toast(`Đã đổi WPS cho ${n} mối hàn`+(label==='__auto'&&n<ws.length?`, ${ws.length-n} mối hàn không tìm được WPS nên giữ nguyên`:'')+' (Ctrl+Z để hoàn tác)','ok',3500)}
function wpsAllMenu(th){const old=$('ndtAllMenu');if(old){const same=old.dataset.k==='wps';old.remove();if(same)return}
  const KS=(typeof WPS_KEYS!=='undefined'?WPS_KEYS:['wps','wps2']),MAX=KS.length,db=(S.wpsDb||[]).map(d=>d.no).filter(Boolean);let pick=[];
  const m=document.createElement('div');m.id='ndtAllMenu';m.dataset.k='wps';
  m.style.cssText='position:fixed;z-index:9999;background:var(--panel,#fff);color:var(--ink,#111);border:1px solid var(--line,#999);border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.35);padding:4px;display:flex;flex-direction:column;gap:2px;min-width:220px;max-height:70vh;overflow:auto';
  m.innerHTML=`<div class="small muted" style="padding:2px 6px">WPS cho mọi mối hàn (${esc(eSheet?'tờ '+eSheet:'tất cả các tờ')})</div>`
    +`<button class="sm" data-wpa="auto" style="text-align:left">⚡ Tự chọn WPS (theo loại hàn, vật liệu, chiều dày)</button>`
    +`<div class="small muted" style="padding:4px 6px 0">Tick 1 hoặc nhiều WPS (tối đa ${MAX}):</div>`
    +db.map((no,i)=>`<label data-wpi="${i}" style="display:flex;align-items:center;gap:6px;padding:3px 6px;border:1px solid var(--line,#999);border-radius:4px;cursor:pointer;user-select:none"><input type="checkbox" data-wpc="${i}" style="margin:0"><span style="flex:1">${esc(no)}</span><b class="wpaN small" style="min-width:14px;text-align:right"></b></label>`).join('')
    +`<div style="display:flex;gap:4px;align-items:center;padding-top:2px"><button class="sm primary" data-wpa="ok" disabled style="flex:1">Áp dụng</button><span class="small muted" data-wpa-cnt></span></div>`
    +`<button class="sm" data-wpa="tbc" style="text-align:left">TBC (bỏ WPS)</button>`;
  document.body.appendChild(m);const r=th.getBoundingClientRect();m.style.left=Math.max(4,Math.min(r.left,window.innerWidth-m.offsetWidth-6))+'px';m.style.top=(r.bottom+2)+'px';
  const ui=()=>{m.querySelectorAll('[data-wpc]').forEach(c=>{const i=+c.dataset.wpc,k=pick.indexOf(i);c.checked=k>=0;c.disabled=k<0&&pick.length>=MAX;c.closest('label').querySelector('.wpaN').textContent=k>=0&&pick.length>1?String(k+1):''});
    const ok=m.querySelector('[data-wpa="ok"]');ok.disabled=!pick.length;ok.textContent=pick.length?`Áp dụng ${pick.length} WPS`:'Áp dụng';m.querySelector('[data-wpa-cnt]').textContent=pick.length?pick.length+'/'+MAX:''};
  m.addEventListener('change',e=>{const c=e.target.closest('[data-wpc]');if(!c)return;const i=+c.dataset.wpc,k=pick.indexOf(i);if(c.checked&&k<0&&pick.length<MAX)pick.push(i);else if(!c.checked&&k>=0)pick.splice(k,1);ui()});
  m.addEventListener('click',e=>{const b=e.target.closest('[data-wpa]');if(!b)return;const a=b.dataset.wpa;
    if(a==='ok'){if(!pick.length)return;const L=pick.map(i=>db[i]);m.remove();
      wpsApplyAll(w=>{const b0=JSON.stringify(KS.map(x=>w[x]||''));KS.forEach((x,j)=>w[x]=L[j]||'');w.wpsAuto=false;w.wpsOverride=false;w.wpsOverrideReason='';return JSON.stringify(KS.map(x=>w[x]||''))!==b0},'list');return}
    m.remove();
    if(a==='auto')wpsApplyAll(w=>{if(typeof wpsAutoEval!=='function')return false;const b0=JSON.stringify(KS.map(x=>w[x]||''));const pk=wpsAutoEval(w).pick;if(!pk||!pk.length)return false;wpsAutoSet(w,pk);w.wpsAuto=true;w.wpsOverride=false;return JSON.stringify(KS.map(x=>w[x]||''))!==b0},'__auto');
    else if(a==='tbc')wpsApplyAll(w=>{if(KS.every(x=>!w[x]))return false;KS.forEach(x=>w[x]='');w.wpsAuto=false;w.wpsOverride=false;w.wpsOverrideReason='';return true},'tbc')});
  ui()}
renderE=(o=>function(){const r=o.apply(this,arguments);try{colHeadUi()}catch(e){console.error(e)}return r})(renderE);
document.addEventListener('click',e=>{const m=$('ndtAllMenu');if(m&&!m.contains(e.target)&&!e.target.closest('th[data-colh],th[data-ndth]'))m.remove()},true);
