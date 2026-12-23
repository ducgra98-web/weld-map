/* ===== v2.53: bước E – ô WPS từng dòng chọn được nhiều WPS =====
   Người dùng: "khi sổ mũi tên thì cho phép chọn nhiều WPS; sau khi chọn tự cập nhật tích dùng WPS này ở bước C".
   Ô WPS của mỗi dòng bảng Weld Map thành nút ▾ mở menu: tick 1–5 WPS (theo thứ tự tick), Áp dụng; ⚡ Tự chọn cho riêng mối hàn đó;
   TBC (bỏ WPS). Ghi vào w.wps … w.wps5 như ô WPS ở bước C (bước C tự hiện đúng các WPS đã chọn). Ctrl+Z để hoàn tác. */
function wpsRowStyle(){if($('wpsRowCss'))return;const s=document.createElement('style');s.id='wpsRowCss';
  s.textContent='#eTbl td.ed .wpsRowBtn{width:100%;min-width:120px;text-align:left;display:flex;align-items:center;gap:4px;justify-content:space-between;font:inherit;padding:2px 6px;cursor:pointer;background:var(--panel,#fff);color:var(--ink,#111);border:1px solid var(--line,#999);border-radius:4px}#eTbl td.ed .wpsRowBtn span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#eTbl td.tbc .wpsRowBtn{color:#b26a00}';
  document.head.appendChild(s)}
function wpsRowApply(){const t=$('eTbl');if(!t)return;wpsRowStyle();
  t.querySelectorAll('tbody tr[data-uid] select[data-wme="wps"]').forEach(sel=>{const tr=sel.closest('tr[data-uid]'),w=getW(tr.dataset.uid);if(!w)return;
    const lab=(typeof wpsLabel==='function'?wpsLabel(w):w.wps)||'TBC';const b=document.createElement('button');b.type='button';b.className='wpsRowBtn';b.dataset.wpsRow=w.uid;
    b.title='Bấm để chọn 1 hoặc nhiều WPS cho '+w.id+' (tối đa 5)';b.innerHTML=`<span>${esc(lab)}</span><b>▾</b>`;sel.replaceWith(b)})}
function wpsRowMenu(btn,w){const old=$('ndtAllMenu');if(old){const same=old.dataset.k==='wpsRow'&&old.dataset.uid===w.uid;old.remove();if(same)return}
  const KS=(typeof WPS_KEYS!=='undefined'?WPS_KEYS:['wps','wps2']),MAX=KS.length,db=(S.wpsDb||[]).map(d=>d.no).filter(Boolean);
  const cur=(typeof wpsAll==='function'?wpsAll(w):[w.wps].filter(Boolean));cur.forEach(n=>{if(!db.includes(n))db.push(n)});
  let pick=cur.map(n=>db.indexOf(n)).filter(i=>i>=0);
  const m=document.createElement('div');m.id='ndtAllMenu';m.dataset.k='wpsRow';m.dataset.uid=w.uid;
  m.style.cssText='position:fixed;z-index:9999;background:var(--panel,#fff);color:var(--ink,#111);border:1px solid var(--line,#999);border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.35);padding:4px;display:flex;flex-direction:column;gap:2px;min-width:220px;max-height:70vh;overflow:auto';
  m.innerHTML=`<div class="small muted" style="padding:2px 6px">WPS cho mối hàn <b>${esc(w.id)}</b></div>`
    +(typeof wpsAutoEval==='function'?`<button class="sm" data-wpr="auto" style="text-align:left">⚡ Tự chọn WPS (theo loại hàn, vật liệu, chiều dày)</button>`:'')
    +`<div class="small muted" style="padding:4px 6px 0">Tick 1 hoặc nhiều WPS (tối đa ${MAX}):</div>`
    +db.map((no,i)=>`<label style="display:flex;align-items:center;gap:6px;padding:3px 6px;border:1px solid var(--line,#999);border-radius:4px;cursor:pointer;user-select:none"><input type="checkbox" data-wrc="${i}" style="margin:0"><span style="flex:1">${esc(no)}</span><b class="wpaN small" style="min-width:14px;text-align:right"></b></label>`).join('')
    +(db.length?'':'<div class="small muted" style="padding:2px 6px">Chưa có WPS nào – thêm ở bước B.</div>')
    +`<div style="display:flex;gap:4px;align-items:center;padding-top:2px"><button class="sm primary" data-wpr="ok" style="flex:1">Áp dụng</button><span class="small muted" data-wpr-cnt></span></div>`
    +`<button class="sm" data-wpr="tbc" style="text-align:left">TBC (bỏ WPS)</button>`;
  document.body.appendChild(m);const r=btn.getBoundingClientRect();m.style.left=Math.max(4,Math.min(r.left,window.innerWidth-m.offsetWidth-6))+'px';m.style.top=Math.max(4,Math.min(r.bottom+2,window.innerHeight-m.offsetHeight-6))+'px';
  const ui=()=>{m.querySelectorAll('[data-wrc]').forEach(c=>{const i=+c.dataset.wrc,k=pick.indexOf(i);c.checked=k>=0;c.disabled=k<0&&pick.length>=MAX;c.closest('label').querySelector('.wpaN').textContent=k>=0&&pick.length>1?String(k+1):''});
    const ok=m.querySelector('[data-wpr="ok"]');ok.disabled=!pick.length;ok.textContent=pick.length?`Áp dụng ${pick.length} WPS`:'Áp dụng';m.querySelector('[data-wpr-cnt]').textContent=pick.length?pick.length+'/'+MAX:''};
  const done=(msg)=>{selUid=w.uid;refreshAll();toast(`${w.id}: ${msg} (Ctrl+Z để hoàn tác)`,'ok',2500);
    if(w.wps&&typeof wpsCheck==='function'){const c=wpsCheck(w);if(c.status!=='SUPPORTED'&&typeof wcLabel==='function')toast(`${w.id} – ${wpsLabel(w)}: ${wcLabel(c.status)}`,'warn',4000)}};
  m.addEventListener('change',e=>{const c=e.target.closest('[data-wrc]');if(!c)return;const i=+c.dataset.wrc,k=pick.indexOf(i);if(c.checked&&k<0&&pick.length<MAX)pick.push(i);else if(!c.checked&&k>=0)pick.splice(k,1);ui()});
  m.addEventListener('click',e=>{const b=e.target.closest('[data-wpr]');if(!b)return;const a=b.dataset.wpr;
    if(a==='ok'){if(!pick.length)return;const L=pick.map(i=>db[i]);m.remove();const b0=JSON.stringify(KS.map(x=>w[x]||''));
      if(JSON.stringify(KS.map((x,j)=>L[j]||''))===b0)return toast('WPS không đổi','warn',1500);
      pushUndo();if(typeof wpsSetList==='function')wpsSetList(w,L);else KS.forEach((x,j)=>w[x]=L[j]||'');w.wpsAuto=false;w.wpsOverride=false;w.wpsOverrideReason='';if(typeof wpsManualUid!=='undefined')wpsManualUid=w.uid;
      done('đã chọn '+L.length+' WPS – '+((typeof wpsLabel==='function'?wpsLabel(w):w.wps)||''));return}
    m.remove();
    if(a==='auto'){const pk=wpsAutoEval(w).pick;if(!pk||!pk.length)return toast(w.id+': không tìm được WPS phù hợp, WPS giữ nguyên','warn',2500);pushUndo();wpsAutoSet(w,pk);w.wpsAuto=true;w.wpsOverride=false;done('tự chọn WPS – '+wpsLabel(w))}
    else if(a==='tbc'){if(KS.every(x=>!w[x]))return;pushUndo();KS.forEach(x=>w[x]='');w.wpsAuto=false;w.wpsOverride=false;w.wpsOverrideReason='';done('bỏ WPS (TBC)')}});
  ui()}
renderE=(o=>function(){const r=o.apply(this,arguments);try{wpsRowApply()}catch(e){console.error(e)}return r})(renderE);
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-wps-row]');if(b){e.preventDefault();e.stopPropagation();const w=getW(b.dataset.wpsRow);if(w)wpsRowMenu(b,w);return}
  const m=$('ndtAllMenu');if(m&&m.dataset.k==='wpsRow'&&!m.contains(e.target))m.remove()},true);
