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
    wp.addEventListener('click',e=>{e.stopPropagation();
      const items=[['__auto','⚡ Tự chọn WPS (theo loại hàn, vật liệu, chiều dày)']].concat((S.wpsDb||[]).map(d=>[d.no,d.no])).concat([['','TBC (bỏ WPS)']]);
      colAllMenu(wp,'wps','WPS',items,(w,v)=>{if(v==='__auto'){if(typeof wpsAutoEval!=='function')return false;const b=JSON.stringify([w.wps,w.wps2,w.wps3,w.wps4,w.wps5]);
          const pk=wpsAutoEval(w).pick;if(!pk||!pk.length)return false;wpsAutoSet(w,pk);w.wpsAuto=true;w.wpsOverride=false;return JSON.stringify([w.wps,w.wps2,w.wps3,w.wps4,w.wps5])!==b}
        if((w.wps||'')===v&&!w.wps2&&!w.wpsAuto)return false;(typeof WPS_KEYS!=='undefined'?WPS_KEYS:['wps','wps2']).forEach(x=>w[x]='');w.wps=v;w.wpsAuto=false;w.wpsOverride=false;w.wpsOverrideReason='';return true})})}}
renderE=(o=>function(){const r=o.apply(this,arguments);try{colHeadUi()}catch(e){console.error(e)}return r})(renderE);
document.addEventListener('click',e=>{const m=$('ndtAllMenu');if(m&&!m.contains(e.target)&&!e.target.closest('th[data-colh],th[data-ndth]'))m.remove()},true);
